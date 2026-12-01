import { Link } from "react-router-dom";
import {
  ShieldCheck,
  FileCheck2,
  Lock,
  QrCode,
  ArrowRight,
  Layers,
  BadgeCheck,
  Fingerprint,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const campusBackground = Object.values(
  import.meta.glob("../assets/university-bg.jpg", {
    eager: true,
    import: "default",
    query: "?url",
  })
)[0];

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
    <div className="space-y-14 pb-12">
      <section className="dark-surface relative isolate overflow-hidden bg-gradient-to-br from-navy-950 via-[#12385A] to-[#0F766E]">
        {campusBackground && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url("${campusBackground}")` }}
          />
        )}
        <div aria-hidden="true" className="absolute inset-0 bg-navy-950/70" />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-300/30 bg-white/10 px-3 py-1.5 text-xs font-semibold text-teal-200">
            <ShieldCheck className="w-4 h-4" />
            Trusted academic credentials, verified on-chain
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
            Academic records built for{" "}
            <span className="text-teal-300">lasting trust.</span>
          </h1>

          <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-2xl">
            Issue and verify university credentials with a transparent approval trail,
            secure document fingerprints, and simple public verification.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/verify" className="btn-primary">
              <FileCheck2 className="w-4 h-4" />
              Verify a credential
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to={portalPath} className="btn-secondary">
              {user ? `Go to ${user.role.toUpperCase()} portal` : "Access your portal"}
            </Link>
          </div>
          </div>

          <div className="mt-10 grid max-w-3xl grid-cols-1 gap-3 border-t border-white/15 pt-6 sm:grid-cols-3 lg:mt-12">
            {[
              { icon: BadgeCheck, title: "Institution-ready", detail: "Role-based approvals" },
              { icon: Fingerprint, title: "Tamper-evident", detail: "SHA-256 document checks" },
              { icon: QrCode, title: "Easy to verify", detail: "Shareable credentials" },
            ].map(({ icon: Icon, title, detail }) => (
              <div key={title} className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-teal-300">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="text-xs text-slate-400">{detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-14 px-4 sm:px-6 lg:px-8">
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card-surface p-6 space-y-3">
          <div className="w-10 h-10 rounded-lg bg-teal-50 ring-1 ring-teal-100 flex items-center justify-center">
            <Lock className="w-5 h-5 text-teal-400" />
          </div>
          <h3 className="text-lg font-bold text-white">Privacy by design</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            Personal data and PDF files remain off-chain. Only cryptographic references
            and approval states are recorded on the ledger.
          </p>
        </div>

        <div className="card-surface p-6 space-y-3">
          <div className="w-10 h-10 rounded-lg bg-teal-50 ring-1 ring-teal-100 flex items-center justify-center">
            <Layers className="w-5 h-5 text-teal-400" />
          </div>
          <h3 className="text-lg font-bold text-white">Clear approval workflow</h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            OpenZeppelin <code className="text-teal-400">AccessControl</code> enforces
            multi-stage approval: Faculty creates &rarr; Department approves &rarr;
            University Admin finalizes &amp; issues.
          </p>
        </div>

        <div className="card-surface p-6 space-y-3">
          <div className="w-10 h-10 rounded-lg bg-teal-50 ring-1 ring-teal-100 flex items-center justify-center">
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
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">One trusted record lifecycle</p>
          <h2 className="mt-1 text-xl font-bold text-white">From submission to verification</h2>
        </div>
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
              className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5"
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
    </div>
  );
}
