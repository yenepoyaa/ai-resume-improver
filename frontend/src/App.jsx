import React, { useState } from "react";
import { Sparkles, Upload, Copy, Check, Loader2 } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "https://ai-resume-improver-api.onrender.com/api";

export default function App() {
  const [targetRole, setTargetRole] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [resumeFile, setResumeFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [copiedKey, setCopiedKey] = useState("");

  const handleCopy = async (text, key) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1600);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      let response;
      if (resumeFile && !resumeText.trim()) {
        const formData = new FormData();
        formData.append("resume_file", resumeFile);
        formData.append("target_role", targetRole);
        formData.append("job_description", jobDescription);
        response = await fetch(`${API_BASE}/improve-resume/`, {
          method: "POST",
          body: formData,
        });
      } else {
        response = await fetch(`${API_BASE}/improve-resume/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            resume_text: resumeText,
            target_role: targetRole,
            job_description: jobDescription,
          }),
        });
      }

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to analyze resume.");
      }
      setResult(data);
    } catch (err) {
      setError(err.message || "Unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <header>
        <h1>AI Resume Improver</h1>
        <p>Structured resume analysis, keyword gap detection, and grounded bullet rewrites.</p>
      </header>

      <div className="grid">
        <form className="card" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="targetRole">Target Role</label>
            <input
              id="targetRole"
              type="text"
              placeholder="e.g., Senior Full-Stack Engineer"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="jobDesc">Target Job Description (Optional)</label>
            <textarea
              id="jobDesc"
              style={{ minHeight: "110px" }}
              placeholder="Paste key responsibilities and required skills..."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="resumeText">Resume Content</label>
            <textarea
              id="resumeText"
              placeholder="Paste your resume text here, or upload a PDF/TXT file below..."
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
            />
          </div>

          <div className="file-row">
            <label
              htmlFor="resumeFile"
              style={{ margin: 0, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
            >
              <Upload size={16} />
              <span>{resumeFile ? resumeFile.name : "Upload PDF or TXT"}</span>
            </label>
            <input
              id="resumeFile"
              type="file"
              accept=".pdf,.txt,.md"
              style={{ display: "none" }}
              onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
            />
            {resumeFile && (
              <button type="button" className="copy-btn" onClick={() => setResumeFile(null)}>
                Clear file
              </button>
            )}
          </div>

          {error && <div className="error-box">{error}</div>}

          <button type="submit" className="primary" disabled={loading}>
            {loading ? <Loader2 size={18} /> : <Sparkles size={18} />}
            <span>{loading ? "Analyzing Resume..." : "Improve Resume"}</span>
          </button>
        </form>

        <div className="card">
          {!result ? (
            <p style={{ color: "var(--muted)", margin: 0 }}>
              Submit your resume on the left to see your role alignment score, missing keywords, and rewritten bullet points.
            </p>
          ) : (
            <div>
              <div className="score-banner">
                <div>
                  <div style={{ fontSize: "0.85rem", fontWeight: 600, color: "#1e40af" }}>Alignment Score</div>
                  <div style={{ fontSize: "0.85rem", color: "#334155" }}>
                    {targetRole ? `Tailored for ${targetRole}` : "General Role Alignment"}
                  </div>
                </div>
                <div className="score-num">{result.ats_score}/100</div>
              </div>

              <div className="section-block">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.4rem" }}>
                  <h3 style={{ margin: 0 }}>Improved Summary</h3>
                  <button type="button" className="copy-btn" onClick={() => handleCopy(result.summary_rewrite, "summary")}>
                    {copiedKey === "summary" ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedKey === "summary" ? "Copied" : "Copy"}</span>
                  </button>
                </div>
                <p style={{ margin: 0, fontSize: "0.92rem" }}>{result.summary_rewrite}</p>
              </div>

              {result.missing_keywords?.length > 0 && (
                <div className="section-block">
                  <h3>Missing Keywords</h3>
                  <div className="chips">
                    {result.missing_keywords.map((kw, idx) => (
                      <span key={idx} className="chip">{kw}</span>
                    ))}
                  </div>
                </div>
              )}

              {result.bullet_rewrites?.length > 0 && (
                <div className="section-block">
                  <h3>Bullet Rewrites</h3>
                  {result.bullet_rewrites.map((b, idx) => (
                    <div key={idx} className="bullet-card">
                      <div className="bullet-old">{b.original}</div>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", alignItems: "flex-start" }}>
                        <div className="bullet-new">{b.improved}</div>
                        <button type="button" className="copy-btn" onClick={() => handleCopy(b.improved, `b-${idx}`)}>
                          {copiedKey === `b-${idx}` ? <Check size={14} /> : <Copy size={14} />}
                        </button>
                      </div>
                      <div className="bullet-why">{b.rationale}</div>
                    </div>
                  ))}
                </div>
              )}

              {result.strengths?.length > 0 && (
                <div className="section-block">
                  <h3>Key Strengths</h3>
                  <ul style={{ margin: 0, paddingLeft: "1.2rem", fontSize: "0.9rem" }}>
                    {result.strengths.map((s, idx) => <li key={idx}>{s}</li>)}
                  </ul>
                </div>
              )}

              {result.quick_wins?.length > 0 && (
                <div className="section-block" style={{ marginBottom: 0 }}>
                  <h3>Quick Wins</h3>
                  <ul style={{ margin: 0, paddingLeft: "1.2rem", fontSize: "0.9rem" }}>
                    {result.quick_wins.map((q, idx) => <li key={idx}>{q}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
