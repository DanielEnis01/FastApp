import React, { useState, useRef, useEffect } from "react";
import ReactDOM from "react-dom";
import { Plus, Trash2, ExternalLink, Save, X, Edit2, AlertTriangle, Upload, ChevronDown, ArrowUpDown, MoreHorizontal, Search } from "lucide-react";
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../../firebase";
import Papa from "papaparse";
import { Toast, ToastType } from "./Toast";
import { AnimatePresence } from "motion/react";

type Status = "sent" | "oa" | "interview" | "rejected" | "offer_pending";
type Offer  = "yes" | "no";
type SortDir = "asc" | "desc" | null;

interface JobEntry {
  id: string;
  userEmail: string;
  company:  string;
  position: string;
  location: string;
  password: string;
  link:     string;
  status:   Status;
  offer:    Offer;
}

const STATUS_OPTIONS: { value: Status; label: string; dot: string }[] = [
  { value: "sent",          label: "Sent",          dot: "#9ca3af" },
  { value: "oa",            label: "OA",            dot: "#f59e0b" },
  { value: "interview",     label: "Interview",     dot: "#3b82f6" },
  { value: "rejected",      label: "Rejected",      dot: "#ef4444" },
  { value: "offer_pending", label: "Offer Pending", dot: "#22c55e" },
];

const INITIAL_ENTRIES: JobEntry[] = [];

const COLS = [
  { key: "company",  label: "Company",  width: "14%", sortable: true  },
  { key: "position", label: "Position", width: "17%", sortable: true  },
  { key: "location", label: "Location", width: "15%", sortable: true  },
  { key: "password", label: "Password", width: "9%", sortable: false },
  { key: "link",     label: "Link",     width: "9%",  sortable: false },
  { key: "status",   label: "Status",   width: "15%", sortable: true  },
  { key: "offer",    label: "Offer",    width: "8%",  sortable: false },
  { key: "actions",  label: "",         width: "13%", sortable: false },
];

// ── Status badge ──────────────────────────────────────────────────────────────

function StatusBadge({ value, onChange }: { value: Status; onChange: (v: Status) => void }) {
  const [open, setOpen] = useState(false);
  const [pos,  setPos]  = useState({ top: 0, left: 0 });
  const btnRef          = useRef<HTMLButtonElement>(null);
  const closeTimer      = useRef<ReturnType<typeof setTimeout> | null>(null);
  const current         = STATUS_OPTIONS.find((s) => s.value === value)!;

  const openDd = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    if (btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const dropdownHeight = 190;
      const spaceBelow = window.innerHeight - r.bottom;
      if (spaceBelow < dropdownHeight && r.top > dropdownHeight) {
        setPos({ top: r.top - dropdownHeight - 4, left: r.left });
      } else {
        setPos({ top: r.bottom + 4, left: r.left });
      }
    }
    setOpen(true);
  };
  const scheduleDdClose = () => { closeTimer.current = setTimeout(() => setOpen(false), 140); };
  const cancelDdClose   = () => { if (closeTimer.current) clearTimeout(closeTimer.current); };
  useEffect(() => () => { if (closeTimer.current) clearTimeout(closeTimer.current); }, []);

  return (
    <>
      <button ref={btnRef} onMouseEnter={openDd} onMouseLeave={scheduleDdClose}
        style={{ display: "inline-flex", alignItems: "center", gap: 7, background: "none", border: "none", padding: "2px 0", cursor: "default", fontSize: 13, color: "#374151", fontFamily: "inherit" }}>
        <span style={{ width: 7, height: 7, borderRadius: "50%", background: current.dot, flexShrink: 0, display: "block" }} />
        {current.label}
        <ChevronDown size={11} style={{ color: "#c3cada", marginLeft: 1 }} />
      </button>

      {open && ReactDOM.createPortal(
        <div onMouseEnter={cancelDdClose} onMouseLeave={scheduleDdClose}
          style={{ position: "fixed", top: pos.top, left: pos.left, zIndex: 9999, background: "#fff", border: "1px solid #e5e7eb", borderRadius: 6, overflow: "hidden", boxShadow: "0 4px 16px rgba(0,0,0,0.1)", minWidth: 156 }}>
          {STATUS_OPTIONS.map((opt) => (
            <button key={opt.value} onClick={() => { onChange(opt.value); setOpen(false); }}
              style={{ display: "flex", alignItems: "center", gap: 9, width: "100%", padding: "8px 14px", fontSize: 13, color: "#374151", background: opt.value === value ? "#f9fafb" : "transparent", border: "none", cursor: "pointer", textAlign: "left", fontFamily: "inherit" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#f3f4f6")}
              onMouseLeave={(e) => (e.currentTarget.style.background = opt.value === value ? "#f9fafb" : "transparent")}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: opt.dot, flexShrink: 0 }} />
              {opt.label}
            </button>
          ))}
        </div>,
        document.body
      )}
    </>
  );
}

