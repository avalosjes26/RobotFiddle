"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import RobotSim, { type RobotSimHandle } from "./components/RobotSim";

export default function Home() {
  const simRef = useRef<RobotSimHandle>(null);

  const startPose = useMemo(() => ({ x: 1, y: 2 }), []);
  const goalDistM = 1.0;

  const [turnRate, setTurnRate] = useState(0);

  const applyTurnRate = (w: number) => {
    setTurnRate(w);
    simRef.current?.setTurnRate(w);
  };

  // Missions
  const [mission1, setMission1] = useState({
    status: "not_graded" as "not_graded" | "pass" | "fail",
    detail: "Move at least 1.0m, then click Run Check.",
  });

  const [mission2, setMission2] = useState({
    status: "not_graded" as "not_graded" | "pass" | "fail",
    detail: "Move ≥ 1.0m without colliding with the obstacle.",
  });

  const [mission3, setMission3] = useState({
    status: "not_graded" as "not_graded" | "pass" | "fail",
    detail: "Use steering (A/D or slider) to reach ≥ 1.0m without collision.",
  });

  const distFromStart = (x: number, y: number) => {
    const dx = x - startPose.x;
    const dy = y - startPose.y;
    return Math.sqrt(dx * dx + dy * dy);
  };

  const runMission1Check = () => {
    const p = simRef.current?.getPose();
    if (!p) return setMission1({ status: "fail", detail: "Sim not ready." });

    const dist = distFromStart(p.x, p.y);
    if (dist >= goalDistM) {
      setMission1({ status: "pass", detail: `✅ Passed! You moved ${dist.toFixed(2)}m.` });
    } else {
      setMission1({ status: "fail", detail: `❌ Only ${dist.toFixed(2)}m. Go farther.` });
    }
  };

  const runMission2Check = () => {
    const p = simRef.current?.getPose();
    const hit = simRef.current?.getCollided();
    if (!p || hit === undefined) return setMission2({ status: "fail", detail: "Sim not ready." });

    const dist = distFromStart(p.x, p.y);

    if (hit) {
      setMission2({
        status: "fail",
        detail: "❌ Collision detected. Reset and try again without hitting the box.",
      });
      return;
    }

    if (dist >= goalDistM) {
      setMission2({ status: "pass", detail: `✅ Passed! ${dist.toFixed(2)}m and no collision.` });
    } else {
      setMission2({ status: "fail", detail: `❌ No collision, but only ${dist.toFixed(2)}m.` });
    }
  };

  const runMission3Check = () => {
    const p = simRef.current?.getPose();
    const hit = simRef.current?.getCollided();
    if (!p || hit === undefined) return setMission3({ status: "fail", detail: "Sim not ready." });

    const dist = distFromStart(p.x, p.y);

    if (hit) {
      setMission3({
        status: "fail",
        detail: "❌ You hit the obstacle. Use A/D (or slider) to curve around it.",
      });
      return;
    }

    if (dist >= goalDistM) {
      setMission3({
        status: "pass",
        detail: `✅ Passed! ${dist.toFixed(2)}m with steering and no collision.`,
      });
    } else {
      setMission3({
        status: "fail",
        detail: `❌ You avoided collision, but only ${dist.toFixed(
          2
        )}m. Keep going past the goal line.`,
      });
    }
  };

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "a" || e.key === "A") applyTurnRate(-1.2);
      if (e.key === "d" || e.key === "D") applyTurnRate(1.2);
      if (e.key === "w" || e.key === "W") simRef.current?.startForward();
      if (e.key === "s" || e.key === "S") simRef.current?.stop();
      if (e.key === "r" || e.key === "R") {
        applyTurnRate(0);
        simRef.current?.reset();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "a" || e.key === "A" || e.key === "d" || e.key === "D") {
        applyTurnRate(0);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="h-screen w-screen bg-zinc-950 text-zinc-100">
      {/* Top bar */}
      <div className="h-12 border-b border-zinc-800 flex items-center px-4">
        <div className="font-semibold">RobotFiddle (MVP)</div>
        <div className="ml-4 text-sm text-zinc-400">Mission 3: Steering</div>

        <div className="ml-auto flex gap-2 text-sm">
          <button
            onClick={() => simRef.current?.startForward()}
            className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 font-semibold"
          >
            Start (W)
          </button>
          <button
            onClick={() => simRef.current?.stop()}
            className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700"
          >
            Stop (S)
          </button>
          <button
            onClick={() => {
              applyTurnRate(0);
              simRef.current?.reset();
            }}
            className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700"
          >
            Reset (R)
          </button>
        </div>
      </div>

      {/* 3-pane layout */}
      <div className="h-[calc(100vh-3rem)] grid grid-cols-12">
        {/* Lesson */}
        <aside className="col-span-3 border-r border-zinc-800 p-4 overflow-auto">
          <h2 className="text-lg font-semibold mb-2">Lesson</h2>

          <div className="text-sm text-zinc-300 space-y-3">
            <p>
              You now control <strong>turn rate (w)</strong> which changes heading:
              <br />
              <span className="text-zinc-400">θ += w · dt</span>
            </p>
            <p>
              Forward motion still follows heading:
              <br />
              <span className="text-zinc-400">x += v cos(θ) dt, y += v sin(θ) dt</span>
            </p>

            <div className="p-3 rounded bg-zinc-900 border border-zinc-800">
              <div className="font-semibold text-sm">Controls</div>
              <ul className="mt-2 text-sm text-zinc-300 list-disc pl-5">
                <li>W = Start</li>
                <li>S = Stop</li>
                <li>A / D = Steer left / right (hold)</li>
                <li>R = Reset</li>
              </ul>
            </div>
          </div>
        </aside>

        {/* Workbench */}
        <main className="col-span-6 p-4 overflow-hidden">
          <h2 className="text-lg font-semibold mb-2">Workbench</h2>

          <div className="mb-3 p-3 rounded border border-zinc-800 bg-zinc-950">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">Steering (turn rate w)</div>
                <div className="text-xs text-zinc-400">A/D to steer, W start, S stop, R reset</div>
              </div>
              <div className="text-sm text-zinc-300">w = {turnRate.toFixed(2)} rad/s</div>
            </div>

            <input
              className="mt-3 w-full"
              type="range"
              min={-2.5}
              max={2.5}
              step={0.1}
              value={turnRate}
              onChange={(e) => applyTurnRate(Number(e.target.value))}
            />
          </div>

          <div className="h-[calc(100%-2rem-92px)] bg-zinc-900 p-3 rounded border border-zinc-800">
            <RobotSim ref={simRef} />
          </div>
        </main>

        {/* Missions */}
        <aside className="col-span-3 border-l border-zinc-800 p-4 overflow-auto">
          <h2 className="text-lg font-semibold mb-2">Missions</h2>

          {/* Mission 1 */}
          <div className="p-3 rounded bg-zinc-900 border border-zinc-800">
            <div className="flex justify-between text-sm">
              <span>Mission 1</span>
              <span className="text-zinc-400">
                {mission1.status === "not_graded" && "Not graded"}
                {mission1.status === "pass" && "Passed"}
                {mission1.status === "fail" && "Try again"}
              </span>
            </div>
            <div className="text-xs text-zinc-400 mt-2">{mission1.detail}</div>
            <button
              onClick={runMission1Check}
              className="mt-3 w-full px-3 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold"
            >
              Run Check
            </button>
          </div>

          {/* Mission 2 */}
          <div className="mt-3 p-3 rounded bg-zinc-900 border border-zinc-800">
            <div className="flex justify-between text-sm">
              <span>Mission 2</span>
              <span className="text-zinc-400">
                {mission2.status === "not_graded" && "Not graded"}
                {mission2.status === "pass" && "Passed"}
                {mission2.status === "fail" && "Try again"}
              </span>
            </div>
            <div className="text-xs text-zinc-400 mt-2">{mission2.detail}</div>
            <button
              onClick={runMission2Check}
              className="mt-3 w-full px-3 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold"
            >
              Run Check
            </button>
          </div>

          {/* Mission 3 */}
          <div className="mt-3 p-3 rounded bg-zinc-900 border border-zinc-800">
            <div className="flex justify-between text-sm">
              <span>Mission 3</span>
              <span className="text-zinc-400">
                {mission3.status === "not_graded" && "Not graded"}
                {mission3.status === "pass" && "Passed"}
                {mission3.status === "fail" && "Try again"}
              </span>
            </div>
            <div className="text-xs text-zinc-400 mt-2">{mission3.detail}</div>
            <button
              onClick={runMission3Check}
              className="mt-3 w-full px-3 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold"
            >
              Run Check
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
