import { useEffect, useState } from "react";
import { GraduationCap, BookOpen, Award, FileText, Clock3 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../utils/api";
import CredentialCard from "../components/CredentialCard";
import EmptyState from "../components/EmptyState";
import LoadingSpinner from "../components/LoadingSpinner";
import StatCard from "../components/StatCard";
import { useToast } from "../components/Toast";

export default function StudentDashboard() {
  const { user } = useAuth();
  const showToast = useToast();
  const [records, setRecords] = useState([]);
  const [credentials, setCredentials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user?.studentId) {
      setLoading(false);
      return;
    }

    Promise.all([
      apiRequest(`/records/student/${encodeURIComponent(user.studentId)}`),
      apiRequest(`/credentials/student/${encodeURIComponent(user.studentId)}`),
    ])
      .then(([recData, credData]) => {
        setRecords(recData.records || []);
        setCredentials(credData.credentials || []);
      })
      .catch((err) => {
        setError(err.message);
        showToast(err.message || "Unable to load your academic profile.", "error");
      })
      .finally(() => setLoading(false));
  }, [user]);

  const statusBadge = (status) => {
    if (status === "finalized")
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (status === "approved")
      return "bg-blue-50 text-blue-700 border-blue-200";
    return "bg-amber-50 text-amber-700 border-amber-200";
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-teal-500/15 border border-teal-500/30">
            <GraduationCap className="w-6 h-6 text-teal-400" />
          </div>
          <div>
            <h1 className="page-heading">Student academic portal</h1>
            <p className="text-sm text-slate-400">
              {user?.name} &bull; Student ID:{" "}
              <span className="font-mono text-teal-400">{user?.studentId || "N/A"}</span>
            </p>
          </div>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Academic records" value={records.length} icon={FileText} tone="blue" />
        <StatCard label="Credentials issued" value={credentials.length} icon={Award} tone="teal" />
        <StatCard
          label="In review"
          value={records.filter((record) => record.status === "draft" || record.status === "approved").length}
          icon={Clock3}
          tone="amber"
        />
      </section>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading your academic profile..." />
      ) : (
        <>
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-teal-400" />
              <h2 className="text-xl font-bold text-white">Issued Blockchain Credentials</h2>
            </div>

            {credentials.length === 0 ? (
              <EmptyState title="No credentials yet" description={`No blockchain credentials have been issued for ${user?.studentId || "this account"}.`} icon={Award} />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {credentials.map((cred) => (
                  <CredentialCard key={cred._id} credential={cred} />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-teal-400" />
              <h2 className="text-xl font-bold text-white">Semester Academic Records</h2>
            </div>

            {records.length === 0 ? (
              <EmptyState title="No academic records yet" description="Semester records will appear here after they are submitted by faculty." icon={BookOpen} />
            ) : (
              <div className="space-y-4">
                {records.map((rec) => (
                  <div key={rec._id} className="card-surface p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-white">
                          {rec.recordType} &mdash; {rec.semester}
                        </h3>
                        <p className="text-xs font-mono text-slate-400">
                          Hash: {rec.documentHash}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-teal-400">
                          CGPA: {rec.cgpa}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold border uppercase ${statusBadge(
                            rec.status
                          )}`}
                        >
                          {rec.status}
                        </span>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="text-slate-500 border-b border-slate-200">
                          <tr>
                            <th className="py-2 pr-4">Code</th>
                            <th className="py-2 pr-4">Course</th>
                            <th className="py-2 pr-4">Credits</th>
                            <th className="py-2 pr-4">Grade</th>
                            <th className="py-2">Points</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {rec.courses.map((c, idx) => (
                            <tr key={idx}>
                              <td className="py-2 pr-4 font-mono text-teal-400">
                                {c.courseCode}
                              </td>
                              <td className="py-2 pr-4 text-slate-200">{c.courseName}</td>
                              <td className="py-2 pr-4 text-slate-300">{c.credits}</td>
                              <td className="py-2 pr-4 font-semibold text-white">{c.grade}</td>
                              <td className="py-2 text-slate-300">{c.gradePoints}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
