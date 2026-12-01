const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");
const express = require("express");
const multer = require("multer");
const { protect } = require("../middleware/auth");
const { authorize } = require("../middleware/role");

const router = express.Router();
const uploadsDirectory = path.join(__dirname, "..", "uploads");
const allowedTypes = new Map([
  [".pdf", new Set(["application/pdf"])],
  [".png", new Set(["image/png"])],
  [".jpg", new Set(["image/jpeg"])],
  [".jpeg", new Set(["image/jpeg"])],
  [".doc", new Set(["application/msword", "application/octet-stream"])],
  [
    ".docx",
    new Set([
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/octet-stream",
    ]),
  ],
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!allowedTypes.get(extension)?.has(file.mimetype)) {
      const error = new Error("Upload a PDF, PNG, JPG, DOC, or DOCX file.");
      error.statusCode = 400;
      return callback(error);
    }
    callback(null, true);
  },
});

function pinataConfigured() {
  return Boolean(process.env.PINATA_API_KEY && process.env.PINATA_SECRET_KEY);
}

async function pinToIpfs(file) {
  const form = new FormData();
  form.append(
    "file",
    new Blob([file.buffer], { type: file.mimetype }),
    path.basename(file.originalname)
  );
  const response = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
    method: "POST",
    headers: {
      pinata_api_key: process.env.PINATA_API_KEY,
      pinata_secret_api_key: process.env.PINATA_SECRET_KEY,
    },
    body: form,
  });
  const result = await response.json();
  if (!response.ok || !result.IpfsHash) {
    throw new Error(
      result.error?.details || result.error || "Pinata upload failed."
    );
  }
  return result.IpfsHash;
}

router.post(
  "/upload",
  protect,
  authorize("admin"),
  upload.single("file"),
  async (req, res, next) => {
    try {
      if (!req.file || req.file.size === 0) {
        return res.status(400).json({ message: "Choose a non-empty document." });
      }

      if (pinataConfigured()) {
        const cid = await pinToIpfs(req.file);
        const gateway = (process.env.PINATA_GATEWAY_URL || "https://gateway.pinata.cloud/ipfs")
          .replace(/\/$/, "");
        return res.status(201).json({
          mode: "pinata",
          cid,
          fileUrl: `${gateway}/${cid}`,
        });
      }

      await fs.mkdir(uploadsDirectory, { recursive: true });
      const extension = path.extname(req.file.originalname).toLowerCase();
      const storedName = `${crypto.randomUUID()}${extension}`;
      await fs.writeFile(path.join(uploadsDirectory, storedName), req.file.buffer, {
        flag: "wx",
      });
      const publicBase = (
        process.env.API_PUBLIC_URL || `${req.protocol}://${req.get("host")}`
      ).replace(/\/$/, "");
      return res.status(201).json({
        mode: "backend",
        cid: "",
        fileUrl: `${publicBase}/uploads/${storedName}`,
      });
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;
