import React, { useState, useEffect } from "react";
import { User, Bell, ChevronDown, Trash2 } from "lucide-react";
import { signOut } from "firebase/auth";
import { collection, query, where, getDocs, deleteDoc, doc } from "firebase/firestore";
import { auth, db } from "../../firebase";

// ── Helpers ───────────────────────────────────────────────────────────────────

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div
      style={{
        background: "#ffffff",
        border: "1px solid #e2e6f0",
        borderRadius: 12,
        padding: "20px",
        marginBottom: 14,
        boxShadow: "0 1px 3px rgba(14,23,48,0.04)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginBottom: 18,
          paddingBottom: 12,
          borderBottom: "1px solid #f0f2f8",
        }}
      >
        <span style={{ color: "#1d64d8" }}>{icon}</span>
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: "#6b7280",
            textTransform: "uppercase",
            letterSpacing: "0.07em",
          }}
        >
          {title}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>{children}</div>
    </div>
  );
}

function Toggle({ value, onChange }: { value: boolean; onChange: () => void }) {
  return (
    <button
      onClick={onChange}
      style={{
        width: 40,
        height: 22,
        background: value ? "#1d64d8" : "#d1d9e8",
        border: "none",
        borderRadius: 99,
        cursor: "pointer",
        position: "relative",
        flexShrink: 0,
        transition: "background 0.2s",
      }}
    >
      <span
        style={{
          position: "absolute",
          top: 3,
          left: value ? 21 : 3,
          width: 16,
          height: 16,
          background: "white",
          borderRadius: "50%",
          transition: "left 0.2s ease",
          boxShadow: "0 1px 3px rgba(0,0,0,0.15)",
        }}
      />
    </button>
  );
}

// ── Alert timing dropdown ─────────────────────────────────────────────────────

const ALERT_OPTIONS = [
  { value: "30m", label: "30 minutes before" },
  { value: "1h",  label: "1 hour before" },
  { value: "5h",  label: "5 hours before" },
  { value: "24h", label: "24 hours before" },
];

