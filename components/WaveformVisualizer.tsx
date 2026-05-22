"use client";

import { useRef, useEffect } from "react";

interface WaveformVisualizerProps {
  waveform?: Float32Array;
  isRecording?: boolean;
  analyserNode?: AnalyserNode | null;
}

export default function WaveformVisualizer({
  waveform,
  isRecording,
  analyserNode,
}: WaveformVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number>(0);

  // Live recording visualization
  useEffect(() => {
    if (!isRecording || !analyserNode || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d")!;
    const bufferLength = analyserNode.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      animFrameRef.current = requestAnimationFrame(draw);
      analyserNode.getByteTimeDomainData(dataArray);

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Grid lines
      ctx.strokeStyle = "#242434";
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y += h / 4) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Waveform
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#00e5a0";
      ctx.shadowColor = "#00e5a0";
      ctx.shadowBlur = 8;
      ctx.beginPath();

      const sliceWidth = w / bufferLength;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = (v * h) / 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        x += sliceWidth;
      }

      ctx.lineTo(w, h / 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
    };

    draw();
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [isRecording, analyserNode]);

  // Static waveform display
  useEffect(() => {
    if (isRecording || !waveform || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d")!;
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    // Grid
    ctx.strokeStyle = "#242434";
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += h / 4) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Waveform bars
    const barCount = Math.min(waveform.length, 200);
    const step = Math.floor(waveform.length / barCount);
    const barWidth = w / barCount;

    for (let i = 0; i < barCount; i++) {
      const val = Math.abs(waveform[i * step]);
      const barHeight = Math.max(2, val * h * 0.9);

      const gradient = ctx.createLinearGradient(0, h / 2 - barHeight / 2, 0, h / 2 + barHeight / 2);
      gradient.addColorStop(0, "#00e5a0");
      gradient.addColorStop(0.5, "#00e5a080");
      gradient.addColorStop(1, "#00e5a0");

      ctx.fillStyle = gradient;
      ctx.fillRect(
        i * barWidth + 1,
        h / 2 - barHeight / 2,
        Math.max(1, barWidth - 2),
        barHeight
      );
    }
  }, [waveform, isRecording]);

  return (
    <div className="relative w-full rounded-lg overflow-hidden" style={{ background: "var(--surface-1)" }}>
      <canvas
        ref={canvasRef}
        width={800}
        height={160}
        className="w-full h-[120px] sm:h-[160px]"
      />
      {!waveform && !isRecording && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            className="text-sm tracking-widest uppercase"
            style={{ color: "var(--muted)", fontFamily: "var(--font-mono)" }}
          >
            No audio loaded
          </span>
        </div>
      )}
    </div>
  );
}
