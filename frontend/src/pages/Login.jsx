import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Wallet } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useWallet } from "../context/WalletContext";
import { useToast } from "../components/Toast";

export default function Login() {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    studentId: "",
    department: "Computer Science",
    walletAddress: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { login, register } = useAuth();
  const { account, connectWallet } = useWallet();
  const showToast = useToast();
  const navigate = useNavigate();

  const redirectByRole = (role) => {
    if (role === "student") navigate("/student");
    else if (role === "faculty") navigate("/faculty");
    else if (role === "admin" || role === "department") navigate("/admin");
    else navigate("/verify");
  };

  const handleUseConnectedWallet = async () => {
    try {
      if (account) {
        setForm((prev) => ({ ...prev, walletAddress: account }));
        return;
      }
      const connected = await connectWallet();
      if (connected?.address) {
        setForm((prev) => ({ ...prev, walletAddress: connected.address }));
      }
    } catch (err) {
      setError(err.message || "Unable to connect a wallet.");
      showToast(err.message || "Unable to connect a wallet.", "error");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (mode === "login") {
        const user = await login(form.email, form.password);
        showToast("Welcome back. You’re signed in.");
        redirectByRole(user.role);
      } else {
        const user = await register({
          ...form,
          role: "student",
          walletAddress: form.walletAddress || account || "",
        });
        showToast("Your account is ready.");
        redirectByRole(user.role);
      }
    } catch (err) {
      const message = err.message || "Authentication failed";
      setError(message);
      showToast(message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16">
      <div className="card-surface p-7 sm:p-9 space-y-6 shadow-md">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-teal-50 ring-1 ring-teal-100 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6 text-teal-400" />
          </div>
          <h1 className="text-2xl font-bold text-white">
            {mode === "login" ? "Sign In to UniChain" : "Create University Account"}
          </h1>
          <p className="text-xs text-slate-400">
            Role-based access for Students, Faculty, Departments &amp; Admins
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={`py-2.5 rounded-lg text-sm font-semibold transition-colors ${
              mode === "login"
                ? "bg-white text-navy-950 shadow-sm"
                : "text-slate-500 hover:text-navy-950"
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
            }}
            className={`py-2 rounded-md text-sm font-semibold transition-colors ${
              mode === "register"
                ? "bg-white text-navy-950 shadow-sm"
                : "text-slate-500 hover:text-navy-950"
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  className="input-field"
                  placeholder="Dr. Alice Johnson"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Department
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Student ID (Optional)
                </label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="STU-2026-001"
                  value={form.studentId}
                  onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                />
              </div>

              <p className="text-xs text-slate-400">
                Faculty, department, and administrator accounts are provisioned by an
                administrator.
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Ethereum Wallet Address (Optional)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    className="input-field font-mono text-xs"
                    placeholder="0x..."
                    value={form.walletAddress}
                    onChange={(e) => setForm({ ...form, walletAddress: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={handleUseConnectedWallet}
                    className="btn-secondary text-xs shrink-0 px-3"
                    title="Fill from MetaMask"
                  >
                    <Wallet className="w-4 h-4 text-teal-400" />
                  </button>
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              className="input-field"
              placeholder="name@university.edu"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              className="input-field"
              placeholder="••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full">
            {submitting
              ? "Processing..."
              : mode === "login"
              ? "Sign In"
              : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