function AlertSelect({ value, onChange, disabled }: {
  value: string; onChange: (v: string) => void; disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const current = ALERT_OPTIONS.find((o) => o.value === value) ?? ALERT_OPTIONS[0];

  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={() => !disabled && setOpen((o) => !o)}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          padding: "6px 12px",
          borderRadius: 7,
          fontSize: 13,
          background: disabled ? "#f9fafb" : "#ffffff",
          color: disabled ? "#9ca3af" : "#374151",
          border: `1px solid ${open ? "#1d64d8" : "#e2e6f0"}`,
          cursor: disabled ? "not-allowed" : "pointer",
          minWidth: 180,
        }}
      >
        <span style={{ flex: 1, textAlign: "left" }}>{current.label}</span>
        <ChevronDown
          size={13}
          style={{
            color: "#9ca3af",
            transform: open ? "rotate(180deg)" : "none",
            transition: "transform 0.15s",
          }}
        />
      </button>

      {open && !disabled && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            zIndex: 100,
            background: "#ffffff",
            border: "1px solid #e2e6f0",
            borderRadius: 8,
            overflow: "hidden",
            boxShadow: "0 4px 16px rgba(14,23,48,0.1)",
            minWidth: 200,
          }}
        >
          {ALERT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => { onChange(opt.value); setOpen(false); }}
              style={{
                display: "block",
                width: "100%",
                textAlign: "left",
                padding: "9px 14px",
                fontSize: 13,
                color: opt.value === value ? "#1d64d8" : "#374151",
                background: opt.value === value ? "#eef4ff" : "transparent",
                border: "none",
                cursor: "pointer",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#f5f7fb")}
              onMouseLeave={(e) =>
                (e.currentTarget.style.background = opt.value === value ? "#eef4ff" : "transparent")
              }
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

interface SettingsProps {
  userEmail: string;
}

export function Settings({ userEmail }: SettingsProps) {

  const [interviewAlerts, setInterviewAlerts] = useState(() => {
    const saved = localStorage.getItem(`interviewAlerts_${userEmail}`);
    return saved !== null ? saved === "true" : true;
  });
  const [alertTiming, setAlertTiming] = useState(() => {
    return localStorage.getItem(`alertTiming_${userEmail}`) || "1h";
  });

  useEffect(() => {
    localStorage.setItem(`interviewAlerts_${userEmail}`, String(interviewAlerts));
    // If they turn alerts on, proactively ask for permission in Settings so they understand why
    if (interviewAlerts && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, [interviewAlerts, userEmail]);

  useEffect(() => {
    localStorage.setItem(`alertTiming_${userEmail}`, alertTiming);
  }, [alertTiming, userEmail]);
  const [confirmDelete,   setConfirmDelete]   = useState(false);
  const [isDeleting,      setIsDeleting]      = useState(false);

  const handleDeleteAll = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000); // reset confirmation after 3 seconds
      return;
    }
    
    setIsDeleting(true);
    try {
      const q = query(collection(db, "applications"), where("userEmail", "==", userEmail));
      const snapshot = await getDocs(q);
      const deletePromises = snapshot.docs.map(document => deleteDoc(doc(db, "applications", document.id)));
      await Promise.all(deletePromises);
      setConfirmDelete(false);
    } catch (error) {
      console.error("Error deleting applications", error);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div style={{ padding: "40px 32px", maxWidth: 600, margin: "0 auto" }}>
      <h1 style={{ fontSize: 20, fontWeight: 700, color: "#0e1730", marginBottom: 3 }}>Settings</h1>
      <p style={{ fontSize: 13, color: "#6b7280", marginBottom: 24 }}>Manage your profile and preferences</p>

      {/* Profile */}
      <Section icon={<User size={15} />} title="Profile">
        <div>
          <label
            style={{
              fontSize: 12,
              color: "#6b7280",
              fontWeight: 600,
              display: "block",
              marginBottom: 5,
            }}
          >
            Email
          </label>
          <div
            style={{
              width: "100%",
              background: "#f9fafb",
              border: "1px solid #e2e6f0",
              borderRadius: 8,
              color: "#0e1730",
              fontSize: 13,
              padding: "8px 12px",
              boxSizing: "border-box",
            }}
          >
            {userEmail}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            onClick={() => signOut(auth)}
            style={{
              padding: "7px 16px",
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              background: "transparent",
              color: "#6b7280",
              border: "1px solid #e2e6f0",
              transition: "border-color 0.15s, color 0.15s",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = "#e84c4c";
              e.currentTarget.style.color = "#c0392b";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = "#e2e6f0";
              e.currentTarget.style.color = "#6b7280";
            }}
          >
            Sign out
          </button>
        </div>
      </Section>

      {/* Notifications */}
      <Section icon={<Bell size={15} />} title="Notifications">
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
          <div>
            <p style={{ fontSize: 13, fontWeight: 600, color: "#0e1730", marginBottom: 3 }}>
              Interview alerts
            </p>
            <p style={{ fontSize: 12, color: "#6b7280", lineHeight: 1.5 }}>
              Get a browser notification before scheduled interviews. Choose how far in advance.
            </p>
          </div>
          <Toggle value={interviewAlerts} onChange={() => setInterviewAlerts((v) => !v)} />
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <p
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: interviewAlerts ? "#0e1730" : "#9ca3af",
                marginBottom: 3,
              }}
            >
              Alert timing
            </p>
            <p style={{ fontSize: 12, color: interviewAlerts ? "#6b7280" : "#c3cada" }}>
              How early to send the reminder
            </p>
          </div>
          <AlertSelect value={alertTiming} onChange={setAlertTiming} disabled={!interviewAlerts} />
        </div>
      </Section>

      {/* Data Management */}
      <Section icon={<Trash2 size={15} />} title="Data Management">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <p style={{ fontSize: 13, fontWeight: 600, color: "#0e1730", marginBottom: 3 }}>
              Delete all applications
            </p>
            <p style={{ fontSize: 12, color: "#6b7280", lineHeight: 1.5 }}>
              Permanently remove all application tracker rows. OAs and Interviews will be kept.
            </p>
          </div>
          <button
            onClick={handleDeleteAll}
            disabled={isDeleting}
            style={{
              padding: "7px 16px",
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 600,
              cursor: isDeleting ? "not-allowed" : "pointer",
              background: confirmDelete ? "#dc2626" : "#fef2f2",
              color: confirmDelete ? "#fff" : "#dc2626",
              border: confirmDelete ? "1px solid #dc2626" : "1px solid #fecaca",
              transition: "all 0.15s",
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
            onMouseEnter={(e) => {
              if (isDeleting) return;
              e.currentTarget.style.background = "#dc2626";
              e.currentTarget.style.color = "#fff";
            }}
            onMouseLeave={(e) => {
              if (isDeleting) return;
              e.currentTarget.style.background = confirmDelete ? "#dc2626" : "#fef2f2";
              e.currentTarget.style.color = confirmDelete ? "#fff" : "#dc2626";
            }}
          >
            {isDeleting ? "Deleting..." : confirmDelete ? "Click to confirm" : "Delete all"}
          </button>
        </div>
      </Section>

    </div>
  );
}
