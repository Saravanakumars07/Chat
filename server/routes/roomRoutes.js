
const express = require("express");
const router = express.Router();
const verifyJWT = require("../middleware/auth");
const { initRoom, getUserRooms } = require("../controllers/roomController");

router.post("/init", verifyJWT, initRoom);
router.get("/userrooms", verifyJWT, getUserRooms);

module.exports = router;
