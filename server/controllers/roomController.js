const Room = require("../models/Room");

exports.initRoom = async (req, res) => {
  try {
    const { otheruser } = req.body;
    if (!otheruser) {
      return res
        .status(400)
        .json({ success: false, message: "Other user is required to create a chat room" });
    }

    let room = await Room.findOne({
      users: { $all: [req.user._id, otheruser], $size: 2 },
    }).populate("users", "-password");

    if (!room) {
      room = await Room.create({ users: [req.user._id, otheruser] });
      room = await Room.findById(room._id).populate("users", "-password");
    }

    return res.status(200).json({
      success: true,
      data: room,
      message: "Room initialized successfully",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error initializing room" });
  }
};

exports.getUserRooms = async (req, res) => {
  try {
    const rooms = await Room.find({ users: req.user._id })
      .populate("users", "-password")
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      data: rooms,
      message: "Rooms fetched successfully",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Error fetching rooms" });
  }
};
