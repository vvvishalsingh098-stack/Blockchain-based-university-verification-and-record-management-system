const mongoose = require("mongoose");

const credentialSchema = new mongoose.Schema(
  {
    credentialId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    studentId: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },
    credentialType: {
      type: String,
      required: true,
      trim: true,
    },
    ipfsCID: {
      type: String,
      default: "",
      trim: true,
    },
    fileUrl: {
      type: String,
      default: "",
      trim: true,
      trim: true,
    },
    documentHash: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    stampedDocumentHash: {
      type: String,
      default: "",
      lowercase: true,
      trim: true,
    },
    issuerWallet: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    issueDate: {
      type: Date,
      default: Date.now,
    },
    expiryDate: {
      type: Date,
      default: null,
    },
    isValid: {
      type: Boolean,
      default: true,
    },
    revokedReason: {
      type: String,
      default: "",
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    transactionHash: {
      type: String,
      default: "",
      trim: true,
    },
    blockNumber: {
      type: Number,
      default: null,
    },
    qrCodeUrl: {
      type: String,
      default: "",
    },
    issuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Credential", credentialSchema);
