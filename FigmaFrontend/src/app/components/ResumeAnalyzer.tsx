import React, { useState, useRef, useEffect } from "react";
import { Upload, FileText, X, Loader2, ChevronRight, Target } from "lucide-react";
import { extractTextFromPDF } from "../services/pdf";
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, arrayUnion } from "firebase/firestore";
import { db } from "../../firebase";

interface Comparison {
  jobText: string;
  score: number;
  strengths: string[];
  gaps: string[];
  timestamp: number;
}

interface SavedScan {
  id: string;
  userEmail: string;
  filename: string;
  timestamp: number;
  extractedText: string;
  analysis: Analysis;
  comparisons: Comparison[];
}

interface RoleMatch {
  title: string;
  score: number;
  tier: "strong" | "good" | "fair";
}

interface Analysis {
  overallScore:    number;
  predictedRole:   string;
  experienceLevel: string;
  yearsRange:      string;
  detectedSkills:  string[];
  missingSkills:   Record<string, string[]>;
  notableWork:     { role: string; place: string; detail: string }[];
  roles:           RoleMatch[];
}

interface Props {
  userEmail: string;
  onRolesDetected: (roles: string[]) => void;
}

// Removed MOCK

const PAST_ANALYSES: any[] = [];

function Ring({ value, size = 88, sw = 7, label }: { value: number; size?: number; sw?: number; label?: string }) {
  const [displayed, setDisplayed] = useState(0);
  const r      = (size - sw) / 2;
  const circ   = 2 * Math.PI * r;
  const offset = circ - (displayed / 100) * circ;

  useEffect(() => {
    const t = setTimeout(() => setDisplayed(value), 80);
    return () => clearTimeout(t);
  }, [value]);

  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e8edf5" strokeWidth={sw} />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke="#1d64d8" strokeWidth={sw}
          strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(0.4,0,0.2,1)" }}
        />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <span style={{ fontSize: size > 70 ? 18 : 13, fontWeight: 800, color: "#111827", lineHeight: 1 }}>{value}</span>
        {label && <span style={{ fontSize: 9, color: "#9ca3af", marginTop: 1, letterSpacing: "0.04em" }}>{label}</span>}
      </div>
    </div>
  );
}

function Chip({ text }: { text: string }) {
  return (
    <span style={{ fontSize: 11, background: "#f9fafb", color: "#374151", border: "1px solid #e5e7eb", borderRadius: 4, padding: "2px 8px" }}>
      {text}
    </span>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, overflow: "hidden" }}>
      <div style={{ padding: "8px 14px", borderBottom: "1px solid #f3f4f6", background: "#fafafa" }}>
        <span style={{ fontSize: 10, fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.07em" }}>{title}</span>
      </div>
      <div style={{ padding: "14px 16px" }}>{children}</div>
    </div>
  );
}

