import { Link } from "react-router-dom";
import { ShieldCheck, FileCheck2, Lock, QrCode, ArrowRight, Layers } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Home() {
  const { user } = useAuth();

  const portalPath =
    user?.role === "student"
      ? "/student"
      : user?.role === "faculty"
      ? "/faculty"
      : user?.role === "admin" || user?.role === "department"
      ? "/admin"
      : "/login";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      <section className="relative overflow-hidden card-surface p-8 md:p-14 border-teal-500/30">
        <div className="max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/15 border border-teal-500/30 text-teal-400 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4" />
            Ethereum Smart Contracts + IPFS + SHA-256 Verification
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
            Blockchain-Based University{" "}
            <span className="text-teal-400">Academic Records</span> &amp; Credential
            Verification
          </h1>

          <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
            A tamper-evident institutional ledger where faculty submit grades, departments
            approve records, university administrators finalize and issue verifiable PDF
            credentials, and employers verify authenticity in seconds via QR code or
            cryptographic SHA-256 hash comparison.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/verify" className="btn-primary">
              <FileCheck2 className="w-4 h-4" />
              Verify a Credential
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to={portalPath} className="btn-secondary">
              {user ? `Go to ${user.role.toUpperCase()} Portal` : "Sign In / Register"}
            </Link>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card-surface p-6 space-y-3">
          <div className="w-10 h-10 rounded-lg bg-teal-500/15 border border-teal-500/30 flex items-center justify-center">
            <Lock className="w-5 h-5 text-teal-400" />
          </div>
          <h3 className="text-lg font-bold text-white">Zero PII On-Chain</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            Personal data and PDF files remain off-chain in MongoDB &amp; IPFS. Only
            cryptographic SHA-256 hashes, IPFS CIDs, and approval states live on Ethereum.
          </p>
        </div>

        <div className="card-surface p-6 space-y-3">
          <div className="w-10 h-10 rounded-lg bg-teal-500/15 border border-teal-500/30 flex items-center justify-center">
            <Layers className="w-5 h-5 text-teal-400" />
          </div>
          <h3 className="text-lg font-bold text-white">Role-Enforced Workflow</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            OpenZeppelin <code className="text-teal-400">AccessControl</code> enforces
            multi-stage approval: Faculty creates &rarr; Department approves &rarr;
            University Admin finalizes &amp; issues.
          </p>
        </div>

        <div className="card-surface p-6 space-y-3">
          <div className="w-10 h-10 rounded-lg bg-teal-500/15 border border-teal-500/30 flex items-center justify-center">
            <QrCode className="w-5 h-5 text-teal-400" />
          </div>
          <h3 className="text-lg font-bold text-white">Instant Tamper Detection</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            Third-party verifiers scan a QR code or upload the PDF certificate. Even a
            1-byte modification produces a different SHA-256 hash and fails verification.
          </p>
        </div>
      </section>

      <section className="card-surface p-6 sm:p-8 space-y-6">
        <h2 className="text-xl font-bold text-white">End-to-End Institutional Flow</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            { step: "01", title: "Faculty Entry", desc: "Enter course grades & compute CGPA." },
            { step: "02", title: "Dept Approval", desc: "Department reviews & approves record." },
            { step: "03", title: "Admin Finalize", desc: "University locks finalized transcript." },
            { step: "04", title: "Issue Credential", desc: "Hash PDF, pin IPFS, sign MetaMask tx." },
            { step: "05", title: "Public Verify", desc: "Scan QR or upload PDF to verify hash." },
          ].map((item) => (
            <div
              key={item.step}
              className="bg-navy-900/80 border border-navy-700 rounded-lg p-4 space-y-1.5"
            >
              <span className="text-xs font-mono font-bold text-teal-400">
                STEP {item.step}
              </span>
              <h4 className="font-semibold text-white text-sm">{item.title}</h4>
              <p className="text-xs text-slate-400">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
