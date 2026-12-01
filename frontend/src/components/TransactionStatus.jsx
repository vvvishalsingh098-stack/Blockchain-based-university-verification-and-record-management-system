import { CheckCircle2, AlertTriangle, Loader2, XCircle, ExternalLink } from "lucide-react";
import { getEtherscanTxUrl } from "../utils/api";

/**
 * Displays MetaMask / blockchain transaction states gracefully:
 * status: "idle" | "signing" | "confirming" | "confirmed" | "rejected" | "error"
 */
export default function TransactionStatus({ status, message, txHash }) {
  if (!status || status === "idle") return null;

  const styles = {
    signing: {
      container: "bg-teal-50 border-teal-200 text-teal-900",
      icon: <Loader2 className="w-5 h-5 text-teal-400 animate-spin shrink-0" />,
      title: "Waiting for MetaMask Signature",
    },
    confirming: {
      container: "bg-blue-50 border-blue-200 text-blue-900",
      icon: <Loader2 className="w-5 h-5 text-blue-600 animate-spin shrink-0" />,
      title: "Transaction Pending Confirmation",
    },
    confirmed: {
      container: "bg-emerald-50 border-emerald-200 text-emerald-900",
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />,
      title: "Transaction Confirmed On-Chain",
    },
    rejected: {
      container: "bg-amber-50 border-amber-200 text-amber-900",
      icon: <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />,
      title: "Transaction Rejected in Wallet",
    },
    error: {
      container: "bg-rose-50 border-rose-200 text-rose-900",
      icon: <XCircle className="w-5 h-5 text-rose-600 shrink-0" />,
      title: "Transaction Failed",
    },
  };

  const current = styles[status] || styles.error;

  return (
    <div className={`border rounded-xl p-4 flex items-start gap-3 ${current.container}`}>
      {current.icon}
      <div className="flex-1 text-sm">
        <p className="font-semibold">{current.title}</p>
        {message && <p className="text-xs opacity-90 mt-1">{message}</p>}
        {txHash && (
          <a
            href={getEtherscanTxUrl(txHash)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-mono underline mt-2 hover:opacity-80"
          >
            Tx: {txHash.slice(0, 14)}...{txHash.slice(-10)}
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    </div>
  );
}
