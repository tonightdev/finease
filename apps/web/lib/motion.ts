import { useEffect, useState } from "react";

/** False for people who turned animations off, and while the tab is hidden. */
export function canMove(): boolean {
  return (
    typeof window !== "undefined" &&
    !document.hidden &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

const LENGTH = 700;

/** Goes from 0 to 1 once, when the component appears. */
export function useAppear(): number {
  const [progress, setProgress] = useState(() => (canMove() ? 0 : 1));
  useEffect(() => {
    if (!canMove()) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(time) {
      const part = Math.min(1, Math.max(0, time - start) / LENGTH);
      setProgress(1 - (1 - part) ** 3);
      if (part < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return progress;
}

const COLORS = ["#135bec", "#00b894", "#f2a600", "#ee7fac", "#6a4ce2"];

/** A short burst of confetti over the whole screen. */
export function celebrate(): void {
  if (!canMove()) return;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return;
  const scale = Math.min(2, window.devicePixelRatio || 1);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = width * scale;
  canvas.height = height * scale;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;z-index:200;pointer-events:none";
  document.body.append(canvas);
  context.scale(scale, scale);

  const pieces = Array.from({ length: 90 }, (_, i) => {
    const angle = Math.PI * (1.15 + Math.random() * 0.7);
    const speed = 260 + Math.random() * Math.min(520, height * 0.7);
    return {
      x: width / 2,
      y: height * 0.45,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 5 + Math.random() * 5,
      turn: Math.random() * 6,
      color: COLORS[i % COLORS.length] ?? "#135bec",
    };
  });
  const seconds = 2.2;
  const start = performance.now();
  // Removed by a timer as well, in case the tab is hidden half way.
  const end = window.setTimeout(() => canvas.remove(), seconds * 1000 + 500);
  requestAnimationFrame(function draw(time) {
    const t = Math.max(0, time - start) / 1000;
    if (t >= seconds) {
      window.clearTimeout(end);
      canvas.remove();
      return;
    }
    context.clearRect(0, 0, width, height);
    context.globalAlpha = Math.min(1, (seconds - t) * 1.5);
    for (const p of pieces) {
      context.save();
      context.translate(p.x + p.vx * t, p.y + p.vy * t + 420 * t * t);
      context.rotate(p.turn + t * 5);
      context.fillStyle = p.color;
      context.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      context.restore();
    }
    requestAnimationFrame(draw);
  });
}
