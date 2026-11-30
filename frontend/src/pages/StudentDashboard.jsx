import { useEffect, useState } from "react";
import { GraduationCap, BookOpen, Award } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../utils/api";
import CredentialCard from "../components/CredentialCard";

export default function StudentDashboard() {
  const { user } = useAuth();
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
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [user]);

  const statusBadge = (status) => {
    if (status === "finalized")
      return "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
    if (status === "approved")
      return "bg-sky-500/15 text-sky-300 border-sky-500/30";
    return "bg-amber-500/15 text-amber-300 border-amber-500/30";
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="card-surface p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-teal-500/15 border border-teal-500/30">
            <GraduationCap className="w-6 h-6 text-teal-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Student Academic Portal</h1>
            <p className="text-sm text-slate-400">
              {user?.name} &bull; Student ID:{" "}
              <span className="font-mono text-teal-400">{user?.studentId || "N/A"}</span>
            </p>
          </div>
        </div>
        <div className="flex gap-4 text-center">
          <div className="bg-navy-900 px-4 py-2 rounded-lg border border-navy-700">
            <p className="text-xs text-slate-400">Records</p>
            <p className="text-xl font-bold text-white">{records.length}</p>
          </div>
          <div className="bg-navy-900 px-4 py-2 rounded-lg border border-navy-700">
            <p className="text-xs text-slate-400">Credentials</p>
            <p className="text-xl font-bold text-teal-400">{credentials.length}</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-slate-400">Loading your academic profile...</div>
      ) : (
        <>
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-teal-400" />
              <h2 className="text-xl font-bold text-white">Issued Blockchain Credentials</h2>
            </div>

            {credentials.length === 0 ? (
              <div className="card-surface p-8 text-center text-slate-400 text-sm">
                No blockchain credentials issued yet for {user?.studentId}.
              </div>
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
              <div className="card-surface p-8 text-center text-slate-400 text-sm">
                No semester records found yet.
              </div>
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
                        <thead className="text-slate-400 border-b border-navy-700">
                          <tr>
                            <th className="py-2 pr-4">Code</th>
                            <th className="py-2 pr-4">Course</th>
                            <th className="py-2 pr-4">Credits</th>
                            <th className="py-2 pr-4">Grade</th>
                            <th className="py-2">Points</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-navy-700/60">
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
