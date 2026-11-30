const express = require("express");
const multer = require("multer");
const { protect } = require("../middleware/auth");
const { authorize } = require("../middleware/role");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter(req, file, callback) {
    if (file.mimetype !== "application/pdf" || !file.originalname.toLowerCase().endsWith(".pdf")) {
      const error = new Error("Only PDF files can be uploaded");
      error.statusCode = 400;
      return callback(error);
    }
    callback(null, true);
  },
});

router.post("/upload", protect, authorize("admin"), upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "A PDF file is required" });
    }
    if (!req.file.buffer.subarray(0, 5).equals(Buffer.from("%PDF-"))) {
      return res.status(400).json({ message: "The uploaded file is not a valid PDF" });
    }
    if (!process.env.PINATA_API_KEY || !process.env.PINATA_SECRET_KEY) {
      return res.status(503).json({ message: "Pinata API credentials are not configured" });
    }

    const form = new FormData();
    form.append("file", new Blob([req.file.buffer], { type: "application/pdf" }), req.file.originalname);

    const response = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
      method: "POST",
      headers: {
        pinata_api_key: process.env.PINATA_API_KEY,
        pinata_secret_api_key: process.env.PINATA_SECRET_KEY,
      },
      body: form,
    });
    const result = await response.json();
    if (!response.ok) {
      return res.status(502).json({
        message: result.error?.details || result.error || "Pinata upload failed",
      });
    }
    if (!result.IpfsHash) {
      return res.status(502).json({ message: "Pinata did not return an IPFS CID" });
    }

    res.status(201).json({ cid: result.IpfsHash });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
