import { Loader2 } from "lucide-react";

export default function LoadingSpinner({ label = "Loading...", className = "" }) {
  return (
    <div
      className={`flex items-center justify-center gap-3 py-10 text-sm text-slate-500 ${className}`}
      role="status"
    >
      <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
      <span>{label}</span>
    </div>
  );
}
