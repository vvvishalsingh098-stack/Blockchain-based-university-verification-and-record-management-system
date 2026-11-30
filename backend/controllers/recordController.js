const crypto = require("crypto");

function computeRecordHash(payload) {
  const canonical = JSON.stringify(payload);
  return `0x${crypto.createHash("sha256").update(canonical).digest("hex")}`;
}

function calculateCgpa(courses) {
  let totalCredits = 0;
  let weightedPoints = 0;
  for (const course of courses) {
    const credits = Number(course.credits) || 0;
    const points = Number(course.gradePoints) || 0;
    totalCredits += credits;
    weightedPoints += credits * points;
  }
  return totalCredits ? Number((weightedPoints / totalCredits).toFixed(2)) : 0;
}

module.exports = { computeRecordHash, calculateCgpa };
