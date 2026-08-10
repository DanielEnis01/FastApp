import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "../../firebase";
import logoImg from "../../imports/image.png";

// ── Animated gradient (same breathing radial as the original) ─────────────────

function GradientBg() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf: number;
    let w = 120;
    let dir = 1;

    const animate = () => {
      if (w >= 124) dir = -1;
      if (w <= 116) dir = 1;
      w += dir * 0.015;

      const stops = [
        `#0d0f14 32%`,
        `#0e1220 48%`,
        `#101630 58%`,
        `#132050 66%`,
        `#1a2a5e 72%`,
        `#0f1325 84%`,
        `#0d0f14 100%`,
      ].join(", ");

      if (ref.current) {
        ref.current.style.background = `radial-gradient(${w}% ${w}% at 50% 20%, ${stops})`;
      }
      raf = requestAnimationFrame(animate);
    };

    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 1.3 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 2.2, ease: [0.25, 0.1, 0.25, 1] }}
      style={{ position: "absolute", inset: 0 }}
    >
      <div ref={ref} style={{ position: "absolute", inset: 0 }} />
    </motion.div>
  );
}

// ── Login ─────────────────────────────────────────────────────────────────────

export function Login() {
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [error, setError]       = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      if (isSignUp) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleGoogleSignIn = async () => {
    setError("");
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, overflow: "hidden" }}>

      {/* Animated gradient background */}
      <GradientBg />

      {/* Large logo backdrop */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          pointerEvents: "none",
        }}
      >
        <motion.img
          src={logoImg}
          alt=""
          initial={{ opacity: 0, scale: 1.15 }}
          animate={{ opacity: 0.055, scale: 1 }}
          transition={{ duration: 3, ease: "easeOut" }}
          style={{
            width: "75vw",
            maxWidth: 900,
            objectFit: "contain",
            filter: "blur(1px) brightness(1.4)",
            userSelect: "none",
          }}
        />
      </div>

      {/* Content */}
      <div
        style={{
          position: "relative",
          zIndex: 10,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          height: "100%",
        }}
      >
        {/* Brand name */}
        <motion.div
          initial={{ opacity: 0, y: -18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.4, ease: [0.22, 1, 0.36, 1] }}
          style={{ marginBottom: 36, textAlign: "center" }}
        >
          <h1
            style={{
              fontSize: 42,
              fontWeight: 800,
              letterSpacing: "-0.04em",
              color: "#f0f4ff",
              margin: 0,
              lineHeight: 1,
            }}
          >
            fast<span style={{ color: "#60a5fa" }}>app</span>
          </h1>
        </motion.div>

        {/* Glass card */}
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.65, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
          style={{ width: "100%", maxWidth: 360, padding: "0 20px" }}
        >
          <form
            onSubmit={handleSubmit}
            style={{
              background: "transparent",
              border: "none",
              padding: "0",
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            {error && (
              <div style={{ color: "#f87171", fontSize: 12, textAlign: "center", marginBottom: -4 }}>
                {error}
              </div>
            )}
            {/* Email */}
            <div>
              <label
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: "rgba(255,255,255,0.55)",
                  display: "block",
                  marginBottom: 5,
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                }}
              >
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                style={{
                  width: "100%",
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 5,
                  color: "rgba(255,255,255,0.92)",
                  fontSize: 13,
                  padding: "9px 12px",
                  outline: "none",
                  boxSizing: "border-box",
                  transition: "border-color 0.15s, background 0.15s",
                  caretColor: "#60a5fa",
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = "rgba(96,165,250,0.45)";
                  e.currentTarget.style.background = "rgba(255,255,255,0.09)";
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)";
                  e.currentTarget.style.background = "rgba(255,255,255,0.06)";
                }}
              />
            </div>

            {/* Password */}
            <div>
              <label
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: "rgba(255,255,255,0.55)",
                  display: "block",
                  marginBottom: 5,
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                }}
              >
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                style={{
                  width: "100%",
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 5,
                  color: "rgba(255,255,255,0.92)",
                  fontSize: 13,
                  padding: "9px 12px",
                  outline: "none",
                  boxSizing: "border-box",
                  transition: "border-color 0.15s, background 0.15s",
                  caretColor: "#60a5fa",
                }}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = "rgba(96,165,250,0.45)";
                  e.currentTarget.style.background = "rgba(255,255,255,0.09)";
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)";
                  e.currentTarget.style.background = "rgba(255,255,255,0.06)";
                }}
              />
            </div>

            {/* Sign in button */}
            <button
              type="submit"
              style={{
                marginTop: 6,
                padding: "10px 0",
                borderRadius: 5,
                background: "linear-gradient(135deg, #1d64d8 0%, #1e3a8a 100%)",
                color: "rgba(255,255,255,0.95)",
                fontSize: 13,
                fontWeight: 700,
                border: "1px solid rgba(96,165,250,0.3)",
                cursor: "pointer",
                letterSpacing: "0.02em",
                boxShadow: "0 2px 12px rgba(29,100,216,0.35), inset 0 1px 0 rgba(255,255,255,0.12)",
                transition: "opacity 0.15s, transform 0.1s",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.opacity = "0.88";
                e.currentTarget.style.transform = "translateY(-1px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.opacity = "1";
                e.currentTarget.style.transform = "translateY(0)";
              }}
              onMouseDown={(e) => (e.currentTarget.style.transform = "translateY(0)")}
            >
              {isSignUp ? "Sign up" : "Sign in"}
            </button>

            {/* Divider */}
            <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "4px 0" }}>
              <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.1)" }} />
              <span style={{ fontSize: 11, color: "rgba(255,255,255,0.4)" }}>OR</span>
              <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.1)" }} />
            </div>

            {/* Google Sign In button */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                padding: "9px 0",
                borderRadius: 5,
                background: "rgba(255,255,255,0.05)",
                color: "rgba(255,255,255,0.9)",
                fontSize: 13,
                fontWeight: 600,
                border: "1px solid rgba(255,255,255,0.1)",
                cursor: "pointer",
                transition: "background 0.15s, transform 0.1s",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(255,255,255,0.1)";
                e.currentTarget.style.transform = "translateY(-1px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "rgba(255,255,255,0.05)";
                e.currentTarget.style.transform = "translateY(0)";
              }}
              onMouseDown={(e) => (e.currentTarget.style.transform = "translateY(0)")}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              {isSignUp ? "Sign up with Google" : "Sign in with Google"}
            </button>

            {/* Sign up link */}
            <p
              style={{
                fontSize: 12,
                color: "rgba(255,255,255,0.3)",
                textAlign: "center",
                margin: 0,
              }}
            >
              {isSignUp ? "Already have an account?" : "No account?"}{" "}
              <span
                style={{ color: "rgba(96,165,250,0.75)", cursor: "pointer" }}
                onClick={() => setIsSignUp(!isSignUp)}
              >
                {isSignUp ? "Sign in" : "Sign up"}
              </span>
            </p>
          </form>
        </motion.div>
      </div>
    </div>
  );
}
