
const express = require("express");
const router = express.Router();
const verifyJWT = require("../middleware/auth");
const {
  registerUser,
  loginUser,
  logoutUser,
  getCurrentUser,
  searchUsers,
} = require("../controllers/userController");

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/logout", verifyJWT, logoutUser);
router.get("/me", verifyJWT, getCurrentUser);
router.get("/search", verifyJWT, searchUsers);

module.exports = router;
