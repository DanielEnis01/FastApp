import React, { useState, useEffect } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "../firebase";
import { Sidebar } from "./components/Sidebar";
import { Apply } from "./components/Apply";
import { Interviews } from "./components/Interviews";
import { ResumeAnalyzer } from "./components/ResumeAnalyzer";
import { JobPostings } from "./components/JobPostings";
import { Settings } from "./components/Settings";
import { Login } from "./components/Login";
import { NotificationDaemon } from "./components/NotificationDaemon";

export type Tab = "apply" | "interviews" | "resume" | "jobs" | "settings";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("apply");
  const [suggestedRoles, setSuggestedRoles] = useState<string[]>([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setActiveTab("apply");
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div style={{ position: "fixed", inset: 0, display: "flex", background: "#ffffff", overflow: "hidden" }}>
        {/* Skeleton Sidebar */}
        <div style={{ width: 250, borderRight: "1px solid #f0f0f0", background: "#f9fafb", padding: "24px 16px", display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ width: 120, height: 24, background: "#e5e7eb", borderRadius: 4, marginBottom: 20, animation: "pulse 1.5s infinite" }}></div>
          {[1, 2, 3, 4].map(i => (
            <div key={i} style={{ width: "100%", height: 36, background: "#e5e7eb", borderRadius: 8, animation: "pulse 1.5s infinite" }}></div>
          ))}
        </div>
        {/* Skeleton Main Content */}
        <div style={{ flex: 1, padding: 40, display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ width: 200, height: 32, background: "#f3f4f6", borderRadius: 6, animation: "pulse 1.5s infinite" }}></div>
          <div style={{ width: "100%", height: "100%", background: "#f9fafb", borderRadius: 12, border: "1px solid #f0f0f0", animation: "pulse 1.5s infinite" }}></div>
        </div>
        <style>{`
          @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: .5; }
          }
        `}</style>
      </div>
    );
  }

  if (!user || !user.email) {
    return <Login />;
  }

  const renderContent = () => {
    switch (activeTab) {
      case "apply":      return <Apply userEmail={user.email} />;
      case "interviews": return <Interviews userEmail={user.email} />;
      case "resume":     return <ResumeAnalyzer userEmail={user.email} onRolesDetected={setSuggestedRoles} />;
      case "jobs":       return <JobPostings suggestedRoles={suggestedRoles} />;
      case "settings":   return <Settings userEmail={user.email} />;
      default:           return <Apply userEmail={user.email} />;
    }
  };

  return (
    <div className="mobile-col" style={{ position: "fixed", inset: 0, display: "flex", background: "#ffffff", color: "#0e1730", overflow: "hidden" }}>
      <NotificationDaemon userEmail={user.email} />
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      <main className="mobile-main-content" style={{ flex: 1, overflowY: "auto", height: "100%", background: "#ffffff" }}>
        {renderContent()}
      </main>
    </div>
  );
}
