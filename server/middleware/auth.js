const jwt = require("jsonwebtoken");
const User = require("../models/User");
const BlacklistedToken = require("../models/BlacklistedToken");
const verifyJWT = async (req, res, next) => {
  try {
    const token = req.header("Authorization")?.replace("Bearer ", "") || req.cookies?.accessToken;
    if (!token || token === "undefined") return res.status(401).json({ success: false, message: "Unauthorized Request - No token provided" });
    if (await BlacklistedToken.findOne({ token })) return res.status(401).json({ success: false, message: "Invalid access token" });
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded._id).select("-password");
    if (!user) return res.status(401).json({ success: false, message: "Invalid access token" });
    req.user = user; req.token = token; next();
  } catch { return res.status(401).json({ success: false, message: "Invalid access token" }); }
};
module.exports = verifyJWT;