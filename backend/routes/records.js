const express = require("express");
const { body, param } = require("express-validator");
const AcademicRecord = require("../models/AcademicRecord");
const AuditLog = require("../models/AuditLog");
const { protect } = require("../middleware/auth");
const { authorize } = require("../middleware/role");
const validateRequest = require("../middleware/validate");
const { computeRecordHash, calculateCgpa } = require("../controllers/recordController");

const router = express.Router();

// GET /api/records - List records for faculty, department, admin
router.get(
  "/",
  protect,
  authorize("faculty", "department", "admin"),
  async (req, res, next) => {
    try {
      const filter = {};
      if (req.query.status) filter.status = req.query.status;
      if (req.query.studentId) filter.studentId = req.query.studentId;

      const records = await AcademicRecord.find(filter)
        .populate("createdBy", "name email role")
        .populate("approvedBy", "name email role")
        .populate("finalizedBy", "name email role")
        .sort({ createdAt: -1 });

      res.json({ records });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/records - Create academic record (faculty only)
router.post(
  "/",
  protect,
  authorize("faculty"),
  [
    body("studentId").trim().notEmpty().withMessage("studentId is required"),
    body("recordType").optional().isString().trim(),
    body("semester").trim().notEmpty().withMessage("semester is required"),
    body("courses")
      .isArray({ min: 1 })
      .withMessage("At least one course entry is required"),
    body("courses.*.courseCode").trim().notEmpty().withMessage("courseCode required"),
    body("courses.*.courseName").trim().notEmpty().withMessage("courseName required"),
    body("courses.*.credits").isFloat({ min: 1, max: 10 }).withMessage("Invalid credits"),
    body("courses.*.grade").trim().notEmpty().withMessage("grade required"),
    body("courses.*.gradePoints")
      .isFloat({ min: 0, max: 10 })
      .withMessage("Invalid gradePoints"),
    body("cgpa").optional().isFloat({ min: 0, max: 10 }),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const {
        studentId,
        recordType = "Semester Grade Report",
        semester,
        courses,
        cgpa,
        ipfsCID = "",
        documentHash,
        onChainRecordId = null,
        transactionHash = "",
      } = req.body;

      const computedCgpa = cgpa !== undefined ? Number(cgpa) : calculateCgpa(courses);
      const resolvedHash =
        documentHash ||
        computeRecordHash({
          studentId,
          recordType,
          semester,
          courses,
          cgpa: computedCgpa,
        });

      const record = await AcademicRecord.create({
        studentId,
        recordType,
        semester,
        courses,
        cgpa: computedCgpa,
        status: "draft",
        ipfsCID,
        documentHash: resolvedHash,
        onChainRecordId,
        transactionHash,
        createdBy: req.user._id,
      });

      await AuditLog.create({
        action: "RECORD_CREATED",
        actorId: req.user._id,
        actorRole: req.user.role,
        actorAddress: req.user.walletAddress,
        targetId: `${studentId} (${semester})`,
        details: `Created academic record ${record._id} with CGPA ${computedCgpa}`,
        transactionHash,
      });

      res.status(201).json({ record });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/records/:id/approve - Department approves record
router.patch(
  "/:id/approve",
  protect,
  authorize("department", "admin"),
  [param("id").isMongoId().withMessage("Invalid record id")],
  validateRequest,
  async (req, res, next) => {
    try {
      const record = await AcademicRecord.findById(req.params.id);
      if (!record) {
        return res.status(404).json({ message: "Academic record not found" });
      }
      if (record.status !== "draft") {
        return res.status(400).json({
          message: `Record cannot be approved from status '${record.status}'`,
        });
      }

      record.status = "approved";
      record.approvedBy = req.user._id;
      record.approvedAt = new Date();
      if (req.body.transactionHash) {
        record.transactionHash = req.body.transactionHash;
      }
      await record.save();

      await AuditLog.create({
        action: "RECORD_APPROVED",
        actorId: req.user._id,
        actorRole: req.user.role,
        actorAddress: req.user.walletAddress,
        targetId: `${record.studentId} (${record.semester})`,
        details: `Department approved academic record ${record._id}`,
        transactionHash: req.body.transactionHash || record.transactionHash,
      });

      res.json({ record });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/records/:id/finalize - University Admin finalizes record
router.patch(
  "/:id/finalize",
  protect,
  authorize("admin"),
  [param("id").isMongoId().withMessage("Invalid record id")],
  validateRequest,
  async (req, res, next) => {
    try {
      const record = await AcademicRecord.findById(req.params.id);
      if (!record) {
        return res.status(404).json({ message: "Academic record not found" });
      }
      if (record.status !== "approved") {
        return res.status(400).json({
          message: `Record must be approved before finalization (current: '${record.status}')`,
        });
      }

      record.status = "finalized";
      record.finalizedBy = req.user._id;
      record.finalizedAt = new Date();
      if (req.body.transactionHash) {
        record.transactionHash = req.body.transactionHash;
      }
      await record.save();

      await AuditLog.create({
        action: "RECORD_FINALIZED",
        actorId: req.user._id,
        actorRole: req.user.role,
        actorAddress: req.user.walletAddress,
        targetId: `${record.studentId} (${record.semester})`,
        details: `University admin finalized academic record ${record._id}`,
        transactionHash: req.body.transactionHash || record.transactionHash,
      });

      res.json({ record });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/records/student/:studentId - Get academic records by studentId
router.get("/student/:studentId", protect, async (req, res, next) => {
  try {
    const { studentId } = req.params;

    if (req.user.role === "student" && req.user.studentId !== studentId) {
      return res.status(403).json({
        message: "Students can only access their own academic records",
      });
    }

    const records = await AcademicRecord.find({ studentId })
      .populate("createdBy", "name email")
      .populate("approvedBy", "name email")
      .populate("finalizedBy", "name email")
      .sort({ createdAt: -1 });

    res.json({ records });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
