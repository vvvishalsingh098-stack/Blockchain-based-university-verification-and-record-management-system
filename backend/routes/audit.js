const express = require("express");
const AuditLog = require("../models/AuditLog");

const router = express.Router();

// GET /api/audit-logs - Read audit logs (non-PII activity trail)
router.get("/", async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.action) filter.action = req.query.action;
    if (req.query.actorRole) filter.actorRole = req.query.actorRole;

    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const logs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit);

    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
