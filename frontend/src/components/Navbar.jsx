import { Link, NavLink, useNavigate } from "react-router-dom";
import { GraduationCap, Wallet, LogOut, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useWallet } from "../context/WalletContext";
import { apiRequest } from "../utils/api";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { account, chainId, connecting, walletError, connectWallet, disconnectWallet } =
    useWallet();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [apiHealth, setApiHealth] = useState("checking");

  useEffect(() => {
    let active = true;
    apiRequest("/health")
      .then((health) => {
        if (active) setApiHealth(health.status === "ok" ? "online" : "offline");
      })
      .catch(() => {
        if (active) setApiHealth("offline");
      });
    return () => {
      active = false;
    };
  }, []);

  const shortAddress = account
    ? `${account.slice(0, 6)}...${account.slice(-4)}`
    : "";

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const navClass = ({ isActive }) =>
    `px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
      ? "bg-teal-50 text-teal-800"
      : "text-slate-500 hover:text-navy-950 hover:bg-slate-100"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="p-2 rounded-lg bg-teal-50 ring-1 ring-teal-100">
              <GraduationCap className="w-5 h-5 text-teal-700" />
            </div>
            <div>
              <span className="font-bold text-white tracking-tight text-lg">
                Uni<span className="text-teal-400">Chain</span>
              </span>
              <p className="text-[10px] text-slate-400 leading-none hidden sm:block">
                Academic Credential Ledger
              </p>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1.5">
            <NavLink to="/" className={navClass}>
              Home
            </NavLink>
            <NavLink to="/verify" className={navClass}>
              Verify
            </NavLink>
            <NavLink to="/audit" className={navClass}>
              Audit Log
            </NavLink>

            {user?.role === "student" && (
              <NavLink to="/student" className={navClass}>
                Student Portal
              </NavLink>
            )}
            {user?.role === "faculty" && (
              <NavLink to="/faculty" className={navClass}>
                Faculty Portal
              </NavLink>
            )}
            {(user?.role === "admin" || user?.role === "department") && (
              <NavLink to="/admin" className={navClass}>
                {user.role === "department" ? "Department Portal" : "Admin Portal"}
              </NavLink>
            )}
            {user?.role === "admin" && (
              <NavLink to="/issue" className={navClass}>
                Issue Credential
              </NavLink>
            )}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
              <span className={`h-2 w-2 rounded-full ${
                apiHealth === "online"
                  ? "bg-green-600"
                  : apiHealth === "offline"
                  ? "bg-red-600"
                  : "animate-pulse bg-amber-600"
              }`} />
              {apiHealth === "online" ? "System online" : apiHealth === "offline" ? "API unavailable" : "Checking API"}
            </span>
            {account ? (
              <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-1.5">
                <span className="w-2 h-2 rounded-full bg-green-600" />
                <span className="text-xs font-mono text-white">{shortAddress}</span>
                {chainId && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                    #{chainId}
                  </span>
                )}
                <button
                  onClick={disconnectWallet}
                  className="text-xs text-slate-400 hover:text-navy-950 ml-1"
                  title="Disconnect wallet display"
                >
                  ×
                </button>
              </div>
            ) : (
              <button
                onClick={connectWallet}
                disabled={connecting}
                className="btn-secondary text-xs py-2"
              >
                <Wallet className="w-4 h-4 text-teal-400" />
                {connecting ? "Connecting..." : "Connect Wallet"}
              </button>
            )}

            {user ? (
              <div className="flex items-center gap-2">
                <div className="text-right">
                  <p className="text-xs font-semibold text-white leading-tight">{user.name}</p>
                  <p className="text-[10px] uppercase tracking-wider text-teal-400">
                    {user.role}
                  </p>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-2 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-navy-950 border border-slate-200"
                  title="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link to="/login" className="btn-primary text-xs py-2">
                Sign In
              </Link>
            )}
          </div>

          <button
            className="md:hidden p-2 rounded-lg bg-slate-100 text-navy-950"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Toggle Menu"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {walletError && (
          <div className="mb-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800" role="alert">
            {walletError}
          </div>
        )}

        {menuOpen && (
          <div className="md:hidden pb-4 space-y-2 border-t border-slate-200 pt-3">
            <div className="flex flex-col gap-1">
              <NavLink to="/" className={navClass} onClick={() => setMenuOpen(false)}>
                Home
              </NavLink>
              <NavLink to="/verify" className={navClass} onClick={() => setMenuOpen(false)}>
                Verify
              </NavLink>
              <NavLink to="/audit" className={navClass} onClick={() => setMenuOpen(false)}>
                Audit Log
              </NavLink>
              {user?.role === "student" && (
                <NavLink to="/student" className={navClass} onClick={() => setMenuOpen(false)}>
                  Student Portal
                </NavLink>
              )}
              {user?.role === "faculty" && (
                <NavLink to="/faculty" className={navClass} onClick={() => setMenuOpen(false)}>
                  Faculty Portal
                </NavLink>
              )}
              {(user?.role === "admin" || user?.role === "department") && (
                <NavLink to="/admin" className={navClass} onClick={() => setMenuOpen(false)}>
                  {user.role === "department" ? "Department Portal" : "Admin Portal"}
                </NavLink>
              )}
              {user?.role === "admin" && (
                <NavLink
                  to="/issue"
                  className={navClass}
                  onClick={() => setMenuOpen(false)}
                >
                  Issue Credential
                </NavLink>
              )}
            </div>
            <div className="pt-2 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-slate-50 px-3 py-2 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                <span className={`h-2 w-2 rounded-full ${
                  apiHealth === "online" ? "bg-green-600" : apiHealth === "offline" ? "bg-red-600" : "animate-pulse bg-amber-600"
                }`} />
                {apiHealth === "online" ? "System online" : apiHealth === "offline" ? "API unavailable" : "Checking API"}
              </span>
              {!account ? (
                <button onClick={connectWallet} disabled={connecting} className="btn-secondary text-xs">
                  <Wallet className="w-4 h-4 text-teal-400" />
                  {connecting ? "Connecting..." : "Connect Wallet"}
                </button>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-navy-950">
                  <span className="h-2 w-2 rounded-full bg-green-600" />
                  {shortAddress}
                </span>
              )}
              {user ? (
                <button onClick={handleLogout} className="btn-secondary text-xs">
                  Sign Out ({user.role})
                </button>
              ) : (
                <Link
                  to="/login"
                  className="btn-primary text-xs"
                  onClick={() => setMenuOpen(false)}
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
