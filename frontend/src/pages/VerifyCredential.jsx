import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import {
  Search,
  UploadCloud,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ExternalLink,
  ShieldAlert,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { ethers } from "ethers";
import { apiRequest, getEtherscanTxUrl } from "../utils/api";
import { computeFileSha256 } from "../utils/hash";
import { getCredentialRegistryContract } from "../utils/contract";
import { useWallet } from "../context/WalletContext";
import { useToast } from "../components/Toast";

async function getBackendVerification(credentialId) {
  try {
    return await apiRequest(
      `/credentials/verify/${encodeURIComponent(credentialId)}`
    );
  } catch (error) {
    if (error.status === 404 && error.data?.status === "NOT_FOUND") {
      return error.data;
    }
    throw error;
  }
}

export default function VerifyCredential() {
  const [searchParams] = useSearchParams();
  const { id: routeId } = useParams();
  const initialId = routeId || searchParams.get("id") || "";
  const { provider } = useWallet();
  const showToast = useToast();

  const [credentialId, setCredentialId] = useState(initialId);
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [metadataWarning, setMetadataWarning] = useState("");

  const verifyById = async (idToCheck) => {
    if (!idToCheck.trim()) return;
    setLoading(true);
    setError("");
    setMetadataWarning("");
    setResult(null);
    try {
      const credentialIdToCheck = idToCheck.trim();
      try {
        const readProvider =
          provider ||
          new ethers.JsonRpcProvider(
            import.meta.env.VITE_RPC_URL || "http://127.0.0.1:8545"
          );
        const contract = getCredentialRegistryContract(readProvider);
        const record = await contract.verifyCredential(credentialIdToCheck);
        const expiryTimestamp = Number(record.expiryDate);
        const issueDate = new Date(Number(record.issueDate) * 1000);
        const expiryDate = expiryTimestamp ? new Date(expiryTimestamp * 1000) : null;
        const valid = record.isValid && !record.isExpired;
        let transactionHash = "";
        try {
          const issueEvents = await contract.queryFilter(
            contract.filters.CredentialIssued(credentialIdToCheck),
            0,
            "latest"
          );
          transactionHash = issueEvents[issueEvents.length - 1]?.transactionHash || "";
        } catch (eventError) {
          setMetadataWarning(
            `On-chain verification succeeded, but the issuance transaction could not be loaded: ${eventError.message}`
          );
        }
        const directResult = {
          valid,
          status: valid ? "VALID" : record.isExpired ? "EXPIRED" : "REVOKED",
          credential: {
            credentialId: credentialIdToCheck,
            studentId: record.studentId,
            credentialType: record.credentialType,
            documentHash: record.documentHash,
            issuerWallet: record.issuer,
            fileUrl: /^https?:\/\//i.test(record.ipfsCID) ? record.ipfsCID : "",
            ipfsCID: /^https?:\/\//i.test(record.ipfsCID) ? "" : record.ipfsCID,
            issueDate,
            expiryDate,
            isValid: record.isValid,
            transactionHash,
          },
          onChain: { available: true, found: true },
        };
        setResult(directResult);

        try {
          const metadata = await apiRequest(
            `/credentials/verify/${encodeURIComponent(credentialIdToCheck)}`
          );
          if (metadata.credential) {
            setResult({
              ...directResult,
              credential: { ...directResult.credential, ...metadata.credential },
            });
          }
        } catch (metadataError) {
          if (metadataError.status !== 404) {
            setMetadataWarning(
              `On-chain verification succeeded, but backend metadata is unavailable: ${metadataError.message}`
            );
          }
        }
      } catch {
        const data = await getBackendVerification(credentialIdToCheck);
        setResult(data);
      }
    } catch (err) {
      setError(err.message);
      showToast(err.message || "Credential verification failed.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialId) {
      verifyById(initialId);
    }
  }, [initialId]);

  const handleIdSubmit = (e) => {
    e.preventDefault();
    verifyById(credentialId);
  };

  const handleFileVerify = async (e) => {
    e.preventDefault();
    if (!file) {
      const message = "Select a document to verify.";
      setError(message);
      showToast(message, "error");
      return;
    }
    if (file.size === 0) {
      const message = "The selected file is empty.";
      setError(message);
      showToast(message, "error");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      const message = "Files must be 10 MB or smaller.";
      setError(message);
      showToast(message, "error");
      return;
    }
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const documentHash = await computeFileSha256(file);
      const data = await apiRequest("/credentials/verify-hash", {
        method: "POST",
        body: JSON.stringify({
          documentHash,
          credentialId: credentialId.trim() || undefined,
        }),
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
      showToast(err.message || "File verification failed.", "error");
    } finally {
      setLoading(false);
    }
  };

  const renderStatusBanner = () => {
    if (!result) return null;

    if (result.status === "VALID") {
      return (
        <div className="status-banner status-valid">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-green-700 shadow-sm ring-1 ring-green-100">
            <CheckCircle2 className="w-8 h-8" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-green-700">Verification result</p>
            <h3 className="mt-1 text-2xl font-extrabold tracking-tight">Valid credential</h3>
            <p className="mt-1 text-sm text-green-800">The credential is authentic and its registry status is confirmed.</p>
          </div>
        </div>
      );
    }

    if (result.status === "TAMPERED") {
      return (
        <div className="status-banner status-error">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-red-600 shadow-sm ring-1 ring-red-100">
            <ShieldAlert className="w-8 h-8" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-red-700">Verification result</p>
            <h3 className="mt-1 text-2xl font-extrabold tracking-tight">Document tampering detected</h3>
            <p className="mt-1 text-sm text-red-800">The uploaded file fingerprint does not match the anchored record.</p>
          </div>
        </div>
      );
    }

    if (result.status === "REVOKED") {
      return (
        <div className="status-banner status-revoked">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-red-600 shadow-sm ring-1 ring-red-100">
            <XCircle className="w-8 h-8" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-red-700">Verification result</p>
            <h3 className="mt-1 text-2xl font-extrabold tracking-tight">Credential revoked</h3>
            <p className="mt-1 text-sm text-red-800">
              Reason: {result.credential?.revokedReason || "Revoked by issuing authority"}
            </p>
          </div>
        </div>
      );
    }

    if (result.status === "NOT_FOUND") {
      return (
        <div className="status-banner status-not-found">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-slate-600 shadow-sm ring-1 ring-slate-200">
            <Search className="w-8 h-8" />
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-600">Verification result</p>
            <h3 className="mt-1 text-2xl font-extrabold tracking-tight">Credential not found</h3>
            <p className="mt-1 text-sm text-slate-600">{result.message || "No credential matches this ID."}</p>
          </div>
        </div>
      );
    }

    return (
      <div className="status-banner status-pending">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-amber-600 shadow-sm ring-1 ring-amber-100">
          <AlertTriangle className="w-8 h-8" />
        </span>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-700">Verification result</p>
          <h3 className="mt-1 text-2xl font-extrabold tracking-tight">{result.status || "Pending"}</h3>
          <p className="mt-1 text-sm text-amber-800/80">
            {result.message || "Credential could not be validated."}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="text-center space-y-2">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
          <ShieldCheck className="h-6 w-6" />
        </span>
        <h1 className="page-heading">Public credential verification</h1>
        <p className="text-sm text-slate-400">
          Verify authenticity by Credential ID or upload the original or QR-stamped document.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <form onSubmit={handleIdSubmit} className="card-surface p-6 sm:p-7 space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Search className="w-4 h-4 text-teal-400" /> Verify by Credential ID
          </h2>
          <input
            type="text"
            required
            className="input-field font-mono"
            placeholder="e.g. CRED-2026-1001"
            value={credentialId}
            onChange={(e) => setCredentialId(e.target.value)}
          />
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? "Checking..." : "Verify credential ID"}
          </button>
        </form>

        <form onSubmit={handleFileVerify} className="card-surface p-6 sm:p-7 space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <UploadCloud className="w-4 h-4 text-teal-400" /> Verify by uploading document
          </h2>
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,application/pdf,image/png,image/jpeg,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-navy-700 file:text-teal-400 hover:file:bg-navy-600"
          />
          <button type="submit" disabled={loading} className="btn-secondary w-full">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? "Hashing & verifying..." : "Verify document hash"}
          </button>
        </form>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}
      {metadataWarning && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          {metadataWarning}
        </div>
      )}

      {result && (
        <div className="card-surface p-6 space-y-5">
          {renderStatusBanner()}

          {result.computedHash && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
              <div>
                <span className="text-slate-400">Uploaded File SHA-256: </span>
                <span className="font-mono text-navy-950 break-all">
                  {result.computedHash}
                </span>
              </div>
              {result.expectedHash && (
                <div>
                  <span className="text-slate-400">Stored Blockchain Hash: </span>
                  <span className="font-mono text-teal-700 break-all">
                    {result.expectedHash}
                  </span>
                </div>
              )}
            </div>
          )}

          {result.credential && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-slate-50 p-5 rounded-xl border border-slate-200">
              <div>
                <dt className="text-xs text-slate-500">Credential ID</dt>
                <dd className="mt-1 font-mono font-semibold text-teal-700">{result.credential.credentialId}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Student ID</dt>
                <dd className="mt-1 font-semibold text-navy-950">{result.credential.studentId}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Credential Type</dt>
                <dd className="mt-1 text-navy-950">{result.credential.credentialType}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Issue Date</dt>
                <dd className="mt-1 text-navy-950">
                  {new Date(result.credential.issueDate).toLocaleString()}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">Issuer Wallet</dt>
                <dd className="mt-1 break-all font-mono text-xs text-slate-700">
                  {result.credential.issuerWallet || "Unavailable"}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">Original document</dt>
                <dd className="mt-1 break-all font-mono text-xs text-teal-700">
                  {result.credential.fileUrl ? (
                    <a href={result.credential.fileUrl} target="_blank" rel="noreferrer" className="hover:underline">
                      Open stored document
                    </a>
                  ) : result.credential.ipfsCID ? (
                    <a
                      href={`https://gateway.pinata.cloud/ipfs/${result.credential.ipfsCID}`}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:underline"
                    >
                      {result.credential.ipfsCID}
                    </a>
                  ) : "Unavailable"}
                </dd>
              </div>
              {result.credential.transactionHash && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">Blockchain Transaction</dt>
                  <dd className="mt-1">
                    <a
                      href={getEtherscanTxUrl(result.credential.transactionHash)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 break-all font-mono text-xs text-teal-700 hover:underline"
                    >
                      {result.credential.transactionHash}
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          )}
        </div>
      )}
      {!loading && !result && !error && (
        <div className="card-surface p-6">
          <div className="empty-state border-0 bg-transparent py-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-50 text-teal-700">
              <Search className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-navy-950">Ready to verify</p>
            <p className="text-sm text-slate-500">
              Enter a credential ID or choose a PDF to check its authenticity.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
