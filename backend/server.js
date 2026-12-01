require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const connectDB = require("./config/db");
const errorHandler = require("./middleware/errorHandler");

const authRoutes = require("./routes/authRoutes");
const recordRoutes = require("./routes/recordRoutes");
const credentialRoutes = require("./routes/credentialRoutes");
const blockchainRoutes = require("./routes/blockchainRoutes");
const auditRoutes = require("./routes/audit");
const studentRoutes = require("./routes/students");
const ipfsRoutes = require("./routes/ipfs");
const fileRoutes = require("./routes/files");

const app = express();

// Security headers
app.use(helmet());

// CORS
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((s) => s.trim());

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests, please try again later." },
});
app.use("/api/", apiLimiter);

// Body parsers (15mb limit to allow base64 PDF uploads for /verify-file)
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));
app.use("/uploads", express.static(require("path").join(__dirname, "uploads"), {
  dotfiles: "deny",
  fallthrough: false,
  index: false,
  maxAge: "1d",
  setHeaders(res) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Disposition", "attachment");
  },
}));

// Health check
app.get("/", (req, res) => {
  res.json({ message: "University Academic Records & Credential Verification API" });
});
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "university-credentials-api" });
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/records", recordRoutes);
app.use("/api/credentials", credentialRoutes);
app.use("/api/blockchain", blockchainRoutes);
app.use("/api/ipfs", ipfsRoutes);
app.use("/api/files", fileRoutes);
app.use("/api/audit-logs", auditRoutes);
app.use("/api/students", studentRoutes);

// 404 fallback
app.use((req, res) => {
  res.status(404).json({ message: "API route not found" });
});

// Global error handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  connectDB()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Server listening on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error("Failed to start server:", err.message);
      process.exit(1);
    });
}

module.exports = app;
