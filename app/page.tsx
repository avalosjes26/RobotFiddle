"use client";

import { useMemo, useRef, useState } from "react";
import RobotSim, { type RobotSimHandle } from "./components/RobotSim";

export default function Home() {
  const simRef = useRef<RobotSimHandle>(null);

  const startPose = useMemo(() => ({ x: 1, y: 2 }), []);

  const [mission1, setMission1] = useState<{
    status: "not_graded" | "pass" | "fail";
    detail: string;
  }>({
    status: "not_graded",
    detail: "Click Run Check after driving.",
  });

  const runMission1Check = () => {
    const p = simRef.current?.getPose();
    if (!p) {
      setMission1({ status: "fail", detail: "Sim not ready." });
      return;
    }

    const dx = p.x - startPose.x;
    const dy = p.y - startPose.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist >= 1.0) {
      setMission1({
        status: "pass",
        detail: `✅ Passed! You moved ${dist.toFixed(2)} meters.`,
      });
    } else {
      setMission1({
        status: "fail",
        detail: `❌ Only ${dist.toFixed(
          2
        )} meters. Move farther and try again.`,
      });
    }
  };

  return (
    <div className="h-screen w-screen bg-zinc-950 text-zinc-100">
      {/* Top bar */}
      <div className="h-12 border-b border-zinc-800 flex items-center px-4">
        <div className="font-semibold">RobotFiddle (MVP)</div>
        <div className="ml-4 text-sm text-zinc-400">
          Lesson 1: Move a robot
        </div>

        <div className="ml-auto flex gap-2 text-sm">
          <button
            onClick={() => simRef.current?.startForward()}
            className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 font-semibold"
          >
            Start
          </button>
          <button
            onClick={() => simRef.current?.stop()}
            className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700"
          >
            Stop
          </button>
          <button
            onClick={() => simRef.current?.reset()}
            className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700"
          >
            Reset
          </button>
        </div>
      </div>

      {/* 3-pane layout */}
      <div className="h-[calc(100vh-3rem)] grid grid-cols-12">
        {/* Lesson */}
        <aside className="col-span-3 border-r border-zinc-800 p-4 overflow-auto">
          <h2 className="text-lg font-semibold mb-2">Lesson</h2>
          <p className="text-zinc-300">
            Drive the robot forward at least <strong>1 meter</strong>.
          </p>
        </aside>

        {/* Workbench */}
        <main className="col-span-6 p-4 overflow-hidden">
          <h2 className="text-lg font-semibold mb-2">Workbench</h2>
          <div className="h-[calc(100%-2rem)] bg-zinc-900 p-3 rounded border border-zinc-800">
            <RobotSim ref={simRef} />
          </div>
        </main>

        {/* Missions */}
        <aside className="col-span-3 border-l border-zinc-800 p-4 overflow-auto">
          <h2 className="text-lg font-semibold mb-2">Missions</h2>

          <div className="p-3 rounded bg-zinc-900 border border-zinc-800">
            <div className="flex justify-between text-sm">
              <span>Mission 1</span>
              <span className="text-zinc-400">
                {mission1.status === "not_graded" && "Not graded"}
                {mission1.status === "pass" && "Passed"}
                {mission1.status === "fail" && "Try again"}
              </span>
            </div>

            <div className="text-xs text-zinc-400 mt-2">
              {mission1.detail}
            </div>

            <button
              onClick={runMission1Check}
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
