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
  stop: () => void;

  // programmatic control (Mission 4)
  setVelocity: (v: number, w: number) => void;

  // read-only state for grading
  getPose: () => Pose;
  getCollided: () => boolean;
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function circleIntersectsRect(
  cx: number,
  cy: number,
  r: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
) {
  const closestX = clamp(cx, rx, rx + rw);
  const closestY = clamp(cy, ry, ry + rh);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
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

  const robotRadiusM = 0.18;
  const obstacle = useMemo(() => ({ x: 3.4, y: 1.8, w: 0.7, h: 0.7 }), []);
  const startPose = useMemo(() => ({ x: 1, y: 2, theta: 0 }), []);
  const goalX = startPose.x + 1.0; // 1m forward marker

  const [pose, setPose] = useState<Pose>(startPose);
  const [u, setU] = useState<Control>({ v: 0, w: 0 });
  const [running, setRunning] = useState(false);
  const [collided, setCollided] = useState(false);

  const reset = () => {
    setRunning(false);
    setU({ v: 0, w: 0 });
    setPose(startPose);
    setCollided(false);
  };

  const stop = () => {
    setU({ v: 0, w: 0 });
    setRunning(false);
  };

  const setVelocity = (v: number, w: number) => {
    setU({ v, w });
    // If either v or w is nonzero, we should simulate motion
    setRunning(!(v === 0 && w === 0));
  };

  useImperativeHandle(ref, () => ({
    reset,
    stop,
    setVelocity,
    getPose: () => pose,
    getCollided: () => collided,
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
        const next = {
          x: p.x + u.v * Math.cos(p.theta) * dt,
          y: p.y + u.v * Math.sin(p.theta) * dt,
          theta: p.theta + u.w * dt,
        };

        // Keep inside bounds
        next.x = clamp(next.x, robotRadiusM, world.widthM - robotRadiusM);
        next.y = clamp(next.y, robotRadiusM, world.heightM - robotRadiusM);

        // Collision test
        const hit = circleIntersectsRect(
          next.x,
          next.y,
          robotRadiusM,
          obstacle.x,
          obstacle.y,
          obstacle.w,
          obstacle.h
        );

        if (hit) {
          setCollided(true);
          setRunning(false);
          setU({ v: 0, w: 0 });
        }

        return next;
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [running, u.v, u.w, obstacle, robotRadiusM, world.heightM, world.widthM]);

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

      // Goal line
      const goalXPx = goalX * world.pxPerM;
      ctx.save();
      ctx.strokeStyle = "#60a5fa";
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(goalXPx, 0);
      ctx.lineTo(goalXPx, hPx);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#93c5fd";
      ctx.font = "14px system-ui";
      ctx.fillText("1m goal line", goalXPx + 8, 20);
      ctx.restore();

      // Obstacle
      ctx.fillStyle = "#1f2937";
      ctx.fillRect(
        obstacle.x * world.pxPerM,
        obstacle.y * world.pxPerM,
        obstacle.w * world.pxPerM,
        obstacle.h * world.pxPerM
      );

      // Robot
      const rPx = robotRadiusM * world.pxPerM;
      const xPx = pose.x * world.pxPerM;
      const yPx = pose.y * world.pxPerM;

      ctx.fillStyle = collided ? "#ef4444" : "#e5e7eb";
      ctx.beginPath();
      ctx.arc(xPx, yPx, rPx, 0, Math.PI * 2);
      ctx.fill();

      // Heading
      ctx.strokeStyle = "#10b981";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(xPx, yPx);
      ctx.lineTo(
        xPx + Math.cos(pose.theta) * rPx * 1.6,
        yPx + Math.sin(pose.theta) * rPx * 1.6
      );
      ctx.stroke();

      // HUD
      ctx.fillStyle = "#a1a1aa";
      ctx.font = "14px system-ui";
      ctx.fillText(
        `pose: x=${pose.x.toFixed(2)}  y=${pose.y.toFixed(2)}  θ=${pose.theta.toFixed(
          2
        )}`,
        12,
        20
      );
      ctx.fillText(`cmd: v=${u.v.toFixed(2)}  w=${u.w.toFixed(2)}`, 12, 40);
      if (collided) {
        ctx.fillStyle = "#fca5a5";
        ctx.fillText("COLLISION! Reset to try again.", 12, 60);
      }

      requestAnimationFrame(draw);
    };

    const id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [pose, world, obstacle, robotRadiusM, collided, goalX, u.v, u.w]);

  return (
    <div className="h-full w-full">
      <div className="h-full rounded border border-zinc-800 overflow-hidden">
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
});

export default RobotSim;