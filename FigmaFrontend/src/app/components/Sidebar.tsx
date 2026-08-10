import React from "react";
import { FileText, Briefcase, Settings, Zap, CalendarClock } from "lucide-react";
import type { Tab } from "../App";
import logoImg from "../../imports/image.png";

interface SidebarProps {
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;
}

const navItems: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "apply",      label: "Apply",           icon: <Briefcase size={16} />    },
  { id: "interviews", label: "Interviews & OAs", icon: <CalendarClock size={16} /> },
  { id: "resume",     label: "Resume Analyzer", icon: <FileText size={16} />     },
  { id: "jobs",       label: "Job Postings",    icon: <Zap size={16} />          },
];

export function Sidebar({ activeTab, setActiveTab }: SidebarProps) {
  return (
    <aside
      className="mobile-bottom-nav"
      style={{
        width: 224,
        background: "#ffffff",
        borderRight: "1px solid #e2e6f0",
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        height: "100%",
        userSelect: "none",
      }}
    >
      {/* Logo */}
      <div
        className="mobile-hide"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 9,
          padding: "16px 20px",
          borderBottom: "1px solid #e2e6f0",
        }}
      >
        <img src={logoImg} alt="fastapp" style={{ width: 28, height: 21, objectFit: "contain" }} />
        <span style={{ fontWeight: 700, fontSize: 17, letterSpacing: "-0.02em", color: "#0e1730" }}>
          fast<span style={{ color: "#1d64d8" }}>app</span>
        </span>
      </div>

      {/* Nav */}
      <nav className="mobile-nav-container" style={{ flex: 1, display: "flex", flexDirection: "column", gap: 1, padding: "10px 10px" }}>
        {navItems.map(({ id, label, icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              className="mobile-nav-item"
              onClick={() => setActiveTab(id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 9,
                padding: "8px 10px",
                borderRadius: 7,
                width: "100%",
                textAlign: "left",
                background: active ? "#eef4ff" : "transparent",
                color: active ? "#1d64d8" : "#4b5563",
                borderTop: "none",
                borderRight: "none",
                borderBottom: "none",
                borderLeft: active ? "3px solid #1d64d8" : "3px solid transparent",
                fontWeight: active ? 600 : 400,
                fontSize: 13,
                cursor: "pointer",
                transition: "background 0.12s, color 0.12s",
              }}
              onMouseEnter={(e) => {
                if (!active) {
                  e.currentTarget.style.background = "#f4f6fb";
                  e.currentTarget.style.color = "#374151";
                }
              }}
              onMouseLeave={(e) => {
                if (!active) {
                  e.currentTarget.style.background = "transparent";
                  e.currentTarget.style.color = "#4b5563";
                }
              }}
            >
              <span style={{ color: active ? "#1d64d8" : "#8b92a9", flexShrink: 0, display: "flex" }}>
                {icon}
              </span>
              <span className="mobile-hide" style={{ fontSize: 13, fontWeight: active ? 600 : 400 }}>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Settings */}
      <div className="mobile-settings-container" style={{ padding: "10px 10px", borderTop: "1px solid #e2e6f0", display: "flex" }}>
        {(() => {
          const active = activeTab === "settings";
          return (
            <button
              className="mobile-nav-item"
              onClick={() => setActiveTab("settings")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 9,
                padding: "8px 10px",
                borderRadius: 7,
                width: "100%",
                textAlign: "left",
                background: active ? "#eef4ff" : "transparent",
                color: active ? "#1d64d8" : "#4b5563",
                borderTop: "none",
                borderRight: "none",
                borderBottom: "none",
                borderLeft: active ? "3px solid #1d64d8" : "3px solid transparent",
                fontWeight: active ? 600 : 400,
                fontSize: 13,
                cursor: "pointer",
                transition: "background 0.12s, color 0.12s",
              }}
              onMouseEnter={(e) => {
                if (!active) {
                  e.currentTarget.style.background = "#f4f6fb";
                  e.currentTarget.style.color = "#374151";
                }
              }}
              onMouseLeave={(e) => {
                if (!active) {
                  e.currentTarget.style.background = "transparent";
                  e.currentTarget.style.color = "#4b5563";
                }
              }}
            >
              <Settings
                size={16}
                style={{ color: active ? "#1d64d8" : "#8b92a9", flexShrink: 0 }}
              />
              <span className="mobile-hide" style={{ fontSize: 13, fontWeight: active ? 600 : 400 }}>Settings</span>
            </button>
          );
        })()}
      </div>
    </aside>
  );
}
