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
} from "lucide-react";
import { apiRequest, getEtherscanTxUrl } from "../utils/api";
import { fileToBase64 } from "../utils/crypto";
import { getCredentialRegistryContract } from "../utils/contract";
import { useWallet } from "../context/WalletContext";

export default function VerifyCredential() {
  const [searchParams] = useSearchParams();
  const { id: routeId } = useParams();
  const initialId = routeId || searchParams.get("id") || "";
  const { provider } = useWallet();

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
      if (!provider) {
        const data = await apiRequest(
          `/credentials/verify/${encodeURIComponent(credentialIdToCheck)}`
        );
        setResult(data);
        return;
      }

      try {
        const contract = getCredentialRegistryContract(provider);
        const record = await contract.verifyCredential(credentialIdToCheck);
        const expiryTimestamp = Number(record.expiryDate);
        const issueDate = new Date(Number(record.issueDate) * 1000);
        const expiryDate = expiryTimestamp ? new Date(expiryTimestamp * 1000) : null;
        const valid = record.isValid && !record.isExpired;
        const directResult = {
          valid,
          status: valid ? "VALID" : record.isExpired ? "EXPIRED" : "REVOKED",
          credential: {
            credentialId: credentialIdToCheck,
            studentId: record.studentId,
            credentialType: record.credentialType,
            ipfsCID: record.ipfsCID,
            documentHash: record.documentHash,
            issuerWallet: record.issuer,
            issueDate,
            expiryDate,
            isValid: record.isValid,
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
        const data = await apiRequest(
          `/credentials/verify/${encodeURIComponent(credentialIdToCheck)}`
        );
        setResult(data);
      }
    } catch (err) {
      setError(err.message);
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
      setError("Select a PDF file to verify.");
      return;
    }
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const fileBase64 = await fileToBase64(file);
      const data = await apiRequest("/credentials/verify-file", {
        method: "POST",
        body: JSON.stringify({
          fileBase64,
          credentialId: credentialId.trim() || undefined,
        }),
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const renderStatusBanner = () => {
    if (!result) return null;

    if (result.status === "VALID") {
      return (
        <div className="p-5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center gap-4">
          <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0" />
          <div>
            <h3 className="text-lg font-bold text-emerald-300">
              VALID CREDENTIAL VERIFIED
            </h3>
            <p className="text-xs text-emerald-200/80">
              Cryptographic signature and registry status confirmed authentic.
            </p>
          </div>
        </div>
      );
    }

    if (result.status === "TAMPERED") {
      return (
        <div className="p-5 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center gap-4">
          <ShieldAlert className="w-8 h-8 text-rose-400 shrink-0" />
          <div>
            <h3 className="text-lg font-bold text-rose-300">
              TAMPERED DOCUMENT DETECTED
            </h3>
            <p className="text-xs text-rose-200/80">
              The uploaded file&apos;s SHA-256 hash does NOT match the anchored blockchain
              record.
            </p>
          </div>
        </div>
      );
    }

    if (result.status === "REVOKED") {
      return (
        <div className="p-5 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center gap-4">
          <XCircle className="w-8 h-8 text-rose-400 shrink-0" />
          <div>
            <h3 className="text-lg font-bold text-rose-300">CREDENTIAL REVOKED</h3>
            <p className="text-xs text-rose-200/80">
              Reason: {result.credential?.revokedReason || "Revoked by issuing authority"}
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="p-5 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center gap-4">
        <AlertTriangle className="w-8 h-8 text-amber-400 shrink-0" />
        <div>
          <h3 className="text-lg font-bold text-amber-300">{result.status}</h3>
          <p className="text-xs text-amber-200/80">
            {result.message || "Credential could not be validated."}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-white">Public Credential Verification</h1>
        <p className="text-sm text-slate-400">
          Verify authenticity by Credential ID or upload a PDF to detect tampering via
          server-side SHA-256 comparison
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <form onSubmit={handleIdSubmit} className="card-surface p-6 space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Search className="w-4 h-4 text-teal-400" /> Verify by Credential ID
          </h2>
          <input
            type="text"
            className="input-field font-mono"
            placeholder="e.g. CRED-2026-1001"
            value={credentialId}
            onChange={(e) => setCredentialId(e.target.value)}
          />
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Checking..." : "Verify ID"}
          </button>
        </form>

        <form onSubmit={handleFileVerify} className="card-surface p-6 space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <UploadCloud className="w-4 h-4 text-teal-400" /> Verify Uploaded PDF File
          </h2>
          <input
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-navy-700 file:text-teal-400 hover:file:bg-navy-600"
          />
          <button type="submit" disabled={loading} className="btn-secondary w-full">
            {loading ? "Hashing & Verifying..." : "Compute SHA-256 & Verify PDF"}
          </button>
        </form>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-sm">
          {error}
        </div>
      )}
      {metadataWarning && (
        <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-sm">
          {metadataWarning}
        </div>
      )}

      {result && (
        <div className="card-surface p-6 space-y-5">
          {renderStatusBanner()}

          {result.computedHash && (
            <div className="bg-navy-900/80 border border-navy-700 rounded-lg p-4 space-y-2 text-xs">
              <div>
                <span className="text-slate-400">Uploaded File SHA-256: </span>
                <span className="font-mono text-white break-all">
                  {result.computedHash}
                </span>
              </div>
              {result.expectedHash && (
                <div>
                  <span className="text-slate-400">Stored Blockchain Hash: </span>
                  <span className="font-mono text-teal-400 break-all">
                    {result.expectedHash}
                  </span>
                </div>
              )}
            </div>
          )}

          {result.credential && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-navy-900/60 p-5 rounded-xl border border-navy-700">
              <div>
                <p className="text-xs text-slate-400">Credential ID</p>
                <p className="font-mono text-teal-400">{result.credential.credentialId}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Student ID</p>
                <p className="text-white font-semibold">{result.credential.studentId}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Credential Type</p>
                <p className="text-white">{result.credential.credentialType}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Issue Date</p>
                <p className="text-white">
                  {new Date(result.credential.issueDate).toLocaleString()}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-slate-400">Issuer Wallet</p>
                <p className="font-mono text-xs text-slate-200 break-all">
                  {result.credential.issuerWallet}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-slate-400">IPFS CID</p>
                <p className="font-mono text-xs text-teal-400 break-all">
                  {result.credential.ipfsCID}
                </p>
              </div>
              {result.credential.transactionHash && (
                <div className="sm:col-span-2">
                  <p className="text-xs text-slate-400">Blockchain Transaction</p>
                  <a
                    href={getEtherscanTxUrl(result.credential.transactionHash)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 font-mono text-xs text-teal-400 hover:underline break-all"
                  >
                    {result.credential.transactionHash}
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
