"use client";

import { motion } from "framer-motion";

interface DimensionScore {
  score: number;
  finding: string;
}

interface AnalysisResult {
  verdict: string;
  confidence: number;
  overall_risk_score: number;
  dimensions: Record<string, DimensionScore>;
  summary: string;
  key_indicators: string[];
  recommended_actions: string[];
  transcript_notice?: string;
}

const DIMENSION_LABELS: Record<string, { label: string; icon: string }> = {
  prosody: { label: "Prosody & Naturalness", icon: "🎵" },
  spectral: { label: "Spectral Consistency", icon: "📊" },
  breathing: { label: "Breathing & Micro-Expressions", icon: "💨" },
  temporal: { label: "Temporal Artifacts", icon: "⏱" },
  pitch_formant: { label: "Pitch & Formant", icon: "📈" },
  background: { label: "Background Consistency", icon: "🔇" },
  vocal_identity: { label: "Vocal Identity Coherence", icon: "🎤" },
  codec_artifacts: { label: "Codec & Generation Artifacts", icon: "⚡" },
};

function getVerdictConfig(verdict: string) {
  switch (verdict) {
    case "HUMAN":
      return {
        color: "var(--safe)",
        bg: "rgba(0, 229, 160, 0.08)",
        border: "rgba(0, 229, 160, 0.25)",
        label: "Authentic Human Voice",
        glow: "var(--glow-accent)",
      };
    case "AI_GENERATED":
      return {
        color: "var(--danger)",
        bg: "rgba(255, 77, 106, 0.08)",
        border: "rgba(255, 77, 106, 0.25)",
        label: "AI-Generated Voice",
        glow: "var(--glow-danger)",
      };
    case "AI_MODIFIED":
      return {
        color: "var(--warn)",
        bg: "rgba(255, 197, 61, 0.08)",
        border: "rgba(255, 197, 61, 0.25)",
        label: "AI-Modified Voice",
        glow: "0 0 40px rgba(255, 197, 61, 0.15)",
      };
    default:
      return {
        color: "var(--muted)",
        bg: "rgba(107, 112, 128, 0.08)",
        border: "rgba(107, 112, 128, 0.25)",
        label: "Inconclusive",
        glow: "none",
      };
  }
}

function getScoreColor(score: number): string {
  if (score < 30) return "var(--safe)";
  if (score < 60) return "var(--warn)";
  return "var(--danger)";
}

