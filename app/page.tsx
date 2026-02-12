"use client";

import { useMemo, useRef, useState } from "react";
import RobotSim, { type RobotSimHandle } from "./components/RobotSim";

type MissionStatus = "not_graded" | "pass" | "fail";

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export default function Home() {
  const simRef = useRef<RobotSimHandle>(null);

  const startPose = useMemo(() => ({ x: 1, y: 2 }), []);
  const goalDistM = 1.0;

  // Mission states
  const [mission4, setMission4] = useState<{
    status: MissionStatus;
    detail: string;
  }>({
    status: "not_graded",
    detail: "Write a program to move ≥ 1.0m without collision, then Run Check.",
  });

  // Code editor + console
  const [code, setCode] = useState<string>(
    `# Mission 4 example: drive forward ~1.2m then stop
# Format:
#   set <v> <w>     (m/s, rad/s)
#   sleep <seconds>
#   stop
#
set 0.6 0
sleep 2
stop
`
  );
  const [consoleLines, setConsoleLines] = useState<string[]>([
    "Console ready.",
  ]);

  const [programRunning, setProgramRunning] = useState(false);

  // Cancel/stop mechanism
  const runIdRef = useRef(0);

  // Track “was this achieved using code?”
  const [usedCode, setUsedCode] = useState(false);

  const log = (msg: string) => {
    setConsoleLines((prev) => {
      const next = [...prev, msg];
      return next.slice(-12); // keep last 12 lines
    });
  };

  const distFromStart = (x: number, y: number) => {
    const dx = x - startPose.x;
    const dy = y - startPose.y;
    return Math.sqrt(dx * dx + dy * dy);
  };

  const resetAll = () => {
    // cancel running program
    runIdRef.current += 1;
    setProgramRunning(false);
    setUsedCode(false);
    setMission4({
      status: "not_graded",
      detail: "Write a program to move ≥ 1.0m without collision, then Run Check.",
    });
    log("Reset.");
    simRef.current?.reset();
  };

  // ----- Mission 4 grading -----
  const runMission4Check = () => {
    const p = simRef.current?.getPose();
    const hit = simRef.current?.getCollided();

    if (!p || hit === undefined) {
      setMission4({ status: "fail", detail: "Sim not ready." });
      return;
    }

    const dist = distFromStart(p.x, p.y);

    if (!usedCode) {
      setMission4({
        status: "fail",
        detail: "❌ Run your program first (Run Program), then Run Check.",
      });
      return;
    }

    if (hit) {
      setMission4({
        status: "fail",
        detail: "❌ Collision detected. Adjust your program and try again.",
      });
      return;
    }

    if (dist >= goalDistM) {
      setMission4({
        status: "pass",
        detail: `✅ Passed! ${dist.toFixed(2)}m, no collision, driven by code.`,
      });
    } else {
      setMission4({
        status: "fail",
        detail: `❌ Only ${dist.toFixed(2)}m. Increase time or speed.`,
      });
    }
  };

  // ----- Program runner -----
  const stopProgram = () => {
    runIdRef.current += 1;
    setProgramRunning(false);
    simRef.current?.stop();
    log("Program stopped.");
  };

  const runProgram = async () => {
    if (programRunning) return;

    const sim = simRef.current;
    if (!sim) {
      log("Sim not ready.");
      return;
    }

    // start fresh
    const myRunId = runIdRef.current + 1;
    runIdRef.current = myRunId;

    setProgramRunning(true);
    setUsedCode(true);
    setMission4((m) =>
      m.status === "pass"
        ? m
        : {
            status: "not_graded",
            detail: "Program ran. Click Run Check to grade.",
          }
    );

    log("=== Running program ===");

    // Basic safety limits
    const lines = code.split("\n");
    if (lines.length > 120) {
      log("Too many lines (max 120).");
      setProgramRunning(false);
      return;
    }

    const startTime = performance.now();
    const maxRuntimeMs = 12_000; // 12 seconds total runtime cap

    // Optionally reset before run:
    // (keeps it deterministic for newbies)
    sim.reset();

    try {
      for (let i = 0; i < lines.length; i++) {
        // cancellation check
        if (runIdRef.current !== myRunId) return;

        if (performance.now() - startTime > maxRuntimeMs) {
          log("Runtime limit reached. Stopping.");
          sim.stop();
          break;
        }

        const raw = lines[i];
        const line = raw.trim();

        // ignore blanks/comments
        if (!line) continue;
        if (line.startsWith("#")) continue;

        // stop early if collision happened
        if (sim.getCollided()) {
          log("Collision detected. Program halted.");
          sim.stop();
          break;
        }

        // Command: set v w
        // Example: set 0.6 0
        const setMatch = line.match(
          /^set\s+(-?\d+(\.\d+)?)\s+(-?\d+(\.\d+)?)$/i
        );
        if (setMatch) {
          const v = Number(setMatch[1]);
          const w = Number(setMatch[3]);

          // clamp commands to keep it sane
          const vClamped = Math.max(-1.5, Math.min(1.5, v));
          const wClamped = Math.max(-3.0, Math.min(3.0, w));

          sim.setVelocity(vClamped, wClamped);
          log(`set v=${vClamped} w=${wClamped}`);
          continue;
        }

        // Command: sleep t
        // Example: sleep 2
        const sleepMatch = line.match(/^sleep\s+(\d+(\.\d+)?)$/i);
        if (sleepMatch) {
          const sec = Number(sleepMatch[1]);
          const ms = Math.max(0, Math.min(6, sec)) * 1000; // cap each sleep at 6s
          log(`sleep ${ms / 1000}s`);
          // sleep in small chunks so stop works quickly
          const chunk = 100;
          let waited = 0;
          while (waited < ms) {
            if (runIdRef.current !== myRunId) return;
            if (sim.getCollided()) break;
            await sleep(chunk);
            waited += chunk;
          }
          continue;
        }

        // Command: stop
        if (/^stop$/i.test(line)) {
          sim.stop();
          log("stop");
          continue;
        }

        // Unknown command
        log(`Line ${i + 1}: Unknown command: "${line}"`);
      }
    } finally {
      // ensure robot is stopped at end
      sim.stop();
      if (runIdRef.current === myRunId) {
        log("=== Program complete ===");
        setProgramRunning(false);
      }
    }
  };

  return (
    <div className="h-screen w-screen bg-zinc-950 text-zinc-100">
      {/* Top bar */}
      <div className="h-12 border-b border-zinc-800 flex items-center px-4">
        <div className="font-semibold">RobotFiddle</div>
        <div className="ml-4 text-sm text-zinc-400">Mission 4: Code Runner</div>

        <div className="ml-auto flex gap-2 text-sm">
          <button
            onClick={runProgram}
            disabled={programRunning}
            className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 font-semibold disabled:opacity-50"
          >
            Run Program
          </button>
          <button
            onClick={stopProgram}
            className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700"
          >
            Stop Program
          </button>
          <button
            onClick={resetAll}
            className="px-3 py-1 rounded bg-zinc-800 hover:bg-zinc-700"
          >
            Reset
          </button>
        </div>
      </div>

      {/* 3-pane layout */}
      <div className="h-[calc(100vh-3rem)] grid grid-cols-12">
        {/* Lesson / Instructions */}
        <aside className="col-span-3 border-r border-zinc-800 p-4 overflow-auto">
          <h2 className="text-lg font-semibold mb-2">Mission 4</h2>

          <div className="text-sm text-zinc-300 space-y-3">
            <p>
              Write a program that moves the robot <strong>≥ 1.0m</strong> without
              hitting the obstacle.
            </p>

            <div className="p-3 rounded bg-zinc-900 border border-zinc-800">
              <div className="font-semibold text-sm">Commands</div>
              <ul className="mt-2 text-sm text-zinc-300 list-disc pl-5">
                <li>
                  <code className="text-zinc-200">set v w</code> (m/s, rad/s)
                </li>
                <li>
                  <code className="text-zinc-200">sleep t</code> (seconds)
                </li>
                <li>
                  <code className="text-zinc-200">stop</code>
                </li>
                <li>
                  <code className="text-zinc-200"># comment</code>
                </li>
              </ul>
            </div>

            <div className="text-xs text-zinc-400">
              Tip: If you collide, reduce speed or steer (nonzero w) before the box.
            </div>
          </div>
        </aside>

        {/* Workbench */}
        <main className="col-span-6 p-4 overflow-hidden">
          <h2 className="text-lg font-semibold mb-2">Workbench</h2>

          <div className="grid grid-rows-[220px_1fr] gap-3 h-[calc(100%-2rem)]">
            {/* Code editor */}
            <div className="rounded border border-zinc-800 bg-zinc-900 p-3 overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <div className="text-sm font-semibold">Program</div>
                <div className="text-xs text-zinc-400">
                  {programRunning ? "Running..." : usedCode ? "Program loaded" : "Not run yet"}
                </div>
              </div>

              <textarea
                value={code}
                onChange={(e) => setCode(e.target.value)}
                spellCheck={false}
                className="w-full h-[170px] resize-none rounded bg-zinc-950 border border-zinc-800 p-2 font-mono text-xs text-zinc-100"
              />
            </div>

            {/* Sim */}
            <div className="rounded border border-zinc-800 bg-zinc-900 p-3 overflow-hidden">
              <RobotSim ref={simRef} />
            </div>
          </div>
        </main>

        {/* Missions / Console */}
        <aside className="col-span-3 border-l border-zinc-800 p-4 overflow-auto">
          <h2 className="text-lg font-semibold mb-2">Missions</h2>

          {/* Mission 4 */}
          <div className="p-3 rounded bg-zinc-900 border border-zinc-800">
            <div className="flex justify-between text-sm">
              <span>Mission 4</span>
              <span className="text-zinc-400">
                {mission4.status === "not_graded" && "Not graded"}
                {mission4.status === "pass" && "Passed"}
                {mission4.status === "fail" && "Try again"}
              </span>
            </div>

            <div className="text-xs text-zinc-400 mt-2">{mission4.detail}</div>

            <button
              onClick={runMission4Check}
              className="mt-3 w-full px-3 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold"
            >
              Run Check
            </button>
          </div>

          {/* Console */}
          <div className="mt-3 p-3 rounded bg-zinc-900 border border-zinc-800">
            <div className="text-sm font-semibold mb-2">Console</div>
            <div className="rounded bg-zinc-950 border border-zinc-800 p-2 font-mono text-xs text-zinc-200 space-y-1">
              {consoleLines.map((l, idx) => (
                <div key={idx}>{l}</div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}