function ComparisonHistoryItem({ comp }: { comp: Comparison }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div style={{ padding: "12px 16px", border: "1px solid #e5e7eb", borderRadius: 7, background: "#fafafa" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: "#111827" }}>Compared {new Date(comp.timestamp).toLocaleDateString()}</span>
        <span style={{ fontSize: 12, fontWeight: 700, color: comp.score >= 75 ? "#15803d" : "#ea580c" }}>{comp.score}% Match</span>
      </div>
      
      <div style={{ fontSize: 11, color: "#6b7280", whiteSpace: "pre-wrap", maxHeight: expanded ? "none" : 36, overflow: "hidden", textOverflow: expanded ? "unset" : "ellipsis", display: expanded ? "block" : "-webkit-box", WebkitLineClamp: expanded ? "none" : 2, WebkitBoxOrient: "vertical" }}>
        {comp.jobText}
      </div>

      {expanded && (
        <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, paddingTop: 12, borderTop: "1px solid #e5e7eb" }}>
          <div>
            <p style={{ fontSize: 10, fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>Strengths</p>
            {comp.strengths.map((s) => (
              <p key={s} style={{ fontSize: 11, color: "#374151", marginBottom: 5, paddingLeft: 8, borderLeft: "2px solid #e5e7eb" }}>{s}</p>
            ))}
          </div>
          <div>
            <p style={{ fontSize: 10, fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>Gaps to Address</p>
            {comp.gaps.map((g) => (
              <p key={g} style={{ fontSize: 11, color: "#374151", marginBottom: 5, paddingLeft: 8, borderLeft: "2px solid #e5e7eb" }}>{g}</p>
            ))}
          </div>
        </div>
      )}

      <button onClick={() => setExpanded(!expanded)} style={{ marginTop: 8, background: "none", border: "none", color: "#3b82f6", fontSize: 11, fontWeight: 500, cursor: "pointer", padding: 0 }}>
        {expanded ? "Show less" : "Show more"}
      </button>
    </div>
  );
}

export function ResumeAnalyzer({ userEmail, onRolesDetected }: Props) {
  const [file,          setFile]          = useState<File | null>(null);
  const [analysing,     setAnalysing]     = useState(false);
  const [result,        setResult]        = useState<Analysis | null>(null);
  const [dragOver,      setDragOver]      = useState(false);
  const [compareText,   setCompareText]   = useState("");
  const [comparing,     setComparing]     = useState(false);
  const [compareResult, setCompareResult] = useState<{ score: number; gaps: string[]; strengths: string[] } | null>(null);
  const [selectedRole,  setSelectedRole]  = useState<string>("");
  const [extractedText, setExtractedText] = useState("");
  const [scans,         setScans]         = useState<SavedScan[]>([]);
  const [selectedScanId,setSelectedScanId]= useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!userEmail) return;
    const q = query(collection(db, "resumeScans"), where("userEmail", "==", userEmail));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data: SavedScan[] = [];
      snapshot.forEach((d) => data.push({ id: d.id, ...d.data() } as SavedScan));
      data.sort((a, b) => b.timestamp - a.timestamp); // newest first
      setScans(data);
    });
    return () => unsubscribe();
  }, [userEmail]);

  const handleFile = async (f: File) => {
    setFile(f); setResult(null); setCompareResult(null); setAnalysing(true);
    
    try {
      let text = "";
      if (f.name.toLowerCase().endsWith(".pdf")) {
        text = await extractTextFromPDF(f);
      } else {
        text = await f.text();
      }
      setExtractedText(text);

      const apiUrl = import.meta.env.VITE_API_URL || (window.location.hostname === "localhost" ? "http://localhost:10000" : "https://fastapp-backend.onrender.com");
      
      const response = await fetch(`${apiUrl}/api/analyzeResume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText: text })
      });
      
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Failed to analyze resume");
      }
      
      const analysis = await response.json();

      const newScan = {
        userEmail,
        filename: f.name,
        timestamp: Date.now(),
        extractedText: text,
        analysis,
        comparisons: []
      };
      const docRef = await addDoc(collection(db, "resumeScans"), newScan);

      setResult(analysis);
      setSelectedRole(analysis.roles?.[0]?.title || "Role");
      setSelectedScanId(docRef.id);
      onRolesDetected(analysis.roles?.slice(0, 5).map((r: any) => r.title) || []);
    } catch (e: any) {
      console.error(e);
      alert("Error analyzing resume: " + e.message);
      setResult(null);
      setFile(null);
    } finally {
      setAnalysing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const f = e.dataTransfer.files[0]; if (f) handleFile(f);
  };

  const handleCompare = async () => {
    if (!compareText.trim()) return;

    setComparing(true);
    try {
      const apiUrl = import.meta.env.VITE_API_URL || (window.location.hostname === "localhost" ? "http://localhost:10000" : "https://fastapp-backend.onrender.com");

      const response = await fetch(`${apiUrl}/api/compareJob`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText: extractedText, jobPostingText: compareText })
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Failed to compare job");
      }
      
      const compData = await response.json();

      const newComparison: Comparison = {
        jobText: compareText,
        score: compData.score,
        strengths: compData.strengths,
        gaps: compData.gaps,
        timestamp: Date.now()
      };
      
      if (selectedScanId) {
        await updateDoc(doc(db, "resumeScans", selectedScanId), {
          comparisons: arrayUnion(newComparison)
        });
      }
      
      setCompareResult(compData);
    } catch (e: any) {
      console.error(e);
      alert("Error comparing: " + e.message);
    } finally {
      setComparing(false);
    }
  };

  const reset = () => { setFile(null); setResult(null); setCompareResult(null); setCompareText(""); setSelectedScanId(null); };

  const viewPastScan = (scan: SavedScan) => {
    setFile(new File([], scan.filename)); // mock file just to pass UI checks
    setExtractedText(scan.extractedText);
    setResult(scan.analysis);
    setSelectedRole(scan.analysis.roles?.[0]?.title || "Role");
    setSelectedScanId(scan.id);
    setCompareResult(null);
    setCompareText("");
    onRolesDetected(scan.analysis.roles?.slice(0, 5).map((r) => r.title) || []);
  };

  // ── Upload screen ──────────────────────────────────────────────────────────

  if (!result && !analysing) return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "#fff" }}>
      <div style={{ maxWidth: 1000, margin: "0 auto", width: "100%", display: "flex", flexDirection: "column", height: "100%" }}>
        <div style={{ padding: "14px 24px", borderBottom: "1px solid #f0f0f0", flexShrink: 0 }}>
          <h1 style={{ fontSize: 16, fontWeight: 700, color: "#111827", margin: 0 }}>Resume Analyzer</h1>
          <p style={{ fontSize: 11, color: "#9ca3af", marginTop: 2 }}>Upload your resume to get a full breakdown of your fit and skills</p>
        </div>

        <div className="mobile-col" style={{ display: "flex", flex: 1, minHeight: 0 }}>
          {/* Drop zone — fills left side */}
          <div style={{ flex: 1, padding: 24, display: "flex", flexDirection: "column" }}>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileRef.current?.click()}
              style={{
                flex: 1,
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                cursor: "pointer", transition: "background 0.15s",
                background: dragOver ? "#f9fafb" : "#fff",
                border: `2px dashed ${dragOver ? "#374151" : "#e5e7eb"}`,
                borderRadius: 12
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, pointerEvents: "none" }}>
                <div style={{ width: 52, height: 52, borderRadius: 12, background: "#f9fafb", border: "1px solid #e5e7eb", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 4 }}>
                  <Upload size={22} style={{ color: "#9ca3af" }} />
                </div>
                <p style={{ fontSize: 15, fontWeight: 600, color: "#111827", margin: 0 }}>Drop your resume here</p>
                <p style={{ fontSize: 12, color: "#9ca3af", margin: 0 }}>PDF, DOCX, or TXT</p>
                <span style={{ marginTop: 8, padding: "6px 16px", borderRadius: 6, background: "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)", color: "#fff", fontSize: 12, fontWeight: 600 }}>Browse files</span>
              </div>
              <input ref={fileRef} type="file" accept=".pdf,.docx,.doc,.txt" style={{ display: "none" }}
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
            </div>
          </div>

          {/* Past Scans Sidebar */}
          <div className="mobile-w-full mobile-h-auto" style={{ width: 300, borderLeft: "1px solid #f0f0f0", background: "#fafafa", display: "flex", flexDirection: "column" }}>
            <div style={{ padding: "16px 20px", borderBottom: "1px solid #f0f0f0" }}>
              <h2 style={{ fontSize: 13, fontWeight: 600, color: "#111827", margin: 0 }}>Past Scans</h2>
            </div>
            <div style={{ flex: 1, overflowY: "auto", padding: "16px 20px", display: "flex", flexDirection: "column", gap: 10 }}>
              {scans.length === 0 ? (
                <p style={{ fontSize: 12, color: "#9ca3af", margin: 0 }}>No past scans found.</p>
              ) : (
                scans.map(scan => (
                  <div key={scan.id} onClick={() => viewPastScan(scan)}
                    style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "12px 14px", cursor: "pointer" }}
                    onMouseEnter={e => e.currentTarget.style.borderColor = "#d1d5db"}
                    onMouseLeave={e => e.currentTarget.style.borderColor = "#e5e7eb"}>
                    <p style={{ fontSize: 13, fontWeight: 600, color: "#111827", marginBottom: 2 }}>{scan.filename}</p>
                    <p style={{ fontSize: 11, color: "#9ca3af" }}>{new Date(scan.timestamp).toLocaleDateString()} · {scan.analysis.overallScore}% Match</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // ── Loading ──────────────────────────────────────────────────────────────

  if (analysing) return (
    <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#fff" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
        <div style={{ width: 240, height: 4, background: "#f3f4f6", borderRadius: 2, overflow: "hidden", position: "relative" }}>
          <div style={{ position: "absolute", top: 0, bottom: 0, width: "40%", background: "#3b82f6", borderRadius: 2, animation: "progress 1.5s ease-in-out infinite" }} />
        </div>
        <span style={{ fontSize: 13, color: "#6b7280", fontWeight: 500 }}>Scanning resume and matching skills...</span>
      </div>
      <style>{`
        @keyframes progress { 
          0% { left: -40%; }
          100% { left: 100%; }
        }
      `}</style>
    </div>
  );

  if (!result) return null;

  const missingForRole = result.missingSkills?.[selectedRole] ?? [];
  const activeScan = scans.find(s => s.id === selectedScanId);

  // ── Dashboard ──────────────────────────────────────────────────────────────

  return (
    <div style={{ height: "100%", overflowY: "auto", background: "#fff" }}>
      <div style={{ maxWidth: 1000, margin: "0 auto", paddingBottom: 40 }}>
        {/* Header */}
        <div className="mobile-col mobile-h-auto" style={{ padding: "14px 24px", borderBottom: "1px solid #f0f0f0", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div className="mobile-w-full" style={{ marginBottom: "12px" }}>
          <h1 style={{ fontSize: 16, fontWeight: 700, color: "#111827", margin: 0 }}>Resume Analysis</h1>
          <p style={{ fontSize: 11, color: "#9ca3af", margin: "2px 0 0 0" }}>Based on detected content — results are simulated</p>
        </div>
        <div className="mobile-row mobile-w-full mobile-flex-wrap" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 10px", border: "1px solid #e5e7eb", borderRadius: 6 }}>
            <FileText size={12} style={{ color: "#9ca3af" }} />
            <span style={{ fontSize: 12, color: "#6b7280" }}>{file?.name}</span>
          </div>
          <button
            onClick={reset}
            style={{ width: 28, height: 28, borderRadius: 6, background: "#fff", border: "1px solid #e5e7eb", color: "#9ca3af", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = "#d1d5db"; e.currentTarget.style.color = "#374151"; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = "#e5e7eb"; e.currentTarget.style.color = "#9ca3af"; }}
          >
            <X size={12} />
          </button>
        </div>
      </div>

      <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 14 }}>

        {/* ── Stat row ── */}
        <div className="mobile-grid-1" style={{ display: "grid", gridTemplateColumns: "auto 1fr 1fr 1fr", gap: 10 }}>

          {/* Score */}
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 18px", border: "1px solid #e5e7eb", borderRadius: 8, background: "#fff" }}>
            <Ring value={result.overallScore} size={80} sw={7} label="SCORE" />
            <div>
              <p style={{ fontSize: 10, color: "#9ca3af", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Overall Fit</p>
              <p style={{ fontSize: 24, fontWeight: 800, color: "#111827", lineHeight: 1 }}>{result.overallScore}%</p>
              <p style={{ fontSize: 11, color: "#6b7280", marginTop: 3 }}>
                {result.overallScore >= 85 ? "Strong candidate" : result.overallScore >= 70 ? "Good candidate" : "Fair match"}
              </p>
            </div>
          </div>

          {/* Predicted role */}
          <div style={{ padding: "14px 18px", border: "1px solid #e5e7eb", borderRadius: 8, background: "#fff" }}>
            <p style={{ fontSize: 10, color: "#9ca3af", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 6 }}>Predicted Role</p>
            <p style={{ fontSize: 15, fontWeight: 700, color: "#111827", marginBottom: 5 }}>{result.predictedRole}</p>
            <span style={{ fontSize: 11, background: "#f9fafb", color: "#6b7280", border: "1px solid #e5e7eb", borderRadius: 4, padding: "2px 8px" }}>Top match</span>
          </div>

          {/* Skills count */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 18px", border: "1px solid #e5e7eb", borderRadius: 8, background: "#fff" }}>
            <Ring value={Math.round((result.detectedSkills.length / 20) * 100)} size={48} sw={5} />
            <div>
              <p style={{ fontSize: 10, color: "#9ca3af", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Skills Found</p>
              <p style={{ fontSize: 20, fontWeight: 800, color: "#111827", lineHeight: 1 }}>{result.detectedSkills.length}</p>
              <p style={{ fontSize: 11, color: "#9ca3af", marginTop: 2 }}>of ~20 common</p>
            </div>
          </div>

          {/* Experience */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 18px", border: "1px solid #e5e7eb", borderRadius: 8, background: "#fff" }}>
            <Ring value={62} size={48} sw={5} />
            <div>
              <p style={{ fontSize: 10, color: "#9ca3af", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>Experience</p>
              <p style={{ fontSize: 15, fontWeight: 700, color: "#111827", lineHeight: 1 }}>{result.experienceLevel}</p>
              <p style={{ fontSize: 11, color: "#9ca3af", marginTop: 2 }}>{result.yearsRange}</p>
            </div>
          </div>
        </div>

        {/* ── Main 3-col grid ── */}
        <div className="mobile-grid-1" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>

          {/* Matching roles */}
          <Section title="Top Matching Roles">
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {result.roles.map((role, i) => (
                <div key={role.title} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 10, color: "#d1d5db", width: 14, textAlign: "right", flexShrink: 0 }}>{i + 1}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 12, fontWeight: 500, color: "#374151", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", marginBottom: 3 }}>
                      {role.title}
                    </p>
                    <div style={{ height: 3, background: "#f3f4f6", borderRadius: 2 }}>
                      <div style={{ height: "100%", width: `${role.score}%`, background: "#1d64d8", borderRadius: 2, transition: "width 1s ease" }} />
                    </div>
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 600, color: "#6b7280", minWidth: 28, textAlign: "right" }}>{role.score}%</span>
                </div>
              ))}
            </div>
          </Section>

          {/* Skills */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <Section title="Detected Skills">
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {result.detectedSkills.map((s) => <Chip key={s} text={s} />)}
              </div>
            </Section>

            <Section title="Missing Skills">
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 10 }}>
                {Object.keys(result.missingSkills).map((role) => (
                  <button
                    key={role}
                    onClick={() => setSelectedRole(role)}
                    style={{
                      fontSize: 10, padding: "2px 8px", borderRadius: 4, border: "1px solid",
                      borderColor: selectedRole === role ? "#374151" : "#e5e7eb",
                      background: selectedRole === role ? "#f3f4f6" : "transparent",
                      color: selectedRole === role ? "#111827" : "#9ca3af",
                      cursor: "pointer",
                    }}
                  >
                    {role.split(" ")[0]}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {missingForRole.map((s) => <Chip key={s} text={s} />)}
              </div>
            </Section>
          </div>

          {/* Notable work */}
          <Section title="Notable Experience">
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {result.notableWork.map((w, i) => (
                <div key={i} style={{ display: "flex", gap: 10 }}>
                  <div style={{ width: 2, borderRadius: 2, background: i === 0 ? "#1d64d8" : "#e5e7eb", flexShrink: 0, alignSelf: "stretch" }} />
                  <div>
                    <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 2 }}>
                      <span style={{ fontSize: 12, fontWeight: 600, color: "#111827" }}>{w.role}</span>
                      <span style={{ fontSize: 10, color: "#9ca3af" }}>@ {w.place}</span>
                    </div>
                    <p style={{ fontSize: 11, color: "#6b7280", lineHeight: 1.45 }}>{w.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </Section>
        </div>

        {/* ── Compare with job posting ── */}
        <div style={{ border: "1px solid #e5e7eb", borderRadius: 8, padding: "16px 20px", background: "#fff" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
            <Target size={13} style={{ color: "#6b7280" }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: "#111827" }}>Compare with a Job Posting</span>
          </div>
          <textarea
            value={compareText}
            onChange={(e) => setCompareText(e.target.value)}
            placeholder="Paste a job description to see how well your resume matches…"
            rows={3}
            style={{
              width: "100%", resize: "none", background: "#fafafa",
              border: "1px solid #e5e7eb", borderRadius: 6,
              color: "#111827", fontSize: 13, padding: "10px 14px",
              outline: "none", fontFamily: "inherit", marginBottom: 10, boxSizing: "border-box",
            }}
            onFocus={(e) => (e.currentTarget.style.borderColor = "#374151")}
            onBlur={(e) => (e.currentTarget.style.borderColor = "#e5e7eb")}
          />
          <button
            onClick={handleCompare} disabled={!compareText.trim() || comparing}
            style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              padding: "7px 14px", borderRadius: 6, fontSize: 12, fontWeight: 600, border: "none",
              background: compareText.trim() ? "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)" : "#f3f4f6",
              color: compareText.trim() ? "#fff" : "#9ca3af",
              cursor: compareText.trim() ? "pointer" : "not-allowed",
              transition: "opacity 0.15s"
            }}
            onMouseEnter={(e) => { if (compareText.trim()) e.currentTarget.style.opacity = "0.9"; }}
            onMouseLeave={(e) => { if (compareText.trim()) e.currentTarget.style.opacity = "1"; }}
          >
            {comparing ? <Loader2 size={13} style={{ animation: "spin 1s linear infinite" }} /> : <ChevronRight size={13} />}
            Analyse Match
          </button>

          {compareResult && (
            <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 16px", border: "1px solid #e5e7eb", borderRadius: 7 }}>
                <Ring value={compareResult.score} size={56} sw={6} />
                <div>
                  <p style={{ fontSize: 13, fontWeight: 600, color: "#111827", marginBottom: 2 }}>Resume Match Score</p>
                  <p style={{ fontSize: 12, color: "#6b7280" }}>
                    {compareResult.score >= 75 ? "Strong match — you should apply" : compareResult.score >= 62 ? "Good match — tailor a few sections" : "Moderate match — address the gaps below"}
                  </p>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div style={{ border: "1px solid #e5e7eb", borderRadius: 7, padding: "12px 14px" }}>
                  <p style={{ fontSize: 10, fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>Strengths</p>
                  {compareResult.strengths.map((s) => (
                    <p key={s} style={{ fontSize: 12, color: "#374151", marginBottom: 5, paddingLeft: 10, borderLeft: "2px solid #e5e7eb" }}>{s}</p>
                  ))}
                </div>
                <div style={{ border: "1px solid #e5e7eb", borderRadius: 7, padding: "12px 14px" }}>
                  <p style={{ fontSize: 10, fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>Gaps to Address</p>
                  {compareResult.gaps.map((g) => (
                    <p key={g} style={{ fontSize: 12, color: "#374151", marginBottom: 5, paddingLeft: 10, borderLeft: "2px solid #e5e7eb" }}>{g}</p>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* History of comparisons */}
          {activeScan?.comparisons && activeScan.comparisons.length > 0 && (
            <div style={{ marginTop: 24, borderTop: "1px solid #f0f0f0", paddingTop: 20 }}>
              <h3 style={{ fontSize: 13, fontWeight: 600, color: "#111827", marginBottom: 12 }}>Past Comparisons</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {[...activeScan.comparisons].reverse().map((comp, idx) => (
                  <ComparisonHistoryItem key={idx} comp={comp} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      </div>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}
