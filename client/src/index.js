require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: ["http://localhost:3000","http://localhost:5173"], credentials: true }));
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB connected"))
  .catch(e => console.log("Mongo error", e.message));
const hash = p => crypto.createHash("sha256").update(p).digest("hex");
const revoked = new Set();
const User = mongoose.model("User", new mongoose.Schema({
  fullName: String,
  username: { type: String, unique: true, lowercase: true },
  email: { type: String, unique: true, lowercase: true },
  password: String, avatar: { type: String, default: "" }, token: String
}));
const Room = mongoose.model("Room", new mongoose.Schema({
  users: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }]
}, { timestamps: true }));
const pub = u => ({ _id: u._id, fullName: u.fullName, username: u.username, email: u.email, avatar: u.avatar || "" });
async function auth(req, res, next) {
  const token = req.cookies.accessToken || (req.headers.authorization || "").replace("Bearer ", "");
  if (!token) return res.status(401).json({ success: false, message: "Unauthorized Request - No token provided" });
  try {
    const d = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(d.id);
    if (!user || revoked.has(token)) return res.status(401).json({ success: false, message: "Invalid access token" });
    req.user = user; req.token = token; next();
  } catch { return res.status(401).json({ success: false, message: "Invalid access token" }); }
}
app.post("/api/users/register", async (req, res) => {
  try {
    let { fullName, username, email, password } = req.body;
    if (!fullName || !username || !email || !password)
      return res.status(400).json({ success: false, message: "All fields are required" });
    email = email.toLowerCase().trim(); username = username.toLowerCase().trim();
    if (await User.findOne({ email })) return res.status(409).json({ success: false, message: "Email is already registered" });
    if (await User.findOne({ username })) return res.status(409).json({ success: false, message: "Username is already taken" });
    const user = await User.create({ fullName, username, email, password: hash(password) });
    res.status(201).json({ success: true, data: pub(user), message: "User created successfully" });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ success: false, message: "Email is already registered" });
    res.status(500).json({ success: false, message: "Something went wrong while registering the user" });
  }
});
app.post("/api/users/login", async (req, res) => {
  let { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ success: false, message: "Email and password are required" });
  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user) return res.status(404).json({ success: false, message: "User does not exist with this email" });
  if (user.password !== hash(password)) return res.status(401).json({ success: false, message: "Invalid password" });
  const accessToken = jwt.sign({ id: user._id, t: Date.now() }, process.env.JWT_SECRET, { expiresIn: "7d" });
  res.cookie("accessToken", accessToken, { httpOnly: true, sameSite: "lax" });
  res.json({ success: true, data: { user: pub(user), accessToken }, message: "User logged in successfully" });
});
app.get("/api/users/logout", auth, async (req, res) => {
  revoked.add(req.token);
  res.clearCookie("accessToken");
  res.json({ success: true, message: "User logged out" });
});
app.get("/api/users/me", auth, (req, res) =>
  res.json({ success: true, data: pub(req.user), message: "User fetched successfully" }));
app.get("/api/users/search", auth, async (req, res) => {
  const { searchTerm } = req.query;
  if (!searchTerm) return res.status(400).json({ success: false, message: "Search term is required" });
  const users = await User.find({
    _id: { $ne: req.user._id },
    $or: [
      { username: { $regex: searchTerm, $options: "i" } },
      { email: { $regex: searchTerm, $options: "i" } },
      { fullName: { $regex: searchTerm, $options: "i" } }
    ]
  });
  res.json({ success: true, data: users.map(pub), message: "Users fetched successfully" });
});
app.post("/api/rooms/init", auth, async (req, res) => {
  const { otheruser } = req.body;
  if (!otheruser) return res.status(400).json({ success: false, message: "Other user is required to create a chat room" });
  let room = await Room.findOne({ users: { $all: [req.user._id, otheruser], $size: 2 } }).populate("users");
  if (!room) {
    room = await Room.create({ users: [req.user._id, otheruser] });
    room = await Room.findById(room._id).populate("users");
  }
  res.json({ success: true, data: { _id: room._id, users: room.users.map(pub) }, message: "Room initialized successfully" });
});
app.get("/api/rooms/userrooms", auth, async (req, res) => {
  const rooms = await Room.find({ users: req.user._id }).populate("users");
  res.json({ success: true, data: rooms.map(r => ({ _id: r._id, users: r.users.map(pub) })), message: "Rooms fetched successfully" });
});
app.listen(5000, () => console.log("Server running on port 5000"));