export default function AnalysisResults({
  result,
}: {
  result: AnalysisResult;
}) {
  const verdict = getVerdictConfig(result.verdict);

  return (
    <div className="space-y-6">
      {/* Verdict Banner */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative rounded-xl p-6 overflow-hidden"
        style={{
          background: verdict.bg,
          border: `1px solid ${verdict.border}`,
          boxShadow: verdict.glow,
        }}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div
              className="text-xs tracking-[0.2em] uppercase mb-2"
              style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}
            >
              Verdict
            </div>
            <h2
              className="text-2xl sm:text-3xl font-bold"
              style={{ color: verdict.color, fontFamily: "var(--font-display)" }}
            >
              {verdict.label}
            </h2>
          </div>
          <div className="text-right">
            <div
              className="text-xs tracking-[0.2em] uppercase mb-1"
              style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}
            >
              Confidence
            </div>
            <span
              className="text-4xl font-bold"
              style={{ color: verdict.color, fontFamily: "var(--font-display)" }}
            >
              {result.confidence}%
            </span>
          </div>
        </div>

        {/* Risk Score Bar */}
        <div className="mt-4">
          <div className="flex justify-between text-xs mb-1" style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}>
            <span>Risk Score</span>
            <span>{result.overall_risk_score}/100</span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--surface-3)" }}>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${result.overall_risk_score}%` }}
              transition={{ duration: 1, ease: "easeOut" }}
              className="h-full rounded-full"
              style={{ background: getScoreColor(result.overall_risk_score) }}
            />
          </div>
        </div>

        {/* Scan line effect */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `linear-gradient(90deg, transparent, ${verdict.color}10, transparent)`,
            animation: "scan-line 3s ease-in-out infinite",
          }}
        />
      </motion.div>

      {/* Transcript Notice */}
      {result.transcript_notice && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.15 }}
          className="rounded-lg px-4 py-2.5 flex items-start gap-2"
          style={{
            background: "rgba(0, 229, 160, 0.05)",
            border: "1px solid rgba(0, 229, 160, 0.12)",
          }}
        >
          <span className="text-xs mt-0.5" style={{ color: "var(--accent)" }}>ℹ</span>
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)", fontFamily: "var(--font-mono)" }}>
            {result.transcript_notice}
          </p>
        </motion.div>
      )}

      {/* Summary */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="rounded-xl p-5"
        style={{ background: "var(--surface-1)", border: "1px solid var(--surface-3)" }}
      >
        <h3
          className="text-sm tracking-[0.15em] uppercase mb-3"
          style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}
        >
          Analysis Summary
        </h3>
        <p className="leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          {result.summary}
        </p>
      </motion.div>

      {/* Dimension Scores */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
      >
        <h3
          className="text-sm tracking-[0.15em] uppercase mb-4"
          style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}
        >
          Detection Dimensions
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {Object.entries(result.dimensions).map(([key, dim], i) => {
            const meta = DIMENSION_LABELS[key] || { label: key, icon: "🔍" };
            return (
              <motion.div
                key={key}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: 0.3 + i * 0.05 }}
                className="rounded-lg p-4"
                style={{ background: "var(--surface-1)", border: "1px solid var(--surface-3)" }}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{meta.icon}</span>
                    <span
                      className="text-xs font-medium"
                      style={{ color: "var(--text-primary)", fontFamily: "var(--font-display)" }}
                    >
                      {meta.label}
                    </span>
                  </div>
                  <span
                    className="text-sm font-bold tabular-nums"
                    style={{ color: getScoreColor(dim.score), fontFamily: "var(--font-mono)" }}
                  >
                    {dim.score}
                  </span>
                </div>
                <div className="h-1.5 rounded-full mb-2" style={{ background: "var(--surface-3)" }}>
                  <div
                    className="h-full rounded-full transition-all duration-1000"
                    style={{
                      width: `${dim.score}%`,
                      background: getScoreColor(dim.score),
                    }}
                  />
                </div>
                <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  {dim.finding}
                </p>
              </motion.div>
            );
          })}
        </div>
      </motion.div>

      {/* Key Indicators */}
      {result.key_indicators?.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
          className="rounded-xl p-5"
          style={{ background: "var(--surface-1)", border: "1px solid var(--surface-3)" }}
        >
          <h3
            className="text-sm tracking-[0.15em] uppercase mb-3"
            style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}
          >
            Key Evidence
          </h3>
          <ul className="space-y-2">
            {result.key_indicators.map((indicator, i) => (
              <li key={i} className="flex items-start gap-2 text-sm" style={{ color: "var(--text-secondary)" }}>
                <span style={{ color: verdict.color }} className="mt-0.5">▸</span>
                {indicator}
              </li>
            ))}
          </ul>
        </motion.div>
      )}

      {/* Recommended Actions */}
      {result.recommended_actions?.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6 }}
          className="rounded-xl p-5"
          style={{ background: "var(--surface-1)", border: "1px solid var(--surface-3)" }}
        >
          <h3
            className="text-sm tracking-[0.15em] uppercase mb-3"
            style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}
          >
            Recommended Actions
          </h3>
          <ul className="space-y-2">
            {result.recommended_actions.map((action, i) => (
              <li key={i} className="flex items-start gap-2 text-sm" style={{ color: "var(--text-secondary)" }}>
                <span style={{ color: "var(--accent)" }} className="mt-0.5">→</span>
                {action}
              </li>
            ))}
          </ul>
        </motion.div>
      )}
    </div>
  );
}
