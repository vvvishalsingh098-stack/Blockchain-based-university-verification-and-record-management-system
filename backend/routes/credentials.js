const crypto = require("crypto");
const express = require("express");
const QRCode = require("qrcode");
const { body } = require("express-validator");
const Credential = require("../models/Credential");
const AuditLog = require("../models/AuditLog");
const { protect } = require("../middleware/auth");
const { authorize } = require("../middleware/role");
const validateRequest = require("../middleware/validate");
const { normalizeHexHash, isExpiredDate } = require("../controllers/credentialController");
const {
  verifyCredentialOnChain,
  verifyHashOnChain,
} = require("../config/blockchain");

const router = express.Router();

// GET /api/credentials - List credentials (authorized staff/verifier)
router.get(
  "/",
  protect,
  authorize("admin", "faculty", "department", "verifier"),
  async (req, res, next) => {
    try {
      const credentials = await Credential.find().sort({ createdAt: -1 });
      res.json({ credentials });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/credentials/student/:studentId - Student or staff views student credentials
router.get("/student/:studentId", protect, async (req, res, next) => {
  try {
    const { studentId } = req.params;
    if (req.user.role === "student" && req.user.studentId !== studentId) {
      return res.status(403).json({
        message: "Students can only access their own credentials",
      });
    }
    const credentials = await Credential.find({ studentId }).sort({ createdAt: -1 });
    res.json({ credentials });
  } catch (err) {
    next(err);
  }
});

// POST /api/credentials/issue - Admin saves issued credential metadata
router.post(
  "/issue",
  protect,
  authorize("admin"),
  [
    body("credentialId").trim().notEmpty().withMessage("credentialId is required"),
    body("studentId").trim().notEmpty().withMessage("studentId is required"),
    body("credentialType").trim().notEmpty().withMessage("credentialType is required"),
    body("ipfsCID").trim().notEmpty().withMessage("ipfsCID is required"),
    body("documentHash")
      .trim()
      .matches(/^(0x)?[a-fA-F0-9]{64}$/)
      .withMessage("documentHash must be a valid SHA-256 hex digest"),
    body("issuerWallet").trim().notEmpty().withMessage("issuerWallet is required"),
    body("transactionHash").optional().isString().trim(),
    body("blockNumber").optional().isInt({ min: 0 }),
    body("expiryDate").optional({ nullable: true }).isISO8601(),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const {
        credentialId,
        studentId,
        credentialType,
        ipfsCID,
        documentHash,
        issuerWallet,
        transactionHash = "",
        blockNumber = null,
        expiryDate = null,
      } = req.body;

      const normalizedHash = normalizeHexHash(documentHash);

      const existingId = await Credential.findOne({ credentialId });
      if (existingId) {
        return res.status(409).json({ message: "Credential ID already exists" });
      }

      const existingHash = await Credential.findOne({ documentHash: normalizedHash });
      if (existingHash) {
        return res
          .status(409)
          .json({ message: "A credential with this document hash already exists" });
      }

      const clientUrl = (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "");
      const verifyTargetUrl = `${clientUrl}/verify?id=${encodeURIComponent(credentialId)}`;
      const qrCodeUrl = await QRCode.toDataURL(verifyTargetUrl, {
        width: 260,
        margin: 2,
      });

      const credential = await Credential.create({
        credentialId,
        studentId,
        credentialType,
        ipfsCID,
        documentHash: normalizedHash,
        issuerWallet: issuerWallet.toLowerCase(),
        issueDate: new Date(),
        expiryDate: expiryDate ? new Date(expiryDate) : null,
        isValid: true,
        transactionHash,
        blockNumber,
        qrCodeUrl,
        issuedBy: req.user._id,
      });

      await AuditLog.create({
        action: "CREDENTIAL_ISSUED",
        actorId: req.user._id,
        actorRole: req.user.role,
        actorAddress: issuerWallet.toLowerCase(),
        targetId: credentialId,
        details: `Issued ${credentialType} for ${studentId}`,
        transactionHash,
        blockNumber,
      });

      res.status(201).json({ credential, verifyUrl: verifyTargetUrl });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/credentials/verify/:id - Public verification (no auth)
router.get("/verify/:id", async (req, res, next) => {
  try {
    const credentialId = req.params.id.trim();
    const credential = await Credential.findOne({ credentialId });
    const onChain = await verifyCredentialOnChain(credentialId);

    if (!credential && (!onChain.available || !onChain.found)) {
      return res.status(404).json({
        valid: false,
        status: "NOT_FOUND",
        message: "Credential not found in registry or on-chain",
      });
    }

    const dbExpired = credential ? isExpiredDate(credential.expiryDate) : false;
    const dbRevoked = credential ? !credential.isValid : false;
    const chainExpired = onChain.available && onChain.found ? onChain.isExpired : false;
    const chainRevoked =
      onChain.available && onChain.found ? !onChain.isValid && !onChain.isExpired : false;

    const isExpired = dbExpired || chainExpired;
    const isRevoked = dbRevoked || chainRevoked;
    const valid = !isExpired && !isRevoked;

    let status = "VALID";
    if (isRevoked) status = "REVOKED";
    else if (isExpired) status = "EXPIRED";

    await AuditLog.create({
      action: "CREDENTIAL_VERIFIED",
      actorRole: "public_verifier",
      targetId: credentialId,
      details: `Public verification checked (${status})`,
      transactionHash: credential?.transactionHash || "",
    });

    res.json({
      valid,
      status,
      credential: credential
        ? {
            credentialId: credential.credentialId,
            studentId: credential.studentId,
            credentialType: credential.credentialType,
            ipfsCID: credential.ipfsCID,
            documentHash: credential.documentHash,
            issuerWallet: credential.issuerWallet,
            issueDate: credential.issueDate,
            expiryDate: credential.expiryDate,
            isValid: credential.isValid,
            revokedReason: credential.revokedReason,
            revokedAt: credential.revokedAt,
            transactionHash: credential.transactionHash,
            blockNumber: credential.blockNumber,
            qrCodeUrl: credential.qrCodeUrl,
          }
        : null,
      onChain,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/credentials/verify-file - Public PDF/file SHA-256 verification (no auth)
router.post(
  "/verify-file",
  [
    body("fileBase64").notEmpty().withMessage("fileBase64 is required"),
    body("credentialId").optional().isString().trim(),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const { fileBase64, credentialId } = req.body;

      // Strip optional Data URL header (e.g. "data:application/pdf;base64,...")
      const cleanBase64 = fileBase64.includes(",")
        ? fileBase64.split(",")[1]
        : fileBase64;

      const buffer = Buffer.from(cleanBase64, "base64");
      if (!buffer.length) {
        return res.status(400).json({ message: "Invalid base64 file content" });
      }

      const computedHash =
        "0x" + crypto.createHash("sha256").update(buffer).digest("hex");

      let credential = null;
      if (credentialId) {
        credential = await Credential.findOne({ credentialId });
      } else {
        credential = await Credential.findOne({ documentHash: computedHash });
      }

      if (!credential) {
        await AuditLog.create({
          action: "FILE_HASH_VERIFIED",
          actorRole: "public_verifier",
          targetId: credentialId || computedHash,
          details: "Uploaded file hash did not match any registered credential (TAMPERED/UNKNOWN)",
        });

        return res.json({
          tampered: true,
          hashMatches: false,
          valid: false,
          status: credentialId ? "TAMPERED" : "NOT_FOUND",
          computedHash,
          expectedHash: null,
          credential: null,
          message: credentialId
            ? "Credential record not found or file hash does not match"
            : "No issued credential matches the uploaded file hash",
        });
      }

      const hashMatches = credential.documentHash.toLowerCase() === computedHash.toLowerCase();
      const onChainHashCheck = await verifyHashOnChain(
        credential.credentialId,
        computedHash
      );

      const effectiveMatch =
        onChainHashCheck.available ? hashMatches && onChainHashCheck.hashMatches : hashMatches;
      const expired = isExpiredDate(credential.expiryDate);
      const revoked = !credential.isValid;

      const tampered = !effectiveMatch;
      const valid = effectiveMatch && !expired && !revoked;

      let status = "VALID";
      if (tampered) status = "TAMPERED";
      else if (revoked) status = "REVOKED";
      else if (expired) status = "EXPIRED";

      await AuditLog.create({
        action: "FILE_HASH_VERIFIED",
        actorRole: "public_verifier",
        targetId: credential.credentialId,
        details: `Server-side SHA-256 verification result: ${status}`,
        transactionHash: credential.transactionHash,
      });

      res.json({
        tampered,
        hashMatches: effectiveMatch,
        valid,
        status,
        computedHash,
        expectedHash: credential.documentHash,
        onChainHashCheck,
        credential: {
          credentialId: credential.credentialId,
          studentId: credential.studentId,
          credentialType: credential.credentialType,
          ipfsCID: credential.ipfsCID,
          documentHash: credential.documentHash,
          issuerWallet: credential.issuerWallet,
          issueDate: credential.issueDate,
          expiryDate: credential.expiryDate,
          isValid: credential.isValid,
          revokedReason: credential.revokedReason,
          transactionHash: credential.transactionHash,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/credentials/:id/revoke - Admin revokes credential
router.post(
  "/:id/revoke",
  protect,
  authorize("admin"),
  [
    body("reason").trim().notEmpty().withMessage("Revocation reason is required"),
    body("transactionHash").optional().isString().trim(),
  ],
  validateRequest,
  async (req, res, next) => {
    try {
      const credential = await Credential.findOne({ credentialId: req.params.id });
      if (!credential) {
        return res.status(404).json({ message: "Credential not found" });
      }
      if (!credential.isValid) {
        return res.status(400).json({ message: "Credential is already revoked" });
      }

      credential.isValid = false;
      credential.revokedReason = req.body.reason;
      credential.revokedAt = new Date();
      if (req.body.transactionHash) {
        credential.transactionHash = req.body.transactionHash;
      }
      await credential.save();

      await AuditLog.create({
        action: "CREDENTIAL_REVOKED",
        actorId: req.user._id,
        actorRole: req.user.role,
        actorAddress: req.user.walletAddress,
        targetId: credential.credentialId,
        details: `Revoked credential: ${req.body.reason}`,
        transactionHash: req.body.transactionHash || credential.transactionHash,
      });

      res.json({ credential });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
