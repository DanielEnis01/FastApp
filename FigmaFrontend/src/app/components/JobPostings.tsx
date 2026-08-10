import React, { useState } from "react";
import { Search, ExternalLink } from "lucide-react";

import imgLinkedIn   from "../../imports/image-1.png";
import imgIndeed     from "../../imports/image-2.png";
import imgGitHub     from "../../imports/image-3.png";
import imgGreenhouse from "../../imports/image-4.png";
import imgWellfound  from "../../imports/image-5.png";
import imgJobright   from "../../imports/image-6.png";
import imgLever      from "../../imports/image-7.png";
import imgWorkday    from "../../imports/image-8.png";
import imgGlassdoor  from "../../imports/image-9.png";

interface Props {
  suggestedRoles?: string[];
}

const JOB_BOARDS = [
  { name: "LinkedIn",   logo: imgLinkedIn,   url: (q: string) => `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(q)}` },
  { name: "Indeed",     logo: imgIndeed,     url: (q: string) => `https://www.indeed.com/jobs?q=${encodeURIComponent(q)}` },
  { name: "GitHub",     logo: imgGitHub,     url: (q: string) => `https://github.com/jobs?search=${encodeURIComponent(q)}` },
  { name: "Greenhouse", logo: imgGreenhouse, url: (q: string) => `https://boards.greenhouse.io/job_boards?q=${encodeURIComponent(q)}` },
  { name: "Jobright",   logo: imgWellfound,  url: (q: string) => `https://jobright.ai/jobs/${encodeURIComponent(q)}` },
  { name: "Wellfound",  logo: imgJobright,   url: (q: string) => `https://wellfound.com/jobs?q=${encodeURIComponent(q)}` },
  { name: "Lever",      logo: imgLever,      url: (q: string) => `https://jobs.lever.co/?search=${encodeURIComponent(q)}` },
  { name: "Workday",    logo: imgWorkday,    url: (q: string) => `https://www.myworkdayjobs.com/en-US/External_Career_Site?q=${encodeURIComponent(q)}` },
  { name: "Glassdoor",  logo: imgGlassdoor,  url: (q: string) => `https://www.glassdoor.com/Job/jobs.htm?sc.keyword=${encodeURIComponent(q)}` },
];

const POPULAR_ROLES = [
  "Software Engineer", "Frontend Engineer", "Backend Engineer",
  "Full Stack Engineer", "Product Manager", "Data Engineer",
  "ML Engineer", "DevOps Engineer", "Site Reliability Engineer",
];

export function JobPostings({ suggestedRoles = [] }: Props) {
  const [query,     setQuery]     = useState("");
  const [submitted, setSubmitted] = useState("");

  const search = (q: string) => setSubmitted(q);

  const isSuggested = (role: string) =>
    suggestedRoles.some((r) => r.toLowerCase() === role.toLowerCase());

  const allRoles = [
    ...suggestedRoles,
    ...POPULAR_ROLES.filter((r) => !suggestedRoles.some((s) => s.toLowerCase() === r.toLowerCase())),
  ];

  return (
    <div style={{ height: "100%", overflowY: "auto", background: "#fff" }}>
      {/* Header */}
      <div style={{ padding: "14px 24px", borderBottom: "1px solid #f0f0f0" }}>
        <h1 style={{ fontSize: 16, fontWeight: 700, color: "#111827", margin: 0 }}>Job Postings</h1>
        <p style={{ fontSize: 11, color: "#9ca3af", marginTop: 2 }}>Search across all major job boards in one click</p>
      </div>

      <div style={{ padding: "20px 24px", maxWidth: 860 }}>
        {/* Search bar */}
        <div
          style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 14px", marginBottom: 16, background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8 }}
          onFocusCapture={(e) => (e.currentTarget.style.borderColor = "#374151")}
          onBlurCapture={(e) => (e.currentTarget.style.borderColor = "#e5e7eb")}
        >
          <Search size={14} style={{ color: "#9ca3af", flexShrink: 0 }} />
          <input
            style={{ flex: 1, background: "transparent", outline: "none", border: "none", fontSize: 13, color: "#111827" }}
            placeholder="Job title, e.g. Software Engineer…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && search(query)}
          />
          <button
            onClick={() => search(query)} disabled={!query.trim()}
            style={{ padding: "5px 14px", borderRadius: 6, background: query.trim() ? "#111827" : "#f3f4f6", color: query.trim() ? "#fff" : "#9ca3af", fontSize: 12, fontWeight: 600, border: "none", cursor: query.trim() ? "pointer" : "not-allowed", whiteSpace: "nowrap" }}
            onMouseEnter={(e) => { if (query.trim()) e.currentTarget.style.background = "#1f2937"; }}
            onMouseLeave={(e) => { if (query.trim()) e.currentTarget.style.background = "#111827"; }}
          >
            Search
          </button>
        </div>

        {/* Role chips */}
        <div style={{ marginBottom: 20 }}>
          {suggestedRoles.length > 0 && (
            <p style={{ fontSize: 10, fontWeight: 600, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>
              Quick search
            </p>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {allRoles.slice(0, 12).map((role) => {
              const suggested = isSuggested(role);
              return (
                <button
                  key={role}
                  onClick={() => { setQuery(role); search(role); }}
                  style={{ padding: "4px 11px", borderRadius: 5, fontSize: 12, fontWeight: suggested ? 500 : 400, background: "#f9fafb", color: "#374151", border: "1px solid #e5e7eb", cursor: "pointer" }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = "#f3f4f6"; e.currentTarget.style.borderColor = "#d1d5db"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = "#f9fafb"; e.currentTarget.style.borderColor = "#e5e7eb"; }}
                >
                  {suggested && <span style={{ marginRight: 5, color: "#9ca3af" }}>✦</span>}
                  {role}
                </button>
              );
            })}
          </div>
        </div>

        {/* Job boards */}
        <p style={{ fontSize: 10, fontWeight: 600, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>
          {submitted ? `Results for "${submitted}" on` : "Open on"}
        </p>
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))" }}>
          {JOB_BOARDS.map((board) => (
            <BoardCard
              key={board.name}
              name={board.name}
              logo={board.logo}
              href={board.url(submitted || query || "software engineer")}
            />
          ))}
        </div>

        <p style={{ fontSize: 11, color: "#d1d5db", marginTop: 16 }}>
          Each card opens the job board with your search pre-filled.
          {suggestedRoles.length > 0 && " ✦ marks roles predicted from your resume."}
        </p>
      </div>
    </div>
  );
}

function BoardCard({ name, logo, href }: { name: string; logo: string; href: string }) {
  const [hov, setHov] = useState(false);
  return (
    <a
      href={href} target="_blank" rel="noopener noreferrer"
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "11px 14px", borderRadius: 8, textDecoration: "none",
        background: "#fff", border: `1px solid ${hov ? "#d1d5db" : "#e5e7eb"}`,
        boxShadow: hov ? "0 1px 6px rgba(0,0,0,0.06)" : "none",
        transition: "border-color 0.12s, box-shadow 0.12s",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ width: 30, height: 30, borderRadius: 7, overflow: "hidden", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "#f9fafb" }}>
          <img src={logo} alt={name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </div>
        <span style={{ fontSize: 13, fontWeight: 500, color: "#374151" }}>{name}</span>
      </div>
      <ExternalLink size={12} style={{ color: hov ? "#374151" : "#d1d5db", transition: "color 0.12s", flexShrink: 0 }} />
    </a>
  );
}
