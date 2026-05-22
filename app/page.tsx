"use client";

import { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import WaveformVisualizer from "@/components/WaveformVisualizer";
import AnalysisResults from "@/components/AnalysisResults";
import { extractAudioFeatures, type AudioFeatures } from "@/lib/audio-features";

type AppState = "idle" | "recording" | "recorded" | "uploading" | "extracting" | "analyzing" | "done" | "error";

export default function Home() {
  const [state, setState] = useState<AppState>("idle");
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [features, setFeatures] = useState<AudioFeatures | null>(null);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string>("");
  const [fileName, setFileName] = useState<string>("");
  const [recordingTime, setRecordingTime] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = useCallback(() => {
    setState("idle");
    setAudioBlob(null);
    setAudioUrl(null);
    setFeatures(null);
    setResult(null);
    setError("");
    setFileName("");
    setRecordingTime(0);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
  }, [audioUrl]);

  // ── Recording ──
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);

      audioContextRef.current = audioCtx;
      analyserRef.current = analyser;

      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : "audio/webm",
      });

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        setFileName("recording.webm");
        setState("recorded");
        if (timerRef.current) clearInterval(timerRef.current);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setState("recording");
      setRecordingTime(0);
      timerRef.current = setInterval(() => {
        setRecordingTime((t) => t + 1);
      }, 1000);
    } catch (err: any) {
      setError("Microphone access denied. Please allow microphone permissions.");
      setState("error");
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    audioContextRef.current?.close();
    if (timerRef.current) clearInterval(timerRef.current);
  };

  // ── File Upload ──
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("audio/") && !file.name.match(/\.(wav|mp3|ogg|webm|m4a|flac|aac)$/i)) {
      setError("Please upload an audio file (WAV, MP3, OGG, WebM, M4A, FLAC, AAC).");
      setState("error");
      return;
    }

    setAudioBlob(file);
    setAudioUrl(URL.createObjectURL(file));
    setFileName(file.name);
    setState("recorded");
  };

  // ── Analyze ──
  const analyzeAudio = async () => {
    if (!audioBlob) return;

    try {
      // Step 1: Extract client-side features
      setState("extracting");
      let clientFeatures: AudioFeatures | null = null;
      try {
        clientFeatures = await extractAudioFeatures(audioBlob);
        setFeatures(clientFeatures);
      } catch (e) {
        console.warn("Feature extraction failed, proceeding without:", e);
      }

      // Step 2: Send to Gemini via API route
      setState("analyzing");
      const formData = new FormData();
      formData.append("audio", audioBlob, fileName || "audio.webm");
      if (clientFeatures) {
        const { waveform, spectrum, ...serializableFeatures } = clientFeatures;
        formData.append("features", JSON.stringify(serializableFeatures));
      }

      const res = await fetch("/api/analyze", { method: "POST", body: formData });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Analysis failed");
      }

      setResult(data.analysis);
      setState("done");
    } catch (err: any) {
      setError(err.message || "Analysis failed. Please try again.");
      setState("error");
    }
  };

  const formatTime = (s: number) =>
    `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;

  return (
    <main className="min-h-screen relative" style={{ background: "var(--surface-0)" }}>
      {/* Background decoration */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute -top-[40%] -right-[20%] w-[80%] h-[80%] rounded-full opacity-[0.03]"
          style={{ background: "radial-gradient(circle, var(--accent), transparent 70%)" }}
        />
        <div
          className="absolute -bottom-[30%] -left-[20%] w-[60%] h-[60%] rounded-full opacity-[0.02]"
          style={{ background: "radial-gradient(circle, var(--danger), transparent 70%)" }}
        />
      </div>

      <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-16">
        {/* Header */}
        <header className="mb-10 sm:mb-14 animate-fade-up">
          <div className="flex items-center gap-3 mb-4">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center text-lg"
              style={{ background: "var(--accent-dim)", border: "1px solid rgba(0,229,160,0.2)" }}
            >
              🛡️
            </div>
            <span
              className="text-xs tracking-[0.3em] uppercase font-medium"
              style={{ color: "var(--accent)", fontFamily: "var(--font-mono)" }}
            >
              VoiceForensics
            </span>
          </div>
          <h1
            className="text-3xl sm:text-5xl font-bold leading-tight mb-3"
            style={{ fontFamily: "var(--font-display)", color: "var(--text-primary)" }}
          >
            AI Voice
            <br />
            <span style={{ color: "var(--accent)" }}>Detection</span>
          </h1>
          <p className="text-base sm:text-lg max-w-lg" style={{ color: "var(--text-secondary)" }}>
            Detect synthetic speech, voice cloning, and AI-generated audio using
            multi-dimensional forensic analysis powered by Gemini 2.5 Flash.
          </p>
        </header>

        {/* Input Section */}
        <AnimatePresence mode="wait">
          {(state === "idle" || state === "error") && (
            <motion.section
              key="input"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-4 animate-fade-up-delay-1"
            >
              {/* Upload Zone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className="group cursor-pointer rounded-xl p-8 sm:p-10 text-center transition-all duration-300 hover:scale-[1.01]"
                style={{
                  background: "var(--surface-1)",
                  border: "2px dashed var(--surface-3)",
                }}
                onDragOver={(e) => { e.preventDefault(); e.currentTarget.style.borderColor = "var(--accent)"; }}
                onDragLeave={(e) => { e.currentTarget.style.borderColor = "var(--surface-3)"; }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.currentTarget.style.borderColor = "var(--surface-3)";
                  const file = e.dataTransfer.files[0];
                  if (file) {
                    const input = fileInputRef.current!;
                    const dt = new DataTransfer();
                    dt.items.add(file);
                    input.files = dt.files;
                    input.dispatchEvent(new Event("change", { bubbles: true }));
                  }
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*,.wav,.mp3,.ogg,.webm,.m4a,.flac,.aac"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <div className="text-4xl mb-3">📁</div>
                <p
                  className="text-base font-medium mb-1"
                  style={{ color: "var(--text-primary)", fontFamily: "var(--font-display)" }}
                >
                  Drop an audio file or click to upload
                </p>
                <p className="text-xs" style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}>
                  WAV · MP3 · OGG · WebM · M4A · FLAC · AAC
                </p>
              </div>

              {/* Divider */}
              <div className="flex items-center gap-4">
                <div className="flex-1 h-px" style={{ background: "var(--surface-3)" }} />
                <span
                  className="text-xs tracking-widest uppercase"
                  style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}
                >
                  or
                </span>
                <div className="flex-1 h-px" style={{ background: "var(--surface-3)" }} />
              </div>

              {/* Record Button */}
              <button
                onClick={startRecording}
                className="w-full py-4 rounded-xl text-base font-semibold transition-all duration-300 hover:scale-[1.01] active:scale-[0.99]"
                style={{
                  background: "linear-gradient(135deg, var(--accent), #00c890)",
                  color: "var(--surface-0)",
                  fontFamily: "var(--font-display)",
                  boxShadow: "var(--glow-accent)",
                }}
              >
                🎙️ Record Audio
              </button>

              {error && (
                <div
                  className="rounded-lg p-4 text-sm"
                  style={{
                    background: "rgba(255, 77, 106, 0.08)",
                    border: "1px solid rgba(255, 77, 106, 0.25)",
                    color: "var(--danger)",
                  }}
                >
                  {error}
                  <button
                    onClick={reset}
                    className="block mt-2 underline text-xs"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Try again
                  </button>
                </div>
              )}
            </motion.section>
          )}

          {/* Recording State */}
          {state === "recording" && (
            <motion.section
              key="recording"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-4"
            >
              <div className="flex items-center gap-4 mb-2">
                <div className="relative">
                  <div
                    className="w-4 h-4 rounded-full"
                    style={{ background: "var(--danger)" }}
                  />
                  <div
                    className="absolute inset-0 w-4 h-4 rounded-full"
                    style={{
                      background: "var(--danger)",
                      animation: "pulse-ring 1.5s ease-out infinite",
                    }}
                  />
                </div>
                <span
                  className="text-sm font-medium"
                  style={{ color: "var(--danger)", fontFamily: "var(--font-mono)" }}
                >
                  Recording — {formatTime(recordingTime)}
                </span>
              </div>

              <WaveformVisualizer isRecording analyserNode={analyserRef.current} />

              <button
                onClick={stopRecording}
                className="w-full py-4 rounded-xl text-base font-semibold transition-all duration-300"
                style={{
                  background: "var(--danger)",
                  color: "white",
                  fontFamily: "var(--font-display)",
                  boxShadow: "var(--glow-danger)",
                }}
              >
                ⬛ Stop Recording
              </button>
            </motion.section>
          )}

          {/* Recorded / Ready to Analyze */}
          {state === "recorded" && (
            <motion.section
              key="recorded"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-lg">🎧</span>
                  <div>
                    <p
                      className="text-sm font-medium"
                      style={{ color: "var(--text-primary)", fontFamily: "var(--font-display)" }}
                    >
                      {fileName}
                    </p>
                    <p className="text-xs" style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}>
                      Ready for analysis
                    </p>
                  </div>
                </div>
                <button
                  onClick={reset}
                  className="text-xs px-3 py-1 rounded-md transition-colors"
                  style={{
                    background: "var(--surface-2)",
                    color: "var(--text-secondary)",
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  Clear
                </button>
              </div>

              {audioUrl && (
                <audio src={audioUrl} controls className="w-full h-10 rounded-lg" style={{ filter: "invert(0.85) hue-rotate(160deg)" }} />
              )}

              <button
                onClick={analyzeAudio}
                className="w-full py-4 rounded-xl text-base font-semibold transition-all duration-300 hover:scale-[1.01] active:scale-[0.99]"
                style={{
                  background: "linear-gradient(135deg, var(--accent), #00c890)",
                  color: "var(--surface-0)",
                  fontFamily: "var(--font-display)",
                  boxShadow: "var(--glow-accent)",
                }}
              >
                🔬 Analyze Voice Authenticity
              </button>
            </motion.section>
          )}

          {/* Processing States */}
          {(state === "extracting" || state === "analyzing") && (
            <motion.section
              key="processing"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <div
                className="rounded-xl p-8 text-center"
                style={{ background: "var(--surface-1)", border: "1px solid var(--surface-3)" }}
              >
                {/* Spinner */}
                <div className="flex justify-center mb-5">
                  <div className="relative w-16 h-16">
                    <div
                      className="absolute inset-0 rounded-full animate-spin"
                      style={{
                        border: "2px solid var(--surface-3)",
                        borderTopColor: "var(--accent)",
                      }}
                    />
                    <div
                      className="absolute inset-2 rounded-full animate-spin"
                      style={{
                        border: "2px solid var(--surface-3)",
                        borderTopColor: "var(--accent)",
                        animationDirection: "reverse",
                        animationDuration: "0.6s",
                      }}
                    />
                    <div className="absolute inset-0 flex items-center justify-center text-xl">
                      {state === "extracting" ? "📊" : "🧠"}
                    </div>
                  </div>
                </div>

                {/* Step indicators */}
                <div className="space-y-3">
                  <div className="flex items-center justify-center gap-2">
                    <div
                      className="w-2 h-2 rounded-full"
                      style={{ background: state === "extracting" ? "var(--accent)" : "var(--safe)" }}
                    />
                    <span
                      className="text-sm"
                      style={{
                        color: state === "extracting" ? "var(--text-primary)" : "var(--safe)",
                        fontFamily: "var(--font-mono)",
                      }}
                    >
                      {state === "extracting" ? "Extracting spectral features..." : "Features extracted ✓"}
                    </span>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <div
                      className="w-2 h-2 rounded-full"
                      style={{ background: state === "analyzing" ? "var(--accent)" : "var(--surface-3)" }}
                    />
                    <span
                      className="text-sm"
                      style={{
                        color: state === "analyzing" ? "var(--text-primary)" : "var(--muted)",
                        fontFamily: "var(--font-mono)",
                      }}
                    >
                      {state === "analyzing" ? "Gemini 2.5 Flash analyzing audio..." : "Forensic AI analysis"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Client-side features preview */}
              {features && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="rounded-xl p-4"
                  style={{ background: "var(--surface-1)", border: "1px solid var(--surface-3)" }}
                >
                  <h4
                    className="text-xs tracking-[0.15em] uppercase mb-3"
                    style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}
                  >
                    Extracted Audio Features
                  </h4>
                  <WaveformVisualizer waveform={features.waveform} />
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-3">
                    {[
                      ["Duration", `${features.duration_seconds}s`],
                      ["Sample Rate", `${features.sample_rate}Hz`],
                      ["RMS Energy", features.rms_energy.toFixed(4)],
                      ["Spectral Centroid", `${features.spectral_centroid_hz}Hz`],
                      ["Zero-Cross Rate", features.zero_crossing_rate.toFixed(4)],
                      ["Pitch Stability", features.pitch_stability.toFixed(3)],
                      ["Silence Ratio", (features.silence_ratio * 100).toFixed(1) + "%"],
                      ["Spectral Flatness", features.spectral_flatness.toFixed(4)],
                      ["Hi-Freq Ratio", (features.high_freq_energy_ratio * 100).toFixed(1) + "%"],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-md p-2" style={{ background: "var(--surface-2)" }}>
                        <div className="text-[10px] uppercase tracking-wider" style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}>
                          {label}
                        </div>
                        <div className="text-sm font-medium tabular-nums" style={{ color: "var(--text-primary)", fontFamily: "var(--font-mono)" }}>
                          {value}
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </motion.section>
          )}

          {/* Results */}
          {state === "done" && result && (
            <motion.section
              key="results"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <AnalysisResults result={result} />

              {/* Client features */}
              {features && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.7 }}
                  className="rounded-xl p-4"
                  style={{ background: "var(--surface-1)", border: "1px solid var(--surface-3)" }}
                >
                  <h4
                    className="text-xs tracking-[0.15em] uppercase mb-3"
                    style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}
                  >
                    Audio Signal Profile
                  </h4>
                  <WaveformVisualizer waveform={features.waveform} />
                </motion.div>
              )}

              <button
                onClick={reset}
                className="w-full py-3 rounded-xl text-sm font-medium transition-all duration-300"
                style={{
                  background: "var(--surface-2)",
                  color: "var(--text-secondary)",
                  border: "1px solid var(--surface-3)",
                  fontFamily: "var(--font-display)",
                }}
              >
                Analyze Another Sample
              </button>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Footer */}
        <footer className="mt-16 pt-6" style={{ borderTop: "1px solid var(--surface-2)" }}>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
            <p className="text-xs" style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}>
              VoiceForensics · Powered by Gemini 2.5 Flash
            </p>
            <p className="text-xs" style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}>
              8-dimension forensic analysis · Client + AI detection
            </p>
          </div>
        </footer>
      </div>
    </main>
  );
}
