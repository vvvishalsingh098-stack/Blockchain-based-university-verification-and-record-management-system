import { useEffect, useState } from "react";
import { Plus, Trash2, FilePlus2 } from "lucide-react";
import { ethers } from "ethers";
import { apiRequest } from "../utils/api";
import { getAcademicRecordRegistryContract } from "../utils/contract";
import { useWallet } from "../context/WalletContext";
import { isUserRejection } from "../utils/crypto";
import TransactionStatus from "../components/TransactionStatus";

const EMPTY_COURSE = {
  courseCode: "",
  courseName: "",
  credits: 4,
  grade: "A",
  gradePoints: 9,
};

export default function FacultyDashboard() {
  const [studentId, setStudentId] = useState("STU-2026-001");
  const [recordType, setRecordType] = useState("Semester Grade Report");
  const [semester, setSemester] = useState("Semester 8");
  const [courses, setCourses] = useState([{ ...EMPTY_COURSE }]);
  const [submitOnChain, setSubmitOnChain] = useState(false);

  const [records, setRecords] = useState([]);
  const [txStatus, setTxStatus] = useState({ status: "idle", message: "", txHash: "" });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState("");

  const { getSigner } = useWallet();

  const loadRecords = () => {
    apiRequest("/records")
      .then((data) => setRecords(data.records || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadRecords();
  }, []);

  const computedCgpa = () => {
    let totalCredits = 0;
    let totalPoints = 0;
    for (const c of courses) {
      const cr = Number(c.credits) || 0;
      const gp = Number(c.gradePoints) || 0;
      totalCredits += cr;
      totalPoints += cr * gp;
    }
    return totalCredits ? (totalPoints / totalCredits).toFixed(2) : "0.00";
  };

  const addCourseRow = () => setCourses([...courses, { ...EMPTY_COURSE }]);
  const removeCourseRow = (idx) =>
    setCourses(courses.filter((_, i) => i !== idx));

  const updateCourse = (idx, field, value) => {
    const next = [...courses];
    next[idx] = { ...next[idx], [field]: value };
    setCourses(next);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback("");
    setTxStatus({ status: "idle", message: "", txHash: "" });

    try {
      let transactionHash = "";
      let onChainRecordId = null;

      if (submitOnChain) {
        const signer = await getSigner();
        const contract = getAcademicRecordRegistryContract(signer);
        const payloadBytes = ethers.toUtf8Bytes(
          JSON.stringify({ studentId, recordType, semester, courses })
        );
        const docHash = ethers.sha256(payloadBytes);

        setTxStatus({
          status: "signing",
          message: "Please confirm AcademicRecordRegistry.createRecord() in MetaMask.",
          txHash: "",
        });

        const tx = await contract.createRecord(
          studentId,
          recordType,
          `local-record-${Date.now()}`,
          docHash
        );

        setTxStatus({
          status: "confirming",
          message: "Waiting for block confirmation...",
          txHash: tx.hash,
        });

        const receipt = await tx.wait();
        transactionHash = receipt.hash;
        const recordEvent = receipt.logs
          .filter((log) => log.address.toLowerCase() === contract.target.toLowerCase())
          .map((log) => {
            try {
              return contract.interface.parseLog(log);
            } catch {
              return null;
            }
          })
          .find((event) => event?.name === "RecordCreated");
        if (!recordEvent) {
          throw new Error("Record transaction confirmed but RecordCreated event was missing.");
        }
        onChainRecordId = Number(recordEvent.args.recordId);

        setTxStatus({
          status: "confirmed",
          message: "Academic record hash recorded on-chain.",
          txHash: receipt.hash,
        });
      }

      await apiRequest("/records", {
        method: "POST",
        body: JSON.stringify({
          studentId,
          recordType,
          semester,
          courses: courses.map((c) => ({
            ...c,
            credits: Number(c.credits),
            gradePoints: Number(c.gradePoints),
          })),
          cgpa: Number(computedCgpa()),
          onChainRecordId,
          transactionHash,
        }),
      });

      setFeedback("Academic record created in Draft status for Department approval.");
      loadRecords();
    } catch (err) {
      if (isUserRejection(err)) {
        setTxStatus({
          status: "rejected",
          message: "You cancelled the MetaMask signature request.",
          txHash: "",
        });
      } else {
        setTxStatus({
          status: "error",
          message: err.message || "Failed to submit record.",
          txHash: "",
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex items-center gap-3">
        <div className="p-3 rounded-xl bg-teal-500/15 border border-teal-500/30">
          <FilePlus2 className="w-6 h-6 text-teal-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">Faculty Marks &amp; Record Portal</h1>
          <p className="text-sm text-slate-400">
            Submit student course grades, compute CGPA, and initiate department review
          </p>
        </div>
      </div>

      <TransactionStatus {...txStatus} />

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-sm">
          {feedback}
        </div>
      )}

      <form onSubmit={handleSubmit} className="card-surface p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Student ID
            </label>
            <input
              type="text"
              required
              className="input-field"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Record Type
            </label>
            <input
              type="text"
              required
              className="input-field"
              value={recordType}
              onChange={(e) => setRecordType(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Semester
            </label>
            <input
              type="text"
              required
              className="input-field"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Courses &amp; Grades</h2>
            <button
              type="button"
              onClick={addCourseRow}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              <Plus className="w-3.5 h-3.5 text-teal-400" /> Add Course
            </button>
          </div>

          {courses.map((course, idx) => (
            <div
              key={idx}
              className="grid grid-cols-2 md:grid-cols-6 gap-2 bg-navy-900/60 p-3 rounded-lg border border-navy-700"
            >
              <input
                type="text"
                required
                placeholder="CS801"
                className="input-field text-xs"
                value={course.courseCode}
                onChange={(e) => updateCourse(idx, "courseCode", e.target.value)}
              />
              <input
                type="text"
                required
                placeholder="Blockchain Systems"
                className="input-field text-xs md:col-span-2"
                value={course.courseName}
                onChange={(e) => updateCourse(idx, "courseName", e.target.value)}
              />
              <input
                type="number"
                required
                min={1}
                max={10}
                placeholder="Credits"
                className="input-field text-xs"
                value={course.credits}
                onChange={(e) => updateCourse(idx, "credits", e.target.value)}
              />
              <input
                type="text"
                required
                placeholder="Grade (A+)"
                className="input-field text-xs"
                value={course.grade}
                onChange={(e) => updateCourse(idx, "grade", e.target.value)}
              />
              <div className="flex gap-1.5">
                <input
                  type="number"
                  required
                  min={0}
                  max={10}
                  step="0.5"
                  placeholder="Points"
                  className="input-field text-xs"
                  value={course.gradePoints}
                  onChange={(e) => updateCourse(idx, "gradePoints", e.target.value)}
                />
                {courses.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeCourseRow(idx)}
                    className="p-2 rounded-lg bg-rose-500/15 text-rose-300 hover:bg-rose-500/30"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-navy-700">
          <div className="flex items-center gap-6">
            <div>
              <span className="text-xs text-slate-400">Calculated CGPA: </span>
              <span className="text-lg font-bold text-teal-400">{computedCgpa()}</span>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={submitOnChain}
                onChange={(e) => setSubmitOnChain(e.target.checked)}
                className="rounded border-navy-600 bg-navy-900 text-teal-500 focus:ring-teal-500"
              />
              Anchor hash on-chain via MetaMask (requires FACULTY_ROLE)
            </label>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? "Submitting..." : "Submit Academic Record"}
          </button>
        </div>
      </form>

      <div className="card-surface p-6 space-y-4">
        <h2 className="text-lg font-bold text-white">Submitted Academic Records</h2>
        <div className="space-y-2">
          {records.length === 0 ? (
            <p className="text-sm text-slate-400">No records submitted yet.</p>
          ) : (
            records.map((rec) => (
              <div
                key={rec._id}
                className="flex flex-wrap items-center justify-between gap-3 bg-navy-900/70 p-4 rounded-lg border border-navy-700"
              >
                <div>
                  <p className="text-sm font-semibold text-white">
                    {rec.studentId} &mdash; {rec.semester} ({rec.recordType})
                  </p>
                  <p className="text-xs text-slate-400">
                    Courses: {rec.courses.length} &bull; CGPA: {rec.cgpa}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold uppercase bg-navy-700 text-teal-400">
                  {rec.status}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
