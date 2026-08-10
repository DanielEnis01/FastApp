import React, { useEffect } from "react";
import { CheckCircle, AlertCircle, X } from "lucide-react";
import { motion } from "motion/react";

export type ToastType = "success" | "error";

interface ToastProps {
  message: string;
  type: ToastType;
  onClose: () => void;
}

export function Toast({ message, type, onClose }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [message, onClose]);

  const bgColor = type === "success" ? "#ecfdf5" : "#fef2f2";
  const borderColor = type === "success" ? "#a7f3d0" : "#fecaca";
  const iconColor = type === "success" ? "#10b981" : "#ef4444";
  const textColor = type === "success" ? "#065f46" : "#991b1b";

  return (
    <motion.div
      initial={{ opacity: 0, y: -20, x: "-50%" }}
      animate={{ opacity: 1, y: 0, x: "-50%" }}
      exit={{ opacity: 0, y: -20, x: "-50%" }}
      style={{
        position: "fixed",
        top: 24,
        left: "50%",
        zIndex: 99999,
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "12px 16px",
        background: bgColor,
        border: `1px solid ${borderColor}`,
        borderRadius: 8,
        boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
        minWidth: 300,
      }}
    >
      {type === "success" ? <CheckCircle size={18} color={iconColor} /> : <AlertCircle size={18} color={iconColor} />}
      <span style={{ fontSize: 13, fontWeight: 500, color: textColor, flex: 1 }}>{message}</span>
      <button
        onClick={onClose}
        style={{
          background: "none",
          border: "none",
          padding: 2,
          cursor: "pointer",
          display: "flex",
          color: textColor,
          opacity: 0.5,
        }}
        onMouseEnter={(e) => (e.currentTarget.style.opacity = "1")}
        onMouseLeave={(e) => (e.currentTarget.style.opacity = "0.5")}
      >
        <X size={14} />
      </button>
    </motion.div>
  );
}
