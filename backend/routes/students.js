const express = require("express");
const Student = require("../models/Student");
const { protect } = require("../middleware/auth");
const { authorize } = require("../middleware/role");

const router = express.Router();

// GET /api/students - List registered students for faculty/department/admin
router.get(
  "/",
  protect,
  authorize("faculty", "department", "admin"),
  async (req, res, next) => {
    try {
      const students = await Student.find().sort({ studentId: 1 });
      res.json({ students });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
