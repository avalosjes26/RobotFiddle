"use client";

import {
  forwardRef,
  useEffect,
  useMemo,
  useRef,
  useState,
  useImperativeHandle,
} from "react";

type Pose = { x: number; y: number; theta: number };
type Control = { v: number; w: number };

export type RobotSimHandle = {
  reset: () => void;
  startForward: () => void;
  stop: () => void;
  getPose: () => Pose;
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

const RobotSim = forwardRef<RobotSimHandle>(function RobotSim(_props, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const world = useMemo(
    () => ({
      widthM: 6,
      heightM: 4,
      pxPerM: 140,
    }),
    []
  );

  const [pose, setPose] = useState<Pose>({ x: 1, y: 2, theta: 0 });
  const [u, setU] = useState<Control>({ v: 0, w: 0 });
  const [running, setRunning] = useState(false);

  const reset = () => {
    setRunning(false);
    setU({ v: 0, w: 0 });
    setPose({ x: 1, y: 2, theta: 0 });
  };

  const startForward = () => {
    setU({ v: 0.6, w: 0 });
    setRunning(true);
  };

  const stop = () => {
    setU({ v: 0, w: 0 });
    setRunning(false);
  };

  // ✅ expose control + read-only pose
  useImperativeHandle(ref, () => ({
    reset,
    startForward,
    stop,
    getPose: () => pose,
  }));

  // Physics loop
  useEffect(() => {
    if (!running) return;

    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;

      setPose((p) => {
        const x = p.x + u.v * Math.cos(p.theta) * dt;
        const y = p.y + u.v * Math.sin(p.theta) * dt;
        const theta = p.theta + u.w * dt;

        const r = 0.18;
        return {
          x: clamp(x, r, world.widthM - r),
          y: clamp(y, r, world.heightM - r),
          theta,
        };
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [running, u.v, u.w, world.heightM, world.widthM]);

  // Render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const wPx = world.widthM * world.pxPerM;
    const hPx = world.heightM * world.pxPerM;

    canvas.width = wPx;
    canvas.height = hPx;

    const draw = () => {
      ctx.clearRect(0, 0, wPx, hPx);
      ctx.fillStyle = "#0a0a0a";
      ctx.fillRect(0, 0, wPx, hPx);

      // Grid
      ctx.strokeStyle = "#222";
      for (let i = 0; i <= world.widthM; i++) {
        ctx.beginPath();
        ctx.moveTo(i * world.pxPerM, 0);
        ctx.lineTo(i * world.pxPerM, hPx);
        ctx.stroke();
      }
      for (let j = 0; j <= world.heightM; j++) {
        ctx.beginPath();
        ctx.moveTo(0, j * world.pxPerM);
        ctx.lineTo(wPx, j * world.pxPerM);
        ctx.stroke();
      }

      // Obstacle
      ctx.fillStyle = "#1f2937";
      ctx.fillRect(
        3.4 * world.pxPerM,
        1.8 * world.pxPerM,
        0.7 * world.pxPerM,
        0.7 * world.pxPerM
      );

      // Robot
      const rPx = 0.18 * world.pxPerM;
      const xPx = pose.x * world.pxPerM;
      const yPx = pose.y * world.pxPerM;

      ctx.fillStyle = "#e5e7eb";
      ctx.beginPath();
      ctx.arc(xPx, yPx, rPx, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#10b981";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(xPx, yPx);
      ctx.lineTo(
        xPx + Math.cos(pose.theta) * rPx * 1.6,
        yPx + Math.sin(pose.theta) * rPx * 1.6
      );
      ctx.stroke();

      ctx.fillStyle = "#a1a1aa";
      ctx.font = "14px system-ui";
      ctx.fillText(
        `pose: x=${pose.x.toFixed(2)}  y=${pose.y.toFixed(2)}  θ=${pose.theta.toFixed(2)}`,
        12,
        20
      );

      requestAnimationFrame(draw);
    };

    const id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [pose, world]);

  return (
    <div className="h-full w-full">
      <div className="h-full rounded border border-zinc-800 overflow-hidden">
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
});

export default RobotSim;
