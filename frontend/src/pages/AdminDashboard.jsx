import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Shield,
  CheckCircle,
  Lock,
  PlusCircle,
  FileText,
  Award,
  Clock3,
} from "lucide-react";
import { apiRequest } from "../utils/api";
import {
  getAcademicRecordRegistryContract,
  getCredentialRegistryContract,
} from "../utils/contract";
import { useAuth } from "../context/AuthContext";
import { useWallet } from "../context/WalletContext";
import { isUserRejection } from "../utils/crypto";
import CredentialCard from "../components/CredentialCard";
import TransactionStatus from "../components/TransactionStatus";
import EmptyState from "../components/EmptyState";
import LoadingSpinner from "../components/LoadingSpinner";
import StatCard from "../components/StatCard";
import { useToast } from "../components/Toast";
import ConfirmDialog from "../components/ConfirmDialog";

export default function AdminDashboard() {
  const { user } = useAuth();
  const { getSigner } = useWallet();
  const showToast = useToast();

  const [records, setRecords] = useState([]);
  const [credentials, setCredentials] = useState([]);
  const [txStatus, setTxStatus] = useState({ status: "idle", message: "", txHash: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pendingAction, setPendingAction] = useState(null);

  const fetchData = async () => {
    setError("");
    try {
      const [recRes, credRes] = await Promise.all([
        apiRequest("/records"),
        apiRequest("/credentials"),
      ]);
      setRecords(recRes.records || []);
      setCredentials(credRes.credentials || []);
    } catch (err) {
      setError(err.message);
      showToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleApproveRecord = async (record) => {
    setError("");
    try {
      let transactionHash = "";
      if (record.onChainRecordId !== null && record.onChainRecordId !== undefined) {
        const contract = getAcademicRecordRegistryContract(await getSigner());
        const tx = await contract.approveRecord(record.onChainRecordId);
        const receipt = await tx.wait();
        transactionHash = receipt.hash;
      }
      await apiRequest(`/records/${record._id}/approve`, {
        method: "PATCH",
        body: JSON.stringify({ transactionHash }),
      });
      showToast("Academic record approved.");
      await fetchData();
    } catch (err) {
      setError(err.message);
      showToast(err.message, "error");
    }
  };

  const handleFinalizeRecord = async (record) => {
    setError("");
    try {
      let transactionHash = "";
      if (record.onChainRecordId !== null && record.onChainRecordId !== undefined) {
        const contract = getAcademicRecordRegistryContract(await getSigner());
        const tx = await contract.finalizeRecord(record.onChainRecordId);
        const receipt = await tx.wait();
        transactionHash = receipt.hash;
      }
      await apiRequest(`/records/${record._id}/finalize`, {
        method: "PATCH",
        body: JSON.stringify({ transactionHash }),
      });
      showToast("Academic record finalized.");
      await fetchData();
    } catch (err) {
      setError(err.message);
      showToast(err.message, "error");
    }
  };

  const handleRevokeCredential = async (credential, reason) => {
    if (!reason || !reason.trim()) return;

    setError("");
    setTxStatus({ status: "idle", message: "", txHash: "" });
    let transactionHash = "";

    try {
      if (!window.ethereum) {
        throw new Error("MetaMask is required to revoke a credential on-chain.");
      }

      try {
        const signer = await getSigner();
        const contract = getCredentialRegistryContract(signer);
        setTxStatus({
          status: "signing",
          message: "Confirm revokeCredential() in MetaMask...",
          txHash: "",
        });
        const tx = await contract.revokeCredential(credential.credentialId, reason.trim());
        setTxStatus({
          status: "confirming",
          message: "Waiting for revocation block confirmation...",
          txHash: tx.hash,
        });
        const receipt = await tx.wait();
        transactionHash = receipt.hash;
        setTxStatus({
          status: "confirmed",
          message: `Credential ${credential.credentialId} revoked on-chain.`,
          txHash: receipt.hash,
        });
      } catch (chainErr) {
        if (isUserRejection(chainErr)) {
          setTxStatus({
            status: "rejected",
            message: "MetaMask revocation signature was rejected.",
            txHash: "",
          });
          return;
        }
        throw chainErr;
      }

      await apiRequest(`/credentials/${encodeURIComponent(credential.credentialId)}/revoke`, {
        method: "POST",
        body: JSON.stringify({ reason: reason.trim(), transactionHash }),
      });

      await fetchData();
      showToast("Credential revoked.");
    } catch (err) {
      setTxStatus({ status: "error", message: err.message, txHash: "" });
      showToast(err.message, "error");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-teal-500/15 border border-teal-500/30">
            <Shield className="w-6 h-6 text-teal-400" />
          </div>
          <div>
            <h1 className="page-heading">
              {user?.role === "department"
                ? "Department Approval Dashboard"
                : "University Administration Dashboard"}
            </h1>
            <p className="text-sm text-slate-400">
              Approve academic records, finalize transcripts, and manage issued credentials
            </p>
          </div>
        </div>

        {user?.role === "admin" && (
          <Link to="/issue-credential" className="btn-primary">
            <PlusCircle className="w-4 h-4" />
            Issue New Credential
          </Link>
        )}
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Academic records" value={records.length} icon={FileText} tone="blue" />
        <StatCard
          label="Awaiting review"
          value={records.filter((record) => record.status === "draft").length}
          icon={Clock3}
          tone="amber"
        />
        <StatCard label="Credentials issued" value={credentials.length} icon={Award} tone="teal" />
      </section>

      <TransactionStatus {...txStatus} />

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      <section className="card-surface p-6 sm:p-8 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white">Academic record approval queue</h2>
          <p className="mt-1 text-sm text-slate-500">Review submissions and progress records through each stage.</p>
        </div>
        {loading ? (
          <LoadingSpinner label="Loading records..." className="py-6" />
        ) : records.length === 0 ? (
          <EmptyState title="No academic records to review" description="New submissions will appear here." icon={FileText} />
        ) : (
          <div className="space-y-3">
            {records.map((rec) => (
              <div
                key={rec._id}
                className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200"
              >
                <div>
                  <p className="font-semibold text-white text-sm">
                    {rec.studentId} &mdash; {rec.recordType} ({rec.semester})
                  </p>
                  <p className="text-xs text-slate-400">
                    CGPA: <span className="text-teal-400 font-semibold">{rec.cgpa}</span>{" "}
                    &bull; Hash:{" "}
                    <span className="font-mono">{rec.documentHash?.slice(0, 18)}...</span>
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase border ${
                    rec.status === "finalized"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : rec.status === "approved"
                      ? "bg-blue-50 text-blue-700 border-blue-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}>
                    {rec.status}
                  </span>

                  {user?.role === "department" && rec.status === "draft" && (
                    <button
                      onClick={() => handleApproveRecord(rec)}
                      className="btn-primary text-xs py-1.5 px-3"
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> Approve
                    </button>
                  )}

                  {user?.role === "admin" && rec.status === "approved" && (
                    <button
                      onClick={() => setPendingAction({ type: "finalize", record: rec })}
                      className="btn-primary text-xs py-1.5 px-3"
                    >
                      <Lock className="w-3.5 h-3.5" /> Finalize
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white">Issued credentials registry</h2>
          <p className="mt-1 text-sm text-slate-500">View active and revoked credentials.</p>
        </div>
        {credentials.length === 0 ? (
          <EmptyState title="No credentials issued" description="Issued credentials will be listed here." icon={Award} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {credentials.map((cred) => (
              <CredentialCard
                key={cred._id}
                credential={cred}
                onRevoke={user?.role === "admin"
                  ? (credential) => setPendingAction({ type: "revoke", credential })
                  : undefined}
              />
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        isOpen={Boolean(pendingAction)}
        title={pendingAction?.type === "revoke" ? "Revoke credential?" : "Finalize academic record?"}
        description={
          pendingAction?.type === "revoke"
            ? `This will revoke ${pendingAction.credential.credentialId} on-chain and update its registry status.`
            : "This will finalize the approved record and complete the university review workflow."
        }
        confirmLabel={pendingAction?.type === "revoke" ? "Revoke credential" : "Finalize record"}
        requiresReason={pendingAction?.type === "revoke"}
        danger={pendingAction?.type === "revoke"}
        onClose={() => setPendingAction(null)}
        onConfirm={(reason) => pendingAction?.type === "revoke"
          ? handleRevokeCredential(pendingAction.credential, reason)
          : handleFinalizeRecord(pendingAction.record)}
      />
    </div>
  );
}
