import { useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";
import { Activity, ExternalLink, FileCheck2, History } from "lucide-react";
import { apiRequest, getEtherscanTxUrl } from "../utils/api";
import {
  getAcademicRecordRegistryContract,
  getCredentialRegistryContract,
} from "../utils/contract";
import EmptyState from "../components/EmptyState";
import LoadingSpinner from "../components/LoadingSpinner";
import { useToast } from "../components/Toast";

const ACTIONS = [
  "RECORD_CREATED",
  "RECORD_APPROVED",
  "RECORD_FINALIZED",
  "CREDENTIAL_ISSUED",
  "CREDENTIAL_REVOKED",
  "CREDENTIAL_VERIFIED",
  "FILE_HASH_VERIFIED",
];

const EVENT_ACTIONS = [
  ["RecordCreated", "RECORD_CREATED"],
  ["RecordApproved", "RECORD_APPROVED"],
  ["RecordFinalized", "RECORD_FINALIZED"],
  ["CredentialIssued", "CREDENTIAL_ISSUED"],
  ["CredentialRevoked", "CREDENTIAL_REVOKED"],
  ["CredentialVerified", "CREDENTIAL_VERIFIED"],
];

async function loadOnChainEvents() {
  const provider = new ethers.JsonRpcProvider(
    import.meta.env.VITE_RPC_URL || "http://127.0.0.1:8545"
  );
  const latestBlock = await provider.getBlockNumber();
  const fromBlock = Math.max(0, latestBlock - 9999);
  const contracts = [
    getAcademicRecordRegistryContract(provider),
    getCredentialRegistryContract(provider),
  ];

  const events = await Promise.all(
    contracts.flatMap((contract) =>
      EVENT_ACTIONS.filter(([name]) =>
        contract.interface.fragments.some(
          (fragment) => fragment.type === "event" && fragment.name === name
        )
      ).map(
        async ([name, action]) => ({
          action,
          entries: await contract.queryFilter(name, fromBlock, latestBlock),
        })
      )
    )
  );

  return events.flatMap(({ action, entries }) =>
    entries.map((entry) => {
      const args = entry.args;
      const timestamp = args.timestamp ?? args.issueDate ?? 0;
      const targetId = args.credentialId ?? args.recordId ?? "-";
      const detailByAction = {
        RECORD_CREATED: `Academic record ${targetId} created for ${args.studentId}`,
        RECORD_APPROVED: `Academic record ${targetId} approved`,
        RECORD_FINALIZED: `Academic record ${targetId} finalized`,
        CREDENTIAL_ISSUED: `Credential ${targetId} issued for ${args.studentId}`,
        CREDENTIAL_REVOKED: `Credential ${targetId} revoked: ${args.reason}`,
        CREDENTIAL_VERIFIED: `Credential ${targetId} verified`,
      };

      return {
        _id: `chain:${entry.transactionHash}:${entry.index}`,
        action,
        actorRole: "on-chain",
        targetId: String(targetId),
        details: detailByAction[action],
        transactionHash: entry.transactionHash,
        blockNumber: entry.blockNumber,
        createdAt: new Date(Number(timestamp) * 1000).toISOString(),
      };
    })
  );
}

export default function AuditLog() {
  const [logs, setLogs] = useState([]);
  const [chainLogs, setChainLogs] = useState([]);
  const [filterAction, setFilterAction] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [chainError, setChainError] = useState("");
  const showToast = useToast();

  useEffect(() => {
    let active = true;
    const query = filterAction ? `?action=${encodeURIComponent(filterAction)}` : "";

    async function loadLogs() {
      setLoading(true);
      setError("");
      setChainError("");

      const [apiResult, chainResult] = await Promise.allSettled([
        apiRequest(`/audit-logs${query}`),
        loadOnChainEvents(),
      ]);

      if (!active) return;

      if (apiResult.status === "fulfilled") {
        setLogs(apiResult.value.logs || []);
      } else {
        setLogs([]);
        setError(apiResult.reason.message || "Unable to load audit history.");
        showToast(apiResult.reason.message || "Unable to load audit history.", "error");
      }

      if (chainResult.status === "fulfilled") {
        setChainLogs(chainResult.value);
      } else {
        setChainLogs([]);
        setChainError(chainResult.reason.message || "On-chain events are unavailable.");
        showToast(chainResult.reason.message || "On-chain events are unavailable.", "error");
      }

      setLoading(false);
    }

    loadLogs();
    return () => {
      active = false;
    };
  }, [filterAction, showToast]);

  const visibleLogs = useMemo(() => {
    const filteredChainLogs = chainLogs.filter(
      (log) => !filterAction || log.action === filterAction
    );
    const merged = [...logs, ...filteredChainLogs];
    const deduplicated = merged.filter((log, index, entries) => {
      if (!log.transactionHash) return true;
      return entries.findIndex(
        (candidate) =>
          candidate.action === log.action &&
          candidate.transactionHash === log.transactionHash
      ) === index;
    });

    return deduplicated.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [logs, chainLogs, filterAction]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="hidden sm:flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">
              Transparency &amp; accountability
            </p>
            <h1 className="page-heading mt-1">System audit trail</h1>
            <p className="page-subheading">
              Database activity and recent on-chain events, with transaction references.
            </p>
          </div>
        </div>

        <label className="w-full sm:w-64">
          <span className="mb-1.5 block text-xs font-semibold text-slate-500">Filter by event</span>
          <select
            className="input-field"
            value={filterAction}
            onChange={(e) => setFilterAction(e.target.value)}
          >
            <option value="">All actions</option>
            {ACTIONS.map((action) => (
              <option key={action} value={action}>{action.replaceAll("_", " ")}</option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}
      {chainError && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Database history remains available, but on-chain events could not be loaded: {chainError}
        </div>
      )}

      <section className="card-surface p-5 sm:p-8">
        <div className="mb-6 flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="font-bold text-white">Activity history</h2>
            <p className="mt-1 text-xs text-slate-500">
              {visibleLogs.length} {visibleLogs.length === 1 ? "event" : "events"} recorded
            </p>
          </div>
          <History className="h-5 w-5 text-slate-400" />
        </div>

        {loading ? (
          <LoadingSpinner label="Loading audit events..." className="py-12" />
        ) : visibleLogs.length === 0 ? (
          <EmptyState
            title="No audit events found"
            description="Events will appear here as records and credentials move through the system."
            icon={FileCheck2}
          />
        ) : (
          <ol className="relative ml-2 border-l border-slate-200">
            {visibleLogs.map((log) => (
              <li key={log._id} className="relative pb-8 pl-7 last:pb-0">
                <span className="absolute -left-[9px] top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-teal-500 ring-2 ring-teal-100" />
                <article className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-teal-100 bg-teal-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-teal-800">
                          {log.action?.replaceAll("_", " ")}
                        </span>
                        <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                          {log.actorRole}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-navy-950">
                        {log.details || "System activity recorded"}
                      </h3>
                    </div>
                    <time className="whitespace-nowrap text-xs text-slate-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </time>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 text-xs">
                    <p className="text-slate-500">
                      Target: <span className="font-mono text-slate-700">{log.targetId || "-"}</span>
                      {log.blockNumber && ` · Block ${log.blockNumber}`}
                    </p>
                    {log.transactionHash ? (
                      <a
                        href={getEtherscanTxUrl(log.transactionHash)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-teal-700 hover:text-teal-800 hover:underline"
                      >
                        {log.transactionHash.slice(0, 10)}...
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-slate-400">No transaction reference</span>
                    )}
                  </div>
                </article>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