// ── Offer toggle ──────────────────────────────────────────────────────────────

function OfferButton({ value, onChange }: { value: Offer; onChange: (v: Offer) => void }) {
  return (
    <button onClick={() => onChange(value === "yes" ? "no" : "yes")}
      style={{ background: "none", border: "none", padding: "2px 0", fontSize: 13, fontFamily: "inherit", cursor: "pointer", color: value === "yes" ? "#15803d" : "#9ca3af", fontWeight: value === "yes" ? 600 : 400 }}>
      {value === "yes" ? "Yes" : "No"}
    </button>
  );
}

// ── Row actions menu (portal) ─────────────────────────────────────────────────

function RowMenu({ entry, onEdit, onDelete }: { entry: JobEntry; onEdit: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const [pos,  setPos]  = useState({ top: 0, left: 0 });
  const btnRef          = useRef<HTMLButtonElement>(null);

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const dropdownHeight = 80;
      const spaceBelow = window.innerHeight - r.bottom;
      if (spaceBelow < dropdownHeight && r.top > dropdownHeight) {
        setPos({ top: r.top - dropdownHeight - 4, left: r.right - 148 });
      } else {
        setPos({ top: r.bottom + 4, left: r.right - 148 });
      }
    }
    setOpen((o) => !o);
  };

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      const el = document.getElementById("row-menu-portal-" + entry.id);
      if (el && !el.contains(e.target as Node) && e.target !== btnRef.current) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open, entry.id]);

  return (
    <>
      <button ref={btnRef} onClick={toggle}
        style={{ width: 28, height: 28, borderRadius: 5, display: "inline-flex", alignItems: "center", justifyContent: "center", background: open ? "#f3f4f6" : "transparent", color: open ? "#374151" : "#d1d5db", border: "none", cursor: "pointer" }}
        onMouseEnter={(e) => { e.currentTarget.style.background = "#f3f4f6"; e.currentTarget.style.color = "#374151"; }}
        onMouseLeave={(e) => { if (!open) { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#d1d5db"; } }}>
        <MoreHorizontal size={14} />
      </button>

      {open && ReactDOM.createPortal(
        <div id={"row-menu-portal-" + entry.id}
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
              <Trash2 size={13} style={{ color: "#dc2626" }} /> Delete row
            </button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

// ── Delete confirm ────────────────────────────────────────────────────────────

function DeleteConfirm({ entry, onConfirm, onCancel }: { entry: JobEntry; onConfirm: () => void; onCancel: () => void }) {
  return ReactDOM.createPortal(
    <div style={{ position: "fixed", inset: 0, zIndex: 10000, background: "rgba(0,0,0,0.25)", display: "flex", alignItems: "center", justifyContent: "center" }} onMouseDown={onCancel}>
      <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 10, padding: "24px 28px", width: 340, boxShadow: "0 8px 32px rgba(0,0,0,0.12)" }} onMouseDown={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 10 }}>
          <AlertTriangle size={16} style={{ color: "#dc2626", flexShrink: 0 }} />
          <span style={{ fontSize: 14, fontWeight: 600, color: "#111827" }}>Delete application?</span>
        </div>
        <p style={{ fontSize: 13, color: "#6b7280", marginBottom: 18, lineHeight: 1.6 }}>
          Remove <span style={{ color: "#111827", fontWeight: 600 }}>{entry.company || "this row"}{entry.position ? ` — ${entry.position}` : ""}</span> from your tracker.
        </p>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button onClick={onCancel} style={{ padding: "6px 14px", borderRadius: 6, fontSize: 13, fontWeight: 500, background: "#f9fafb", color: "#6b7280", border: "1px solid #e5e7eb", cursor: "pointer" }}>Cancel</button>
          <button onClick={onConfirm} style={{ padding: "6px 14px", borderRadius: 6, fontSize: 13, fontWeight: 600, background: "#dc2626", color: "#fff", border: "none", cursor: "pointer" }}>Delete</button>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ── Inline input ──────────────────────────────────────────────────────────────

function InlineInput({ value, placeholder, onChange, autoFocus }: {
  value: string; placeholder?: string; onChange: (v: string) => void; autoFocus?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (autoFocus && ref.current) ref.current.focus(); }, [autoFocus]);
  return (
    <input ref={ref} value={value} placeholder={placeholder} autoComplete="off"
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}
      style={{ width: "100%", background: "transparent", border: "none", borderBottom: "1.5px solid #3b82f6", outline: "none", fontSize: 13, color: "#111827", padding: "1px 0", fontFamily: "inherit" }} />
  );
}

// ── Sort header button ────────────────────────────────────────────────────────

function SortHeader({ label, active, dir, onClick }: { label: string; active: boolean; dir: SortDir; onClick: () => void }) {
  return (
    <button onClick={onClick}
      style={{ display: "inline-flex", alignItems: "center", gap: 5, background: "none", border: "none", cursor: "pointer", padding: 0, fontSize: 10, fontWeight: 600, color: active ? "#374151" : "#9ca3af", textTransform: "uppercase", letterSpacing: "0.06em", fontFamily: "inherit" }}>
      {label}
      <ArrowUpDown size={11} style={{ color: active ? "#6b7280" : "#d1d5db", flexShrink: 0 }} />
    </button>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────

export function Apply({ userEmail }: { userEmail: string }) {
  const [entries,        setEntries]        = useState<JobEntry[]>([]);
  const [deleteId,       setDeleteId]       = useState<string | null>(null);
  const [editId,         setEditId]         = useState<string | null>(null);
  const [draft,          setDraft]          = useState<JobEntry | null>(null);
  const [firstEditField, setFirstEditField] = useState<string>("company");
  const [filterText,     setFilterText]     = useState("");
  const [sortCol,        setSortCol]        = useState<string | null>(null);
  const [sortDir,        setSortDir]        = useState<SortDir>(null);
  const [isImporting,    setIsImporting]    = useState(false);
  const [toast,          setToast]          = useState<{message: string, type: ToastType} | null>(null);
  const fileInputRef                        = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!userEmail) return;
    const q = query(collection(db, "applications"), where("userEmail", "==", userEmail));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data: JobEntry[] = [];
      snapshot.forEach((docSnap) => {
        data.push({ id: docSnap.id, ...docSnap.data() } as JobEntry);
      });
      setEntries(data);
    });
    return () => unsubscribe();
  }, [userEmail]);

  const startEdit   = (entry: JobEntry, focusField = "company") => { setEditId(entry.id); setDraft({ ...entry }); setFirstEditField(focusField); };
  
  const saveEdit    = async () => { 
    if (!draft) return; 
    const { id, ...data } = draft;
    try {
      if (id.startsWith("temp-")) {
        await addDoc(collection(db, "applications"), data);
      } else {
        await updateDoc(doc(db, "applications", id), data);
      }
      setEditId(null); 
      setDraft(null); 
    } catch (err: any) {
      setToast({ message: "Error saving: " + err.message, type: "error" });
    }
  };
  
  const cancelEdit  = () => { 
    if (editId?.startsWith("temp-")) {
      setEntries(p => p.filter(e => e.id !== editId));
    }
    setEditId(null); 
    setDraft(null); 
  };
  
  const updateDraft = (field: keyof JobEntry, value: string) => setDraft((d) => d ? { ...d, [field]: value } : d);
  
  const updateField = async (id: string, field: keyof JobEntry, value: string) => {
    if (id.startsWith("temp-")) return;
    try {
      await updateDoc(doc(db, "applications", id), { [field]: value });
    } catch (err: any) {
      setToast({ message: "Error updating: " + err.message, type: "error" });
    }
  };

  const addRow = () => {
    const tempId = "temp-" + Date.now();
    const r: JobEntry = { id: tempId, userEmail, company: "", position: "", location: "", password: "", link: "", status: "sent", offer: "no" };
    setEntries((p) => [...p, r]); 
    setEditId(tempId); 
    setDraft(r); 
    setFirstEditField("company");
  };
  
  const confirmDelete = async (id: string) => { 
    try {
      if (!id.startsWith("temp-")) {
        await deleteDoc(doc(db, "applications", id));
      }
      setDeleteId(null); 
      if (editId === id) { setEditId(null); setDraft(null); } 
    } catch (err: any) {
      setToast({ message: "Error deleting: " + err.message, type: "error" });
    }
  };

  const toggleSort = (col: string) => {
    if (sortCol !== col) { setSortCol(col); setSortDir("asc"); }
    else if (sortDir === "asc") setSortDir("desc");
    else { setSortCol(null); setSortDir(null); }
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        try {
          const headers = results.meta.fields || [];
          
          const findCol = (keywords: string[]) => {
            return headers.find(h => keywords.some(k => h.toLowerCase().includes(k)));
          };

          const colCompany  = findCol(["company", "name", "employer"]) || "";
          const colPosition = findCol(["position", "role", "title", "job"]) || "";
          const colLocation = findCol(["location", "city", "state", "remote"]) || "";
          const colPassword = findCol(["password", "pass"]) || "";
          const colLink     = findCol(["link", "url", "posting"]) || "";
          const colStatus   = findCol(["status", "stage", "state"]) || "";
          const colOffer    = findCol(["offer"]) || "";

          let addedCount = 0;
          
          for (const row of results.data as any[]) {
            const company = (row[colCompany] || "").trim();
            if (!company) continue; // Skip rows without at least a company name

            const position = (row[colPosition] || "").trim();
            const location = (row[colLocation] || "").trim();
            const password = (row[colPassword] || "").trim();
            const link     = (row[colLink] || "").trim();
            
            let status: Status = "sent";
            const rawStatus = (row[colStatus] || "").toLowerCase();
            if (rawStatus.includes("oa") || rawStatus.includes("assessment")) status = "oa";
            else if (rawStatus.includes("interview")) status = "interview";
            else if (rawStatus.includes("reject")) status = "rejected";
            else if (rawStatus.includes("offer")) status = "offer_pending";

            let offer: Offer = "no";
            const rawOffer = (row[colOffer] || "").toLowerCase();
            if (rawOffer === "yes" || rawOffer === "true" || rawOffer.includes("offer")) offer = "yes";
            if (status === "offer_pending") offer = "yes";

            const newEntry = {
              userEmail,
              company,
              position,
              location,
              password,
              link,
              status,
              offer
            };

            await addDoc(collection(db, "applications"), newEntry);
            addedCount++;
          }
          
          setToast({ message: `Successfully imported ${addedCount} applications from CSV!`, type: "success" });
        } catch (err: any) {
          console.error(err);
          setToast({ message: "Error importing from sheets: " + err.message, type: "error" });
        } finally {
          setIsImporting(false);
          if (fileInputRef.current) fileInputRef.current.value = "";
        }
      }
    });
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Enter" && editId !== null) saveEdit(); if (e.key === "Escape" && editId !== null) cancelEdit(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [editId, draft]);

  const stats = {
    total:      entries.length,
    interviews: entries.filter((e) => e.status === "interview").length,
    oas:        entries.filter((e) => e.status === "oa").length,
    offers:     entries.filter((e) => e.offer === "yes").length,
  };
  const deleteEntry = entries.find((e) => e.id === deleteId);

  const filtered = entries.filter((e) =>
    !filterText.trim() ||
    e.company.toLowerCase().includes(filterText.toLowerCase()) ||
    e.position.toLowerCase().includes(filterText.toLowerCase())
  );

  const sorted = sortCol && sortDir
    ? [...filtered].sort((a, b) => {
        const av = (a as any)[sortCol]?.toString().toLowerCase() ?? "";
        const bv = (b as any)[sortCol]?.toString().toLowerCase() ?? "";
        return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
      })
    : filtered;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "#fff" }}>
      <AnimatePresence>
        {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      </AnimatePresence>

      {/* Header */}
      <div className="mobile-col mobile-h-auto" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 24px", borderBottom: "1px solid #f0f0f0", flexShrink: 0 }}>
        <div className="mobile-w-full" style={{ marginBottom: "12px" }}>
          <h1 style={{ fontSize: 16, fontWeight: 700, color: "#111827", margin: 0 }}>Applications</h1>
          <p style={{ fontSize: 11, color: "#9ca3af", margin: "2px 0 0 0" }}>Click a cell to edit · Enter to save · Escape to cancel</p>
        </div>
        <div className="mobile-row mobile-flex-wrap mobile-w-full" style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div className="mobile-grid-2 mobile-w-full" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
          {[
            { label: "Total",      value: stats.total,      color: "#111827" },
            { label: "Interviews", value: stats.interviews, color: "#374151" },
            { label: "OAs",        value: stats.oas,        color: "#374151" },
            { label: "Offers",     value: stats.offers,     color: "#374151" },
          ].map((s) => (
            <div key={s.label} style={{ textAlign: "center", flex: 1 }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: s.color, lineHeight: 1 }}>{s.value}</div>
              <div style={{ fontSize: 10, color: "#9ca3af", marginTop: 2, textTransform: "uppercase", letterSpacing: "0.04em" }}>{s.label}</div>
            </div>
          ))}
          </div>
          <div className="mobile-hide" style={{ width: 1, height: 28, background: "#f0f0f0" }} />
          
          <input 
            type="file" 
            accept=".csv" 
            ref={fileInputRef} 
            style={{ display: "none" }} 
            onChange={handleImport} 
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
            style={{ display: "flex", alignItems: "center", gap: 5, padding: "6px 12px", borderRadius: 6, fontSize: 12, fontWeight: 500, background: "#fff", color: isImporting ? "#d1d5db" : "#6b7280", border: "1px solid #e5e7eb", cursor: isImporting ? "not-allowed" : "pointer", whiteSpace: "nowrap", flexShrink: 0 }}
            onMouseEnter={(e) => { if (!isImporting) e.currentTarget.style.borderColor = "#d1d5db"; }}
            onMouseLeave={(e) => { if (!isImporting) e.currentTarget.style.borderColor = "#e5e7eb"; }}>
            <Upload size={13} /> {isImporting ? "Importing..." : "Import from Sheets"}
          </button>

          <button onClick={addRow}
            style={{ display: "flex", alignItems: "center", gap: 5, padding: "6px 14px", borderRadius: 6, background: "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)", color: "#fff", fontSize: 12, fontWeight: 600, border: "none", cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0, transition: "opacity 0.15s" }}
            onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.9")}
            onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}>
            <Plus size={14} /> Add Row
          </button>
        </div>
      </div>

      {/* Filter + edit bar */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 24px", borderBottom: "1px solid #f0f0f0", background: "#fafafa", flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 10px", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 6, maxWidth: 240 }}>
          <Search size={12} style={{ color: "#9ca3af", flexShrink: 0 }} />
          <input value={filterText} onChange={(e) => setFilterText(e.target.value)} placeholder="Filter by company or role…"
            style={{ flex: 1, background: "transparent", border: "none", outline: "none", fontSize: 12, color: "#111827", fontFamily: "inherit" }} />
          {filterText && <button onClick={() => setFilterText("")} style={{ background: "none", border: "none", cursor: "pointer", color: "#9ca3af", display: "flex", padding: 0 }}><X size={11} /></button>}
        </div>

        {editId !== null && (
          <>
            <div style={{ width: 1, height: 20, background: "#e5e7eb", marginLeft: 4 }} />
            <span style={{ fontSize: 11, color: "#6b7280" }}>Editing row</span>
            <button onClick={cancelEdit} style={{ display: "flex", alignItems: "center", gap: 4, padding: "3px 10px", borderRadius: 5, background: "#fff", color: "#6b7280", fontSize: 11, fontWeight: 500, border: "1px solid #e5e7eb", cursor: "pointer" }}>
              <X size={10} /> Cancel
            </button>
            <button onClick={saveEdit} style={{ display: "flex", alignItems: "center", gap: 4, padding: "3px 10px", borderRadius: 5, background: "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)", color: "#fff", fontSize: 11, fontWeight: 600, border: "none", cursor: "pointer" }}>
              <Save size={10} /> Save
            </button>
          </>
        )}

        <span style={{ marginLeft: "auto", fontSize: 11, color: "#9ca3af" }}>
          {sorted.length !== entries.length ? `${sorted.length} of ${entries.length}` : `${entries.length}`} row{entries.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Table Wrapper for Mobile */}
      <div className="mobile-scroll-x" style={{ flex: 1, display: "flex", flexDirection: "column", width: "100%" }}>
        <div style={{ minWidth: 900, display: "flex", flexDirection: "column", flex: 1 }}>
          {/* Column headers */}
          <div style={{ display: "grid", gridTemplateColumns: COLS.map((c) => c.width).join(" "), padding: "0 24px", borderBottom: "1px solid #f0f0f0", background: "#fafafa", flexShrink: 0 }}>
            {COLS.map((col) => (
              <div key={col.key} style={{ padding: "8px 8px" }}>
                {col.sortable
                  ? <SortHeader label={col.label} active={sortCol === col.key} dir={sortCol === col.key ? sortDir : null} onClick={() => toggleSort(col.key)} />
                  : <span style={{ fontSize: 10, fontWeight: 600, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.06em" }}>{col.label}</span>}
              </div>
            ))}
          </div>

          {/* Rows */}
          <div style={{ overflowY: "auto", flex: 1 }}>
        {sorted.length === 0 && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "64px 0", color: "#d1d5db", fontSize: 13 }}>
            {filterText ? "No results match your filter." : "No applications yet — click Add Row to get started."}
          </div>
        )}
        {sorted.map((entry, idx) => {
          const isEditing = editId === entry.id;
          const data      = isEditing && draft ? draft : entry;
          return (
            <div key={entry.id}
              onDoubleClick={() => !isEditing && startEdit(entry)}
              style={{ display: "grid", gridTemplateColumns: COLS.map((c) => c.width).join(" "), padding: "0 24px", borderBottom: idx < sorted.length - 1 ? "1px solid #f3f4f6" : "none", background: isEditing ? "#f8fbff" : "transparent" }}
              onMouseEnter={(e) => { if (!isEditing) e.currentTarget.style.background = "#fafafa"; }}
              onMouseLeave={(e) => { if (!isEditing) e.currentTarget.style.background = "transparent"; }}
            >
              <Cell>
                {isEditing
                  ? <InlineInput autoFocus={firstEditField === "company"} value={data.company} placeholder="Company" onChange={(v) => updateDraft("company", v)} />
                  : <span onClick={() => startEdit(entry, "company")} style={{ fontSize: 13, fontWeight: 600, color: "#111827", cursor: "text" }}>{entry.company || <Placeholder>Company</Placeholder>}</span>}
              </Cell>
              <Cell>
                {isEditing
                  ? <InlineInput value={data.position} placeholder="Position" onChange={(v) => updateDraft("position", v)} />
                  : <span onClick={() => startEdit(entry, "position")} style={{ fontSize: 13, color: "#374151", cursor: "text" }}>{entry.position || <Placeholder>Position</Placeholder>}</span>}
              </Cell>
              <Cell>
                {isEditing
                  ? <InlineInput value={data.location} placeholder="Location" onChange={(v) => updateDraft("location", v)} />
                  : <span onClick={() => startEdit(entry, "location")} style={{ fontSize: 13, color: "#374151", cursor: "text" }}>{entry.location || <Placeholder>Location</Placeholder>}</span>}
              </Cell>
              <Cell>
                {isEditing
                  ? <InlineInput value={data.password} placeholder="Password" onChange={(v) => updateDraft("password", v)} />
                  : <span onClick={() => startEdit(entry, "password")} style={{ fontSize: 13, color: "#374151", cursor: "text", fontFamily: "monospace" }}>{entry.password ? "••••••" : <Placeholder>—</Placeholder>}</span>}
              </Cell>
              <Cell>
                {isEditing
                  ? <InlineInput value={data.link} placeholder="https://…" onChange={(v) => updateDraft("link", v)} />
                  : entry.link
                    ? <a href={entry.link} target="_blank" rel="noopener noreferrer"
                        style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13, color: "#9ca3af", textDecoration: "none" }}
                        onMouseEnter={(e) => (e.currentTarget.style.color = "#111827")}
                        onMouseLeave={(e) => (e.currentTarget.style.color = "#9ca3af")}>
                        <ExternalLink size={12} />Link
                      </a>
                    : <span onClick={() => startEdit(entry, "link")} style={{ fontSize: 13, cursor: "text" }}><Placeholder>Add URL</Placeholder></span>}
              </Cell>
              <Cell>
                <StatusBadge value={data.status}
                  onChange={(v) => isEditing ? updateDraft("status", v) : updateField(entry.id, "status", v)} />
              </Cell>
              <Cell>
                <OfferButton value={data.offer}
                  onChange={(v) => isEditing ? updateDraft("offer", v) : updateField(entry.id, "offer", v)} />
              </Cell>
              <Cell align="end">
                {isEditing ? (
                  <div style={{ display: "flex", gap: 2 }}>
                    <IBtn title="Save"   hover="#3b82f6" onClick={saveEdit}><Save size={12} /></IBtn>
                    <IBtn title="Cancel" hover="#6b7280" onClick={cancelEdit}><X size={12} /></IBtn>
                  </div>
                ) : (
                  <RowMenu entry={entry} onEdit={() => startEdit(entry)} onDelete={() => setDeleteId(entry.id)} />
                )}
              </Cell>
            </div>
          );
        })}
          </div>
        </div>
      </div>

      {/* Add row footer */}
      <button onClick={addRow}
        style={{ display: "flex", alignItems: "center", gap: 6, width: "100%", padding: "10px 24px", borderTop: "1px solid #f0f0f0", background: "transparent", color: "#d1d5db", fontSize: 13, border: "none", cursor: "pointer", flexShrink: 0 }}
        onMouseEnter={(e) => (e.currentTarget.style.color = "#374151")}
        onMouseLeave={(e) => (e.currentTarget.style.color = "#d1d5db")}>
        <Plus size={13} /> Add row
      </button>

      {deleteId !== null && deleteEntry && (
        <DeleteConfirm entry={deleteEntry} onConfirm={() => confirmDelete(deleteId)} onCancel={() => setDeleteId(null)} />
      )}
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function Cell({ children, align = "start" }: { children: React.ReactNode; align?: "start" | "end" }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: align === "end" ? "flex-end" : "flex-start", padding: "0 8px", minHeight: 44 }}>
      {children}
    </div>
  );
}

function Placeholder({ children }: { children: React.ReactNode }) {
  return <span style={{ color: "#d1d5db", fontFamily: "inherit" }}>{children}</span>;
}

function IBtn({ children, title, hover, onClick }: { children: React.ReactNode; title?: string; hover: string; onClick: () => void }) {
  const [hov, setHov] = useState(false);
  return (
    <button title={title} onClick={onClick} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ width: 26, height: 26, borderRadius: 4, display: "inline-flex", alignItems: "center", justifyContent: "center", background: hov ? "#f3f4f6" : "transparent", color: hov ? hover : "#d1d5db", border: "none", cursor: "pointer" }}>
      {children}
    </button>
  );
}
