import { useEffect, useState } from "react";
import { Activity, ExternalLink } from "lucide-react";
import { apiRequest, getEtherscanTxUrl } from "../utils/api";

export default function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [filterAction, setFilterAction] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const query = filterAction ? `?action=${encodeURIComponent(filterAction)}` : "";
    setLoading(true);
    apiRequest(`/audit-logs${query}`)
      .then((data) => setLogs(data.logs || []))
      .catch(() => setLogs([]))
      .finally(() => setLoading(false));
  }, [filterAction]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-teal-500/15 border border-teal-500/30">
            <Activity className="w-6 h-6 text-teal-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">System Audit Trail</h1>
            <p className="text-sm text-slate-400">
              Chronological log of academic record transitions, credential issuance, and
              verifications
            </p>
          </div>
        </div>

        <select
          className="input-field w-56"
          value={filterAction}
          onChange={(e) => setFilterAction(e.target.value)}
        >
          <option value="">All Actions</option>
          <option value="RECORD_CREATED">RECORD_CREATED</option>
          <option value="RECORD_APPROVED">RECORD_APPROVED</option>
          <option value="RECORD_FINALIZED">RECORD_FINALIZED</option>
          <option value="CREDENTIAL_ISSUED">CREDENTIAL_ISSUED</option>
          <option value="CREDENTIAL_REVOKED">CREDENTIAL_REVOKED</option>
          <option value="CREDENTIAL_VERIFIED">CREDENTIAL_VERIFIED</option>
          <option value="FILE_HASH_VERIFIED">FILE_HASH_VERIFIED</option>
        </select>
      </div>

      <div className="card-surface overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-slate-400 text-sm">Loading audit logs...</p>
        ) : logs.length === 0 ? (
          <p className="p-8 text-center text-slate-400 text-sm">No audit events recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-900 text-slate-400 uppercase border-b border-navy-700">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor Role</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Details</th>
                  <th className="px-4 py-3">Tx Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-navy-900/40">
                    <td className="px-4 py-3 text-slate-400 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-teal-400">
                      {log.action}
                    </td>
                    <td className="px-4 py-3 uppercase text-slate-300">
                      {log.actorRole}
                    </td>
                    <td className="px-4 py-3 font-mono text-white">{log.targetId || "-"}</td>
                    <td className="px-4 py-3 text-slate-300">{log.details}</td>
                    <td className="px-4 py-3">
                      {log.transactionHash ? (
                        <a
                          href={getEtherscanTxUrl(log.transactionHash)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-teal-400 hover:underline"
                        >
                          {log.transactionHash.slice(0, 10)}...
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-slate-500">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
