import { useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { CheckCircle2, XCircle, Clock, Copy, ExternalLink, QrCode } from "lucide-react";
import { getEtherscanTxUrl } from "../utils/api";
import { useToast } from "./Toast";

export default function CredentialCard({ credential, onRevoke }) {
  const showToast = useToast();
  const [showQr, setShowQr] = useState(false);
  const [copied, setCopied] = useState(false);

  const isExpired =
    credential.expiryDate && new Date() > new Date(credential.expiryDate);
  const status = !credential.isValid
    ? "REVOKED"
    : isExpired
    ? "EXPIRED"
    : "VALID";

  const verifyUrl = `${window.location.origin}/verify/${encodeURIComponent(
    credential.credentialId
  )}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(credential.credentialId);
      setCopied(true);
      showToast("Credential ID copied.");
      setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      showToast(error.message || "Unable to copy the credential ID.", "error");
    }
  };

  return (
    <div className="card-surface p-5 flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-xs font-mono text-teal-700">
              {credential.credentialId}
            </span>
            <h3 className="text-lg font-bold text-white mt-0.5">
              {credential.credentialType}
            </h3>
            <p className="text-xs text-slate-400">
              Student ID:               <span className="text-slate-700">{credential.studentId}</span>
            </p>
          </div>

          {status === "VALID" && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" /> Valid
            </span>
          )}
          {status === "REVOKED" && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
              <XCircle className="w-3.5 h-3.5" /> Revoked
            </span>
          )}
          {status === "EXPIRED" && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
              <Clock className="w-3.5 h-3.5" /> Expired
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 text-xs bg-slate-50 rounded-lg p-3.5 border border-slate-200">
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Issued:</span>
            <span className="text-slate-700">
              {new Date(credential.issueDate).toLocaleDateString()}
            </span>
          </div>
          {credential.expiryDate && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-400">Expires:</span>
              <span className="text-slate-700">
                {new Date(credential.expiryDate).toLocaleDateString()}
              </span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">IPFS CID:</span>
            <span className="font-mono text-teal-700 truncate max-w-[180px]">
              {credential.ipfsCID}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Doc Hash:</span>
            <span className="font-mono text-slate-700 truncate max-w-[180px]">
              {credential.documentHash}
            </span>
          </div>
          {credential.revokedReason && (
            <div className="text-red-700 mt-1 pt-1 border-t border-slate-200">
              Reason: {credential.revokedReason}
            </div>
          )}
        </div>

        {showQr && (
          <div className="flex flex-col items-center gap-2 bg-white rounded-xl p-3 ring-1 ring-slate-200">
            <QRCodeSVG value={verifyUrl} size={140} />
            <span className="text-[11px] font-mono text-navy-900 break-all text-center">
              {credential.credentialId}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200">
        <button onClick={() => setShowQr((s) => !s)} className="btn-secondary text-xs py-1.5 px-3">
          <QrCode className="w-3.5 h-3.5 text-teal-400" />
          {showQr ? "Hide QR" : "QR Share"}
        </button>

        <button onClick={handleCopy} className="btn-secondary text-xs py-1.5 px-3">
          <Copy className="w-3.5 h-3.5" />
          {copied ? "Copied" : "Copy ID"}
        </button>

        <Link
          to={`/verify/${encodeURIComponent(credential.credentialId)}`}
          className="btn-primary text-xs py-1.5 px-3"
        >
          Verify
        </Link>

        {credential.transactionHash && (
          <a
            href={getEtherscanTxUrl(credential.transactionHash)}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 ml-auto"
          >
            Tx <ExternalLink className="w-3 h-3" />
          </a>
        )}

        {onRevoke && credential.isValid && (
          <button
            onClick={() => onRevoke(credential)}
            className="text-xs px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
          >
            Revoke
          </button>
        )}
      </div>
    </div>
  );
}
