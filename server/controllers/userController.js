const jwt = require("jsonwebtoken");
const User = require("../models/User");
const BlacklistedToken = require("../models/BlacklistedToken");

const generateToken = (userId) => {
  return jwt.sign({ _id: userId, jti: Date.now() + Math.random() }, process.env.JWT_SECRET, { expiresIn: "7d" });
};

exports.registerUser = async (req, res) => {
  try {
    const { fullName, username, email, password } = req.body;
    if (!fullName || !username || !email || !password) {
      return res.status(400).json({ success: false, message: "All fields are required" });
    }
    const lowerEmail = email.toLowerCase().trim();
    const lowerUsername = username.toLowerCase().trim();
    if (await User.findOne({ email: lowerEmail })) {
      return res.status(409).json({ success: false, message: "Email is already registered" });
    }
    if (await User.findOne({ username: lowerUsername })) {
      return res.status(409).json({ success: false, message: "Username is already taken" });
    }
    const avatar = `https://avatar.iran.liara.run/username?username=${encodeURIComponent(fullName)}`;
    const user = await User.create({ fullName: fullName.trim(), username: lowerUsername, email: lowerEmail, password, avatar });
    return res.status(201).json({
      success: true,
      data: { _id: user._id, fullName: user.fullName, username: user.username, email: user.email, avatar: user.avatar },
      message: "User created successfully",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Something went wrong while registering the user" });
  }
};

exports.loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required" });
    }
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(404).json({ success: false, message: "User does not exist with this email" });
    }
    if (!(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: "Invalid password" });
    }
    const accessToken = generateToken(user._id);
    const userData = { _id: user._id, fullName: user.fullName, username: user.username, email: user.email, avatar: user.avatar };
    return res.status(200)
      .cookie("accessToken", accessToken, { httpOnly: true, sameSite: "lax", secure: false })
      .json({ success: true, data: { user: userData, accessToken }, message: "User logged in successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error during login" });
  }
};

exports.logoutUser = async (req, res) => {
  try {
    if (req.token) {
      await BlacklistedToken.findOneAndUpdate({ token: req.token }, { token: req.token }, { upsert: true });
    }
    return res.status(200)
      .clearCookie("accessToken", { httpOnly: true, sameSite: "lax", secure: false })
      .json({ success: true, message: "User logged out" });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error during logout process" });
  }
};

exports.getCurrentUser = async (req, res) => {
  return res.status(200).json({ success: true, data: req.user, message: "User fetched successfully" });
};

exports.searchUsers = async (req, res) => {
  try {
    const { searchTerm } = req.query;
    if (!searchTerm || !searchTerm.trim()) {
      return res.status(400).json({ success: false, message: "Search term is required" });
    }
    const regex = new RegExp(searchTerm.trim(), "i");
    const users = await User.find({
      _id: { $ne: req.user._id },
      $or: [{ username: regex }, { email: regex }, { fullName: regex }],
    }).select("-password");
    return res.status(200).json({ success: true, data: users, message: "Users fetched successfully" });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error searching users" });
  }
};