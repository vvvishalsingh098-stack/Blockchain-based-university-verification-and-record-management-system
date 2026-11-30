import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Shield, CheckCircle, Lock, PlusCircle } from "lucide-react";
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

export default function AdminDashboard() {
  const { user } = useAuth();
  const { getSigner } = useWallet();

  const [records, setRecords] = useState([]);
  const [credentials, setCredentials] = useState([]);
  const [txStatus, setTxStatus] = useState({ status: "idle", message: "", txHash: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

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
      await fetchData();
    } catch (err) {
      setError(err.message);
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
      await fetchData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRevokeCredential = async (credential) => {
    const reason = window.prompt(
      `Enter revocation reason for ${credential.credentialId}:`
    );
    if (!reason || !reason.trim()) return;

    setError("");
    setTxStatus({ status: "idle", message: "", txHash: "" });
    let transactionHash = "";

    try {
      if (window.ethereum) {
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
      }

      await apiRequest(`/credentials/${encodeURIComponent(credential.credentialId)}/revoke`, {
        method: "POST",
        body: JSON.stringify({ reason: reason.trim(), transactionHash }),
      });

      await fetchData();
    } catch (err) {
      setTxStatus({ status: "error", message: err.message, txHash: "" });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="card-surface p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-teal-500/15 border border-teal-500/30">
            <Shield className="w-6 h-6 text-teal-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">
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

      <TransactionStatus {...txStatus} />

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-sm">
          {error}
        </div>
      )}

      <section className="card-surface p-6 space-y-4">
        <h2 className="text-lg font-bold text-white">Academic Record Approval Queue</h2>
        {loading ? (
          <p className="text-sm text-slate-400">Loading records...</p>
        ) : records.length === 0 ? (
          <p className="text-sm text-slate-400">No academic records found.</p>
        ) : (
          <div className="space-y-3">
            {records.map((rec) => (
              <div
                key={rec._id}
                className="flex flex-wrap items-center justify-between gap-4 bg-navy-900/70 p-4 rounded-lg border border-navy-700"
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
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold uppercase bg-navy-700 text-teal-400">
                    {rec.status}
                  </span>

                  {(user?.role === "department" || user?.role === "admin") &&
                    rec.status === "draft" && (
                    <button
                      onClick={() => handleApproveRecord(rec)}
                      className="btn-primary text-xs py-1.5 px-3"
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> Approve
                    </button>
                  )}

                  {user?.role === "admin" && rec.status === "approved" && (
                    <button
                      onClick={() => handleFinalizeRecord(rec)}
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
        <h2 className="text-lg font-bold text-white">Issued Credentials Registry</h2>
        {credentials.length === 0 ? (
          <div className="card-surface p-8 text-center text-sm text-slate-400">
            No credentials issued yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {credentials.map((cred) => (
              <CredentialCard
                key={cred._id}
                credential={cred}
                onRevoke={user?.role === "admin" ? handleRevokeCredential : undefined}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
