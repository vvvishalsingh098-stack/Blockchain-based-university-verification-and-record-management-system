import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { WalletProvider } from "./context/WalletContext";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import { ToastProvider } from "./components/Toast";

import Home from "./pages/Home";
import Login from "./pages/Login";
import StudentDashboard from "./pages/StudentDashboard";
import FacultyDashboard from "./pages/FacultyDashboard";
import AdminDashboard from "./pages/AdminDashboard";
import IssueCredential from "./pages/IssueCredential";
import VerifyCredential from "./pages/VerifyCredential";
import AuditLog from "./pages/AuditLog";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <WalletProvider>
          <ToastProvider>
            <div className="min-h-screen flex flex-col bg-navy-900 text-navy-950">
              <Navbar />
              <main className="flex-1">
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/verify" element={<VerifyCredential />} />
                  <Route path="/verify/:id" element={<VerifyCredential />} />
                  <Route path="/audit" element={<AuditLog />} />
                  <Route path="/audit-log" element={<AuditLog />} />

                  <Route
                    path="/student"
                    element={
                      <ProtectedRoute allowedRoles={["student"]}>
                        <StudentDashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/faculty"
                    element={
                      <ProtectedRoute allowedRoles={["faculty"]}>
                        <FacultyDashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute allowedRoles={["admin", "department"]}>
                        <AdminDashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/issue"
                    element={
                      <ProtectedRoute allowedRoles={["admin"]}>
                        <IssueCredential />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/issue-credential"
                    element={
                      <ProtectedRoute allowedRoles={["admin"]}>
                        <IssueCredential />
                      </ProtectedRoute>
                    }
                  />
                </Routes>
              </main>
            </div>
          </ToastProvider>
        </WalletProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
