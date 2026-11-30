const express = require("express");
const { body } = require("express-validator");
const { signToken } = require("../controllers/authController");
const User = require("../models/User");
const Student = require("../models/Student");
const AuditLog = require("../models/AuditLog");
const { protect } = require("../middleware/auth");
const validateRequest = require("../middleware/validate");

const router = express.Router();

// POST /api/auth/register
router.post(
  "/register",
  [
    body("name").trim().notEmpty().withMessage("Name is required"),
    body("email").isEmail().withMessage("Valid email is required").normalizeEmail(),
    body("password")
      .isLength({ min: 6 })
      .withMessage("Password must be at least 6 characters"),
    body("role")
      .optional()
      .isIn(["student", "faculty", "department", "admin", "verifier"])
      .withMessage("Invalid role"),
    body("setupToken").optional().isString(),
    body("walletAddress").optional().isString().trim(),
    body("studentId").optional().isString().trim(),
    body("department").optional().isString().trim(),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const {
        name,
        email,
        password,
        role = "student",
        walletAddress = "",
        studentId = "",
        department = "Computer Science",
        program = "B.Tech",
        enrollmentYear = 2022,
      } = req.body;

      if (role === "admin") {
        const setupToken = process.env.ADMIN_SETUP_TOKEN;
        if (
          !setupToken ||
          setupToken === "replace-with-a-one-time-admin-setup-token" ||
          req.body.setupToken !== setupToken
        ) {
          return res.status(403).json({ message: "Admin setup token is missing or invalid" });
        }
        if (await User.exists({ role: "admin" })) {
          return res.status(403).json({ message: "An administrator is already registered" });
        }
      } else if (role !== "student") {
        return res.status(403).json({
          message: "Faculty and department accounts must be provisioned by an administrator",
        });
      }

      const existing = await User.findOne({ email });
      if (existing) {
        return res.status(409).json({ message: "Email is already registered" });
      }

      const resolvedStudentId =
        role === "student"
          ? studentId || `STU-${Date.now().toString().slice(-6)}`
          : studentId;

      const user = await User.create({
        name,
        email,
        password,
        role,
        walletAddress: walletAddress.toLowerCase(),
        studentId: resolvedStudentId,
        department,
      });

      if (role === "student") {
        await Student.findOneAndUpdate(
          { studentId: resolvedStudentId },
          {
            studentId: resolvedStudentId,
            user: user._id,
            fullName: name,
            email,
            department,
            program,
            enrollmentYear,
            walletAddress: walletAddress.toLowerCase(),
          },
          { upsert: true, new: true }
        );
      }

      await AuditLog.create({
        action: "USER_REGISTERED",
        actorId: user._id,
        actorRole: user.role,
        actorAddress: user.walletAddress,
        targetId: resolvedStudentId || user.email,
        details: `Registered ${user.role} account (${user.email})`,
      });

      const token = signToken(user);
      res.status(201).json({
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          walletAddress: user.walletAddress,
          studentId: user.studentId,
          department: user.department,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/auth/login
router.post(
  "/login",
  [
    body("email").isEmail().withMessage("Valid email is required").normalizeEmail(),
    body("password").notEmpty().withMessage("Password is required"),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const { email, password } = req.body;

      const user = await User.findOne({ email }).select("+password");
      if (!user || !(await user.comparePassword(password))) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      const token = signToken(user);
      res.json({
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          walletAddress: user.walletAddress,
          studentId: user.studentId,
          department: user.department,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/auth/me
router.get("/me", protect, async (req, res, next) => {
  try {
    let studentProfile = null;
    if (req.user.role === "student" && req.user.studentId) {
      studentProfile = await Student.findOne({ studentId: req.user.studentId });
    }

    res.json({
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        walletAddress: req.user.walletAddress,
        studentId: req.user.studentId,
        department: req.user.department,
      },
      studentProfile,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
