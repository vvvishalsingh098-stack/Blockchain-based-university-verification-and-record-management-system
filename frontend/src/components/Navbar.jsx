import { Link, NavLink, useNavigate } from "react-router-dom";
import { ShieldCheck, Wallet, LogOut, Menu, X } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useWallet } from "../context/WalletContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { account, chainId, connecting, walletError, connectWallet, disconnectWallet } =
    useWallet();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const shortAddress = account
    ? `${account.slice(0, 6)}...${account.slice(-4)}`
    : "";

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const navClass = ({ isActive }) =>
    `px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? "bg-teal-500/20 text-teal-400 border border-teal-500/40"
        : "text-slate-300 hover:text-white hover:bg-navy-800"
    }`;

  return (
    <header className="sticky top-0 z-40 bg-navy-950/90 backdrop-blur border-b border-navy-700/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="p-2 rounded-lg bg-teal-500/15 border border-teal-500/30">
              <ShieldCheck className="w-5 h-5 text-teal-400" />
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
            {account ? (
              <div className="flex items-center gap-2 bg-navy-800 border border-teal-500/40 rounded-lg px-3 py-1.5">
                <span className="w-2 h-2 rounded-full bg-teal-400" />
                <span className="text-xs font-mono text-white">{shortAddress}</span>
                {chainId && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-navy-700 text-teal-400">
                    #{chainId}
                  </span>
                )}
                <button
                  onClick={disconnectWallet}
                  className="text-xs text-slate-400 hover:text-white ml-1"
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
                  className="p-2 rounded-lg bg-navy-800 hover:bg-navy-700 text-slate-300 hover:text-white border border-navy-600"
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
            className="md:hidden p-2 rounded-lg bg-navy-800 text-slate-200"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Toggle Menu"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {walletError && (
          <div className="mb-2 text-xs text-amber-300 bg-amber-950/50 border border-amber-500/40 rounded px-3 py-1.5">
            {walletError}
          </div>
        )}

        {menuOpen && (
          <div className="md:hidden pb-4 space-y-2 border-t border-navy-800 pt-3">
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
              {!account ? (
                <button onClick={connectWallet} className="btn-secondary text-xs">
                  <Wallet className="w-4 h-4 text-teal-400" />
                  Connect Wallet
                </button>
              ) : (
                <span className="text-xs font-mono text-teal-400 px-2 py-1 bg-navy-800 rounded">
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
