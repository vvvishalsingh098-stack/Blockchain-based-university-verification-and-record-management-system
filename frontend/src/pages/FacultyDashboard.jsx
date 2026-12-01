import { useEffect, useState } from "react";
import {
  Plus,
  Trash2,
  FilePlus2,
  FileText,
  Clock3,
  CircleCheck,
  Loader2,
} from "lucide-react";
import { ethers } from "ethers";
import { apiRequest } from "../utils/api";
import { getAcademicRecordRegistryContract } from "../utils/contract";
import { useWallet } from "../context/WalletContext";
import { isUserRejection } from "../utils/crypto";
import TransactionStatus from "../components/TransactionStatus";
import EmptyState from "../components/EmptyState";
import StatCard from "../components/StatCard";
import { useToast } from "../components/Toast";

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
  const [recordsLoading, setRecordsLoading] = useState(true);
  const [recordsError, setRecordsError] = useState("");
  const [txStatus, setTxStatus] = useState({ status: "idle", message: "", txHash: "" });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState("");

  const { getSigner } = useWallet();
  const showToast = useToast();

  const loadRecords = async () => {
    setRecordsLoading(true);
    setRecordsError("");
    try {
      const data = await apiRequest("/records");
      setRecords(data.records || []);
    } catch (err) {
      setRecordsError(err.message || "Unable to load academic records.");
      showToast(err.message || "Unable to load academic records.", "error");
    } finally {
      setRecordsLoading(false);
    }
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
      showToast("Academic record submitted for department approval.");
      loadRecords();
    } catch (err) {
      if (isUserRejection(err)) {
        setTxStatus({
          status: "rejected",
          message: "You cancelled the MetaMask signature request.",
          txHash: "",
        });
        showToast("MetaMask signature was rejected.", "error");
      } else {
        setTxStatus({
          status: "error",
          message: err.message || "Failed to submit record.",
          txHash: "",
        });
        showToast(err.message || "Failed to submit record.", "error");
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
          <h1 className="page-heading">Faculty marks &amp; records</h1>
          <p className="text-sm text-slate-400">
            Submit student course grades, compute CGPA, and initiate department review
          </p>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Records submitted" value={records.length} icon={FileText} tone="blue" />
        <StatCard
          label="Awaiting review"
          value={records.filter((record) => record.status === "draft").length}
          icon={Clock3}
          tone="amber"
        />
        <StatCard
          label="Finalized"
          value={records.filter((record) => record.status === "finalized").length}
          icon={CircleCheck}
          tone="green"
        />
      </section>

      <TransactionStatus {...txStatus} />

      {feedback && (
        <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-sm">
          {feedback}
        </div>
      )}
      {recordsError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {recordsError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="card-surface p-6 sm:p-8 space-y-6">
        <div>
          <h2 className="text-lg font-bold text-white">Create an academic record</h2>
          <p className="mt-1 text-sm text-slate-500">Enter student details and coursework to calculate the semester CGPA.</p>
        </div>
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
              className="grid grid-cols-2 md:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200"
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
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? "Submitting..." : "Submit academic record"}
          </button>
        </div>
      </form>

      <div className="card-surface p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white">Submitted academic records</h2>
          <p className="mt-1 text-sm text-slate-500">Track records through the approval process.</p>
        </div>
        <div className="space-y-2">
          {recordsLoading ? (
            <div className="flex items-center justify-center gap-2 py-6 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-teal-700" /> Loading records...
            </div>
          ) : records.length === 0 ? (
            <EmptyState title="No records submitted" description="Records you submit will be listed here." icon={FileText} />
          ) : (
            records.map((rec) => (
              <div
                key={rec._id}
                className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200"
              >
                <div>
                  <p className="text-sm font-semibold text-white">
                    {rec.studentId} &mdash; {rec.semester} ({rec.recordType})
                  </p>
                  <p className="text-xs text-slate-400">
                    Courses: {rec.courses.length} &bull; CGPA: {rec.cgpa}
                  </p>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase border ${
                  rec.status === "finalized"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : rec.status === "approved"
                    ? "bg-blue-50 text-blue-700 border-blue-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}>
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
