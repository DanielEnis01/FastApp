import React, { useState, useRef, useEffect } from "react";
import ReactDOM from "react-dom";
import { Plus, Trash2, Save, X, Edit2, AlertTriangle, ExternalLink, Calendar, Clock, ChevronDown, MoreHorizontal, Search, ArrowUpDown } from "lucide-react";
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../../firebase";
import { Toast, ToastType } from "./Toast";
import { AnimatePresence } from "motion/react";

interface Interview {
  id: string;
  userEmail: string;
  company:  string;
  role:     string;
  link:     string;
  deadline: string;
  notes:    string;
}

interface OA {
  id: string;
  userEmail: string;
  company:  string;
  role:     string;
  platform: string;
  link:     string;
  deadline: string;
  notes:    string;
}

const INITIAL_INTERVIEWS: Interview[] = [];

const INITIAL_OAS: OA[] = [];

const OA_PLATFORMS = ["HackerRank", "CodeSignal", "LeetCode", "Codility", "HireVue", "Karat", "CoderPad", "Custom", "Other"];

// ── Helpers ───────────────────────────────────────────────────────────────────

function daysUntil(dateStr: string): number | null {
  if (!dateStr) return null;
  const parseStr = (dateStr.length === 10 && !dateStr.includes("T")) ? `${dateStr}T12:00:00` : dateStr;
  const d = new Date(parseStr);
  if (isNaN(d.getTime())) return null;
  return Math.ceil((d.getTime() - Date.now()) / 86400000);
}

function DeadlineDisplay({ dateStr, showTime }: { dateStr: string; showTime?: boolean }) {
  if (!dateStr) return <span style={{ color: "#d1d5db", fontSize: 12 }}>—</span>;
  const parseStr = (dateStr.length === 10 && !dateStr.includes("T")) ? `${dateStr}T12:00:00` : dateStr;
  const d    = new Date(parseStr);
  const days = daysUntil(dateStr);
  const dateLabel  = days !== null ? d.toLocaleDateString([], { month: "short", day: "numeric" }) : dateStr;
  const timeLabel  = showTime && dateStr.includes("T") && days !== null ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : null;
  const countdownLabel = days === null ? null : days < 0 ? "passed" : days === 0 ? "today" : days === 1 ? "tomorrow" : `${days}d`;
  const urgent = days !== null && days >= 0 && days <= 2;
  return (
    <span style={{ fontSize: 13, color: urgent ? "#dc2626" : "#374151", fontWeight: urgent ? 500 : 400 }}>
      {dateLabel}{timeLabel ? ` · ${timeLabel}` : ""}
      {countdownLabel && <span style={{ color: urgent ? "#dc2626" : "#9ca3af", fontSize: 11, marginLeft: 5 }}>({countdownLabel})</span>}
    </span>
  );
}

function DeleteConfirm({ name, onConfirm, onCancel }: { name: string; onConfirm: () => void; onCancel: () => void }) {
  return ReactDOM.createPortal(
    <div style={{ position: "fixed", inset: 0, zIndex: 10000, background: "rgba(0,0,0,0.25)", display: "flex", alignItems: "center", justifyContent: "center" }} onMouseDown={onCancel}>
      <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, padding: "24px 28px", width: 340, boxShadow: "0 8px 32px rgba(0,0,0,0.12)" }} onMouseDown={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 10 }}>
          <AlertTriangle size={16} style={{ color: "#dc2626" }} />
          <span style={{ fontSize: 14, fontWeight: 600, color: "#111827" }}>Delete entry?</span>
        </div>
        <p style={{ fontSize: 13, color: "#6b7280", marginBottom: 18, lineHeight: 1.6 }}>Remove <span style={{ color: "#111827", fontWeight: 600 }}>{name}</span>?</p>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button onClick={onCancel} style={{ padding: "6px 14px", borderRadius: 6, fontSize: 13, fontWeight: 500, background: "#f9fafb", color: "#6b7280", border: "1px solid #e5e7eb", cursor: "pointer" }}>Cancel</button>
          <button onClick={onConfirm} style={{ padding: "6px 14px", borderRadius: 6, fontSize: 13, fontWeight: 600, background: "#dc2626", color: "#fff", border: "none", cursor: "pointer" }}>Delete</button>
        </div>
      </div>
    </div>,
    document.body
  );
}

