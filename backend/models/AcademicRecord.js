const mongoose = require("mongoose");

const courseSchema = new mongoose.Schema(
  {
    courseCode: { type: String, required: true, trim: true },
    courseName: { type: String, required: true, trim: true },
    credits: { type: Number, required: true, min: 1, max: 10 },
    grade: { type: String, required: true, trim: true },
    gradePoints: { type: Number, required: true, min: 0, max: 10 },
  },
  { _id: false }
);

const academicRecordSchema = new mongoose.Schema(
  {
    studentId: {
      type: String,
      required: true,
      index: true,
      trim: true,
    },
    recordType: {
      type: String,
      required: true,
      trim: true,
      default: "Semester Grade Report",
    },
    semester: {
      type: String,
      required: true,
      trim: true,
    },
    courses: {
      type: [courseSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "At least one course is required",
      },
    },
    cgpa: {
      type: Number,
      required: true,
      min: 0,
      max: 10,
    },
    status: {
      type: String,
      enum: ["draft", "approved", "finalized"],
      default: "draft",
    },
    ipfsCID: {
      type: String,
      default: "",
      trim: true,
    },
    documentHash: {
      type: String,
      required: true,
      trim: true,
    },
    onChainRecordId: {
      type: Number,
      default: null,
    },
    transactionHash: {
      type: String,
      default: "",
      trim: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    finalizedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    approvedAt: { type: Date },
    finalizedAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model("AcademicRecord", academicRecordSchema);