function Field({ value, placeholder, onChange, autoFocus, type = "text" }: {
  value: string; placeholder?: string; onChange: (v: string) => void; autoFocus?: boolean; type?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (autoFocus && ref.current) ref.current.focus(); }, [autoFocus]);
  return (
    <input ref={ref} type={type} value={value} placeholder={placeholder} autoComplete="off"
      onChange={(e) => onChange(e.target.value)}
      onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}
      style={{ width: "100%", background: "transparent", border: "none", borderBottom: "1.5px solid #3b82f6", outline: "none", fontSize: 12, color: "#111827", padding: "1px 0", fontFamily: "inherit", colorScheme: "light" }} />
  );
}

function PlatformSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}
      style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 4, color: "#374151", fontSize: 12, padding: "2px 6px", outline: "none", cursor: "pointer", width: "100%" }}>
      <option value="">Platform…</option>
      {OA_PLATFORMS.map((p) => <option key={p} value={p}>{p}</option>)}
    </select>
  );
}

function RowMenuPortal({ id, onEdit, onDelete }: { id: string; onEdit: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const [pos,  setPos]  = useState({ top: 0, left: 0 });
  const btnRef          = useRef<HTMLButtonElement>(null);

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      setPos({ top: r.bottom + 4, left: r.right - 148 });
    }
    setOpen((o) => !o);
  };

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      const el = document.getElementById("iv-row-menu-" + id);
      if (el && !el.contains(e.target as Node) && e.target !== btnRef.current) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open, id]);

  return (
    <>
      <button ref={btnRef} onClick={toggle}
        style={{ width: 28, height: 28, borderRadius: 5, display: "inline-flex", alignItems: "center", justifyContent: "center", background: open ? "#f3f4f6" : "transparent", color: open ? "#374151" : "#d1d5db", border: "none", cursor: "pointer" }}
        onMouseEnter={(e) => { e.currentTarget.style.background = "#f3f4f6"; e.currentTarget.style.color = "#374151"; }}
        onMouseLeave={(e) => { if (!open) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#d1d5db"; } }}>
        <MoreHorizontal size={14} />
      </button>
      {open && ReactDOM.createPortal(
        <div id={"iv-row-menu-" + id}
          style={{ position: "fixed", top: pos.top, left: pos.left, zIndex: 9999, background: "#fff", border: "1px solid #e5e7eb", borderRadius: 7, overflow: "hidden", boxShadow: "0 4px 16px rgba(0,0,0,0.1)", minWidth: 148 }}>
          <div style={{ padding: "4px 0" }}>
            <button onClick={() => { setOpen(false); onEdit(); }}
              style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "8px 14px", fontSize: 13, color: "#374151", background: "transparent", border: "none", cursor: "pointer", fontFamily: "inherit" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#f9fafb")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
              <Edit2 size={13} style={{ color: "#9ca3af" }} /> Edit row
            </button>
            <div style={{ height: 1, background: "#f3f4f6", margin: "2px 0" }} />
            <button onClick={() => { setOpen(false); onDelete(); }}
              style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "8px 14px", fontSize: 13, color: "#dc2626", background: "transparent", border: "none", cursor: "pointer", fontFamily: "inherit" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#fef2f2")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
              <Trash2 size={13} style={{ color: "#dc2626" }} /> Delete
            </button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

function SortHeader({ label, active, dir, onClick }: { label: string; active: boolean; dir: "asc" | "desc" | null; onClick: () => void }) {
  return (
    <button onClick={onClick}
      style={{ display: "inline-flex", alignItems: "center", gap: 5, background: "none", border: "none", cursor: "pointer", padding: 0, fontSize: 10, fontWeight: 600, color: active ? "#374151" : "#9ca3af", textTransform: "uppercase", letterSpacing: "0.06em", fontFamily: "inherit" }}>
      {label}
      <ArrowUpDown size={10} style={{ color: active ? "#6b7280" : "#d1d5db" }} />
    </button>
  );
}

// ── INTERVIEWS TABLE ──────────────────────────────────────────────────────────

const IV_COLS = [
  { key: "company",  label: "Company",     w: "16%", sort: true  },
  { key: "role",     label: "Role",        w: "18%", sort: true  },
  { key: "deadline", label: "Date & Time", w: "26%", sort: false },
  { key: "link",     label: "Link",        w: "12%", sort: false },
  { key: "notes",    label: "Notes",       w: "21%", sort: false },
  { key: "actions",  label: "",            w: "7%",  sort: false },
];

function InterviewsTable({ filter, userEmail }: { filter: string, userEmail: string }) {
  const [rows,     setRows]     = useState<Interview[]>([]);
  const [editId,   setEditId]   = useState<string | null>(null);
  const [draft,    setDraft]    = useState<Interview | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [sortCol,  setSortCol]  = useState<string | null>(null);
  const [sortDir,  setSortDir]  = useState<"asc" | "desc" | null>(null);
  const [toast,    setToast]    = useState<{message: string, type: ToastType} | null>(null);

  useEffect(() => {
    if (!userEmail) return;
    const q = query(collection(db, "interviews"), where("userEmail", "==", userEmail));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data: Interview[] = [];
      snapshot.forEach((docSnap) => {
        data.push({ id: docSnap.id, ...docSnap.data() } as Interview);
      });
      setRows(data);
    });
    return () => unsubscribe();
  }, [userEmail]);

  const startEdit = (r: Interview) => { setEditId(r.id); setDraft({ ...r }); };
  const saveEdit  = async () => { 
    if (!draft) return; 
    const { id, ...data } = draft;
    try {
      if (id.startsWith("temp-")) {
        await addDoc(collection(db, "interviews"), data);
      } else {
        await updateDoc(doc(db, "interviews", id), data);
      }
      setEditId(null); 
      setDraft(null); 
      setToast({ message: "Saved!", type: "success" });
    } catch (err: any) {
      setToast({ message: "Error saving: " + err.message, type: "error" });
    }
  };
  const cancel    = () => { 
    if (editId?.startsWith("temp-")) setRows(p => p.filter(e => e.id !== editId));
    setEditId(null); 
    setDraft(null); 
  };
  const upd       = (f: keyof Interview, v: string) => setDraft((d) => d ? { ...d, [f]: v } : d);
  const addRow    = () => { const id = "temp-" + Date.now(); const r: Interview = { id, userEmail, company: "", role: "", link: "", deadline: "", notes: "" }; setRows((p) => [...p, r]); setEditId(id); setDraft(r); };
  const toggleSort = (col: string) => { if (sortCol !== col) { setSortCol(col); setSortDir("asc"); } else if (sortDir === "asc") setSortDir("desc"); else { setSortCol(null); setSortDir(null); } };

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Enter" && editId) saveEdit(); if (e.key === "Escape" && editId) cancel(); };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [editId, draft]);

  const filtered = rows.filter((r) => !filter || r.company.toLowerCase().includes(filter) || r.role.toLowerCase().includes(filter));
  const sorted   = sortCol && sortDir ? [...filtered].sort((a, b) => { const av = (a as any)[sortCol]?.toLowerCase() ?? ""; const bv = (b as any)[sortCol]?.toLowerCase() ?? ""; return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av); }) : filtered;
  const delRow   = rows.find((r) => r.id === deleteId);

  return (
    <div>
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      {/* Section header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "9px 24px", background: "#fafafa", borderBottom: "1px solid #f0f0f0", borderTop: "1px solid #f0f0f0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.07em" }}>
          <Calendar size={12} /> Interviews
          <span style={{ fontSize: 10, color: "#d1d5db", fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>{sorted.length} row{sorted.length !== 1 ? "s" : ""}</span>
        </div>
        <button onClick={addRow} style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 10px", borderRadius: 5, background: "#fff", color: "#374151", border: "1px solid #e5e7eb", fontSize: 11, fontWeight: 600, cursor: "pointer" }}
          onMouseEnter={(e) => (e.currentTarget.style.borderColor = "#d1d5db")} onMouseLeave={(e) => (e.currentTarget.style.borderColor = "#e5e7eb")}>
          <Plus size={11} />Add
        </button>
      </div>

      {/* Column headers */}
      <div style={{ display: "grid", gridTemplateColumns: IV_COLS.map((c) => c.w).join(" "), padding: "0 24px", borderBottom: "1px solid #f0f0f0", background: "#fafafa" }}>
        {IV_COLS.map((c) => (
          <div key={c.key} style={{ padding: "7px 6px" }}>
            {c.sort
              ? <SortHeader label={c.label} active={sortCol === c.key} dir={sortCol === c.key ? sortDir : null} onClick={() => toggleSort(c.key)} />
              : <span style={{ fontSize: 10, fontWeight: 600, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.06em" }}>{c.label}</span>}
          </div>
        ))}
      </div>

      {sorted.length === 0 && <div style={{ padding: "20px 24px", color: "#d1d5db", fontSize: 13 }}>No interviews tracked yet.</div>}

      {sorted.map((row, idx) => {
        const isEd = editId === row.id;
        const d    = isEd && draft ? draft : row;
        return (
          <div key={row.id} onDoubleClick={() => !isEd && startEdit(row)}
            style={{ display: "grid", gridTemplateColumns: IV_COLS.map((c) => c.w).join(" "), padding: "0 24px", borderBottom: idx < sorted.length - 1 ? "1px solid #f3f4f6" : "none", background: isEd ? "#f8fbff" : "transparent" }}
            onMouseEnter={(e) => { if (!isEd) e.currentTarget.style.background = "#fafafa"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = isEd ? "#f8fbff" : "transparent"; }}>
            <RC>{isEd ? <Field autoFocus value={d.company} placeholder="Company" onChange={(v) => upd("company", v)} />
              : <span onClick={() => startEdit(row)} style={{ fontSize: 13, fontWeight: 600, color: "#111827", cursor: "text" }}>{row.company || <G>—</G>}</span>}</RC>
            <RC>{isEd ? <Field value={d.role} placeholder="Role" onChange={(v) => upd("role", v)} />
              : <span onClick={() => startEdit(row)} style={{ fontSize: 13, color: "#374151", cursor: "text" }}>{row.role || <G>—</G>}</span>}</RC>
            <RC>{isEd ? <Field type="datetime-local" value={d.deadline} onChange={(v) => upd("deadline", v)} />
              : <DeadlineDisplay dateStr={row.deadline} showTime />}</RC>
            <RC>{isEd ? <Field value={d.link} placeholder="https://…" onChange={(v) => upd("link", v)} />
              : row.link
                ? <a href={row.link} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, color: "#9ca3af", textDecoration: "none" }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = "#374151")} onMouseLeave={(e) => (e.currentTarget.style.color = "#9ca3af")}>
                    <ExternalLink size={11} />Link</a>
                : <span onClick={() => startEdit(row)} style={{ fontSize: 12, color: "#d1d5db", cursor: "text" }}>Add URL</span>}</RC>
            <RC>{isEd ? <Field value={d.notes} placeholder="Notes…" onChange={(v) => upd("notes", v)} />
              : <span onClick={() => startEdit(row)} style={{ fontSize: 12, color: "#6b7280", cursor: "text", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "100%" }}>{row.notes || <G>—</G>}</span>}</RC>
            <RC align="end">
              {isEd
                ? <><SmBtn title="Save" hover="#3b82f6" onClick={(e) => { e.stopPropagation(); saveEdit(); }}><Save size={12} /></SmBtn><SmBtn title="Cancel" hover="#6b7280" onClick={(e) => { e.stopPropagation(); cancel(); }}><X size={12} /></SmBtn></>
                : <RowMenuPortal id={row.id} onEdit={() => startEdit(row)} onDelete={() => setDeleteId(row.id)} />}
            </RC>
          </div>
        );
      })}

      <button onClick={addRow} style={{ display: "flex", alignItems: "center", gap: 6, width: "100%", padding: "8px 24px", borderBottom: "1px solid #f0f0f0", background: "transparent", color: "#d1d5db", fontSize: 12, border: "none", cursor: "pointer" }}
        onMouseEnter={(e) => (e.currentTarget.style.color = "#374151")} onMouseLeave={(e) => (e.currentTarget.style.color = "#d1d5db")}>
        <Plus size={12} />Add interview
      </button>

      {deleteId !== null && delRow && (
        <DeleteConfirm name={`${delRow.company}${delRow.role ? ` — ${delRow.role}` : ""}`} onConfirm={async () => { try { if (!deleteId.startsWith("temp-")) await deleteDoc(doc(db, "interviews", deleteId)); setDeleteId(null); setToast({ message: "Deleted", type: "success" }); } catch (e:any) { setToast({ message: "Error deleting: " + e.message, type: "error" }); } }} onCancel={() => setDeleteId(null)} />
      )}
    </div>
  );
}

// ── OAS TABLE ─────────────────────────────────────────────────────────────────

const OA_COLS = [
  { key: "company",  label: "Company",  w: "15%", sort: true  },
  { key: "role",     label: "Role",     w: "18%", sort: true  },
  { key: "platform", label: "Platform", w: "14%", sort: false },
  { key: "deadline", label: "Deadline", w: "16%", sort: false },
  { key: "link",     label: "Link",     w: "12%", sort: false },
  { key: "notes",    label: "Notes",    w: "18%", sort: false },
  { key: "actions",  label: "",         w: "7%",  sort: false },
];

function OAsTable({ filter, userEmail }: { filter: string, userEmail: string }) {
  const [rows,     setRows]     = useState<OA[]>([]);
  const [editId,   setEditId]   = useState<string | null>(null);
  const [draft,    setDraft]    = useState<OA | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [sortCol,  setSortCol]  = useState<string | null>(null);
  const [sortDir,  setSortDir]  = useState<"asc" | "desc" | null>(null);
  const [toast,    setToast]    = useState<{message: string, type: ToastType} | null>(null);

  useEffect(() => {
    if (!userEmail) return;
    const q = query(collection(db, "oas"), where("userEmail", "==", userEmail));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data: OA[] = [];
      snapshot.forEach((docSnap) => {
        data.push({ id: docSnap.id, ...docSnap.data() } as OA);
      });
      setRows(data);
    });
    return () => unsubscribe();
  }, [userEmail]);

  const startEdit = (r: OA) => { setEditId(r.id); setDraft({ ...r }); };
  const saveEdit  = async () => { 
    if (!draft) return; 
    const { id, ...data } = draft;
    try {
      if (id.startsWith("temp-")) {
        await addDoc(collection(db, "oas"), data);
      } else {
        await updateDoc(doc(db, "oas", id), data);
      }
      setEditId(null); 
      setDraft(null); 
    } catch (err: any) {
      setToast({ message: "Error saving: " + err.message, type: "error" });
    }
  };
  const cancel    = () => { 
    if (editId?.startsWith("temp-")) setRows(p => p.filter(e => e.id !== editId));
    setEditId(null); 
    setDraft(null); 
  };
  const upd       = (f: keyof OA, v: string) => setDraft((d) => d ? { ...d, [f]: v } : d);
  const addRow    = () => { const id = "temp-" + Date.now(); const r: OA = { id, userEmail, company: "", role: "", platform: "", link: "", deadline: "", notes: "" }; setRows((p) => [...p, r]); setEditId(id); setDraft(r); };
  const toggleSort = (col: string) => { if (sortCol !== col) { setSortCol(col); setSortDir("asc"); } else if (sortDir === "asc") setSortDir("desc"); else { setSortCol(null); setSortDir(null); } };

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Enter" && editId) saveEdit(); if (e.key === "Escape" && editId) cancel(); };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [editId, draft]);

  const filtered = rows.filter((r) => !filter || r.company.toLowerCase().includes(filter) || r.role.toLowerCase().includes(filter));
  const sorted   = sortCol && sortDir ? [...filtered].sort((a, b) => { const av = (a as any)[sortCol]?.toLowerCase() ?? ""; const bv = (b as any)[sortCol]?.toLowerCase() ?? ""; return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av); }) : filtered;
  const delRow   = rows.find((r) => r.id === deleteId);

  return (
    <div>
      {/* Section header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "9px 24px", background: "#fafafa", borderBottom: "1px solid #f0f0f0", borderTop: "1px solid #f0f0f0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.07em" }}>
          <Clock size={12} /> Online Assessments
          <span style={{ fontSize: 10, color: "#d1d5db", fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>{sorted.length} row{sorted.length !== 1 ? "s" : ""}</span>
        </div>
        <button onClick={addRow} style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 10px", borderRadius: 5, background: "#fff", color: "#374151", border: "1px solid #e5e7eb", fontSize: 11, fontWeight: 600, cursor: "pointer" }}
          onMouseEnter={(e) => (e.currentTarget.style.borderColor = "#d1d5db")} onMouseLeave={(e) => (e.currentTarget.style.borderColor = "#e5e7eb")}>
          <Plus size={11} />Add
        </button>
      </div>

      {/* Column headers */}
      <div style={{ display: "grid", gridTemplateColumns: OA_COLS.map((c) => c.w).join(" "), padding: "0 24px", borderBottom: "1px solid #f0f0f0", background: "#fafafa" }}>
        {OA_COLS.map((c) => (
          <div key={c.key} style={{ padding: "7px 6px" }}>
            {c.sort
              ? <SortHeader label={c.label} active={sortCol === c.key} dir={sortCol === c.key ? sortDir : null} onClick={() => toggleSort(c.key)} />
              : <span style={{ fontSize: 10, fontWeight: 600, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.06em" }}>{c.label}</span>}
          </div>
        ))}
      </div>

      {sorted.length === 0 && <div style={{ padding: "20px 24px", color: "#d1d5db", fontSize: 13 }}>No OAs tracked yet.</div>}

      {sorted.map((row, idx) => {
        const isEd = editId === row.id;
        const d    = isEd && draft ? draft : row;
        return (
          <div key={row.id} onDoubleClick={() => !isEd && startEdit(row)}
            style={{ display: "grid", gridTemplateColumns: OA_COLS.map((c) => c.w).join(" "), padding: "0 24px", borderBottom: idx < sorted.length - 1 ? "1px solid #f3f4f6" : "none", background: isEd ? "#f8fbff" : "transparent" }}
            onMouseEnter={(e) => { if (!isEd) e.currentTarget.style.background = "#fafafa"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = isEd ? "#f8fbff" : "transparent"; }}>
            <RC>{isEd ? <Field autoFocus value={d.company} placeholder="Company" onChange={(v) => upd("company", v)} />
              : <span onClick={() => startEdit(row)} style={{ fontSize: 13, fontWeight: 600, color: "#111827", cursor: "text" }}>{row.company || <G>—</G>}</span>}</RC>
            <RC>{isEd ? <Field value={d.role} placeholder="Role" onChange={(v) => upd("role", v)} />
              : <span onClick={() => startEdit(row)} style={{ fontSize: 13, color: "#374151", cursor: "text" }}>{row.role || <G>—</G>}</span>}</RC>
            <RC>{isEd ? <PlatformSelect value={d.platform} onChange={(v) => upd("platform", v)} />
              : <span onClick={() => startEdit(row)} style={{ fontSize: 12, color: d.platform ? "#374151" : "#d1d5db", cursor: "text" }}>{row.platform || "—"}</span>}</RC>
            <RC>{isEd ? <Field type="date" value={d.deadline} onChange={(v) => upd("deadline", v)} />
              : <DeadlineDisplay dateStr={row.deadline} />}</RC>
            <RC>{isEd ? <Field value={d.link} placeholder="https://…" onChange={(v) => upd("link", v)} />
              : row.link
                ? <a href={row.link} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 12, color: "#9ca3af", textDecoration: "none" }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = "#374151")} onMouseLeave={(e) => (e.currentTarget.style.color = "#9ca3af")}>
                    <ExternalLink size={11} />Link</a>
                : <span onClick={() => startEdit(row)} style={{ fontSize: 12, color: "#d1d5db", cursor: "text" }}>Add URL</span>}</RC>
            <RC>{isEd ? <Field value={d.notes} placeholder="Notes…" onChange={(v) => upd("notes", v)} />
              : <span onClick={() => startEdit(row)} style={{ fontSize: 12, color: "#6b7280", cursor: "text", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "100%" }}>{row.notes || <G>—</G>}</span>}</RC>
            <RC align="end">
              {isEd
                ? <><SmBtn title="Save" hover="#3b82f6" onClick={(e) => { e.stopPropagation(); saveEdit(); }}><Save size={12} /></SmBtn><SmBtn title="Cancel" hover="#6b7280" onClick={(e) => { e.stopPropagation(); cancel(); }}><X size={12} /></SmBtn></>
                : <RowMenuPortal id={row.id + 1000} onEdit={() => startEdit(row)} onDelete={() => setDeleteId(row.id)} />}
            </RC>
          </div>
        );
      })}

      <button onClick={addRow} style={{ display: "flex", alignItems: "center", gap: 6, width: "100%", padding: "8px 24px", background: "transparent", color: "#d1d5db", fontSize: 12, border: "none", cursor: "pointer" }}
        onMouseEnter={(e) => (e.currentTarget.style.color = "#374151")} onMouseLeave={(e) => (e.currentTarget.style.color = "#d1d5db")}>
        <Plus size={12} />Add OA
      </button>

      {deleteId !== null && delRow && (
        <DeleteConfirm name={`${delRow.company}${delRow.role ? ` — ${delRow.role}` : ""}`} onConfirm={async () => { try { if (!deleteId.startsWith("temp-")) await deleteDoc(doc(db, "oas", deleteId)); setDeleteId(null); } catch (e:any) { setToast({ message: "Error deleting: " + e.message, type: "error" }); } }} onCancel={() => setDeleteId(null)} />
      )}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function Interviews({ userEmail }: { userEmail: string }) {
  const [filter, setFilter] = useState("");

  return (
    <div style={{ height: "100%", overflowY: "auto", background: "#fff" }}>
      {/* Header */}
      <div className="mobile-col mobile-h-auto" style={{ padding: "14px 24px", borderBottom: "1px solid #f0f0f0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div className="mobile-w-full" style={{ marginBottom: "12px" }}>
          <h1 style={{ fontSize: 16, fontWeight: 700, color: "#111827", margin: 0 }}>Interviews & OAs</h1>
          <p style={{ fontSize: 11, color: "#9ca3af", margin: "2px 0 0 0" }}>Click a cell to edit · Double-click a row · Enter to save · Escape to cancel</p>
        </div>
        <div className="mobile-w-full" style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 10px", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 6, maxWidth: "100%" }}>
          <Search size={12} style={{ color: "#9ca3af", flexShrink: 0 }} />
          <input value={filter} onChange={(e) => setFilter(e.target.value.toLowerCase())} placeholder="Filter by company or role…"
            style={{ flex: 1, background: "transparent", border: "none", outline: "none", fontSize: 12, color: "#111827", fontFamily: "inherit" }} />
          {filter && <button onClick={() => setFilter("")} style={{ background: "none", border: "none", cursor: "pointer", color: "#9ca3af", display: "flex", padding: 0 }}><X size={11} /></button>}
        </div>
      </div>
      <div className="mobile-scroll-x" style={{ width: "100%" }}>
        <div style={{ minWidth: 900 }}>
          <InterviewsTable filter={filter} userEmail={userEmail} />
        </div>
      </div>
      <div className="mobile-scroll-x" style={{ width: "100%" }}>
        <div style={{ minWidth: 900 }}>
          <OAsTable filter={filter} userEmail={userEmail} />
        </div>
      </div>
    </div>
  );
}

// ── Shared row helpers ────────────────────────────────────────────────────────

function RC({ children, align = "start" }: { children: React.ReactNode; align?: "start" | "end" }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: align === "end" ? "flex-end" : "flex-start", padding: "0 6px", minHeight: 44, gap: 2 }}>
      {children}
    </div>
  );
}

function G({ children }: { children: React.ReactNode }) {
  return <span style={{ color: "#d1d5db" }}>{children}</span>;
}

function SmBtn({ children, title, hover, onClick }: { children: React.ReactNode; title?: string; hover: string; onClick: (e: React.MouseEvent) => void }) {
  const [hov, setHov] = useState(false);
  return (
    <button title={title} onClick={onClick} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ width: 26, height: 26, borderRadius: 4, display: "inline-flex", alignItems: "center", justifyContent: "center", background: hov ? "#f3f4f6" : "transparent", color: hov ? hover : "#d1d5db", border: "none", cursor: "pointer" }}>
      {children}
    </button>
  );
}
