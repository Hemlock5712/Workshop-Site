"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Play, RotateCcw } from "lucide-react";

/**
 * What `TagPose.get()` does, drawn from above, for `/align-to-tag`.
 *
 * Owner's request, December 2026: one interactive picture next to "Drive to
 * the spot", in the PID playground's place on that page, so a beginner can
 * see the two steps of `get()` and what happens when the tag is lost.
 *
 * The world is a 4 m patch of carpet in front of tag 26. The tag and the place
 * the robot scores from are where they physically are; the field drawing,
 * which is what Limelight measures from, puts the tag `offset` lower. So
 * every reading the tag gives, `tagSays` and the recorded `spot` alike, is
 * `offset` off the same way, and the robot still ends on the place.
 *
 * The math is real `Pose2d` math, `minus` and `plus` with rotation, so the
 * arrows are the code's transforms and not a picture of them. Every pose here
 * shares one heading error (none), which is why each arrow drawn at one pose
 * can be drawn again, unrotated, at the other.
 *
 * Odometry starts 0.6 m off, as it is after a match of bumping, and slips a
 * little as the wheels turn. With the tag in view that slip never shows, since
 * `goal` is worked out again every picture. With the tag lost it does, which
 * is the page's "the closer the last sighting, the less the wheels guess".
 */

type Pose = { x: number; y: number; t: number };

/** `a.minus(b)`: the move from `b` to `a`, in `b`'s own frame. */
function minus(a: Pose, b: Pose): Pose {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const c = Math.cos(-b.t);
  const s = Math.sin(-b.t);
  return { x: dx * c - dy * s, y: dx * s + dy * c, t: wrap(a.t - b.t) };
}

/** `p.plus(move)`: make `move` starting from `p`, in `p`'s own frame. */
function plus(p: Pose, move: Pose): Pose {
  const c = Math.cos(p.t);
  const s = Math.sin(p.t);
  return {
    x: p.x + move.x * c - move.y * s,
    y: p.y + move.x * s + move.y * c,
    t: wrap(p.t + move.t),
  };
}

function wrap(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

const DEG = Math.PI / 180;

// ── The patch of field, in meters ────────────────────────────────────────

const X0 = 0.35;
const X1 = 4.25;
const Y0 = 1.95;
const Y1 = 4.95;
const S = 100; // SVG units per meter
const W = (X1 - X0) * S;
const H = (Y1 - Y0) * S;
const sx = (x: number) => (x - X0) * S;
const sy = (y: number) => (Y1 - y) * S;

const WALL_X = 4.0;
const TAG_Y = 4.0;
/** Where the robot scores from. The tag's reading here is `spot`. */
const PLACE: Pose = { x: 3.0, y: 4.0, t: 0 };
const START: Pose = { x: 0.95, y: 2.95, t: 30 * DEG };
/** How far odometry is off when the button is pressed. */
const ODOMETRY_OFF = { x: 0.4, y: 0.6 };
/** Wheels read 2% long and 1.5 degrees to the left of the real motion. */
const SLIP_SCALE = 1.02;
const SLIP_ANGLE = 1.5 * DEG;

const ROBOT_HALF = 0.3;

type Stage = "calibrate" | "step1" | "step2" | "drive";
type Camera = "seen" | "lost" | "never";

const STAGES: ReadonlyArray<{ value: Stage; label: string }> = [
  { value: "calibrate", label: "Calibrate" },
  { value: "step1", label: "Step 1" },
  { value: "step2", label: "Step 2" },
  { value: "drive", label: "Drive" },
];

const CAMERAS: ReadonlyArray<{ value: Camera; label: string }> = [
  { value: "seen", label: "Sees tag 26" },
  { value: "lost", label: "Tag lost" },
  { value: "never", label: "Never saw it" },
];

/** Where tag 26 says the robot is: off by the mount, the same way every time. */
function tagReading(truth: Pose, offset: number): Pose {
  return { x: truth.x, y: truth.y - offset, t: truth.t };
}

function goalFrom(odometrySays: Pose, tagSays: Pose, spot: Pose): Pose {
  const robotToSpot = minus(spot, tagSays);
  return plus(odometrySays, robotToSpot);
}

function get(odometrySays: Pose, goal: Pose | null, spot: Pose): Pose {
  if (goal === null) return spot;
  const goalToRobot = minus(odometrySays, goal);
  return plus(spot, goalToRobot);
}

type Sim = {
  truth: Pose;
  odometrySays: Pose;
  goal: Pose | null;
  trail: { x: number; y: number }[];
  done: boolean;
};

function startSim(offset: number, camera: Camera): Sim {
  const spot = tagReading(PLACE, offset);
  const odometrySays = {
    x: START.x + ODOMETRY_OFF.x,
    y: START.y + ODOMETRY_OFF.y,
    t: START.t,
  };
  const goal =
    camera === "never"
      ? null
      : goalFrom(odometrySays, tagReading(START, offset), spot);
  return {
    truth: START,
    odometrySays,
    goal,
    trail: [{ x: START.x, y: START.y }],
    done: camera === "never",
  };
}

const DT = 0.02;

/** One 20 ms loop: look for the tag, ask `get()`, drive toward `spot`. */
function stepSim(sim: Sim, offset: number, camera: Camera): Sim {
  if (sim.done) return sim;
  const spot = tagReading(PLACE, offset);
  let goal = sim.goal;
  if (camera === "seen") {
    goal = goalFrom(sim.odometrySays, tagReading(sim.truth, offset), spot);
  }
  const pose = get(sim.odometrySays, goal, spot);

  // A plain P controller on the pose BLine is handed, standing in for BLine.
  let vx = 2.4 * (spot.x - pose.x);
  let vy = 2.4 * (spot.y - pose.y);
  const speed = Math.hypot(vx, vy);
  if (speed > 1.6) {
    vx *= 1.6 / speed;
    vy *= 1.6 / speed;
  }
  const w = Math.max(-3, Math.min(3, 3.5 * wrap(spot.t - pose.t)));

  const truth = {
    x: sim.truth.x + vx * DT,
    y: sim.truth.y + vy * DT,
    t: wrap(sim.truth.t + w * DT),
  };
  const c = Math.cos(SLIP_ANGLE) * SLIP_SCALE;
  const s = Math.sin(SLIP_ANGLE) * SLIP_SCALE;
  const odometrySays = {
    x: sim.odometrySays.x + (vx * c - vy * s) * DT,
    y: sim.odometrySays.y + (vx * s + vy * c) * DT,
    t: wrap(sim.odometrySays.t + w * DT),
  };

  const done =
    goal === null ||
    (Math.hypot(spot.x - pose.x, spot.y - pose.y) < 0.003 &&
      Math.abs(wrap(spot.t - pose.t)) < 0.003);
  const trail = [...sim.trail, { x: truth.x, y: truth.y }];
  return { truth, odometrySays, goal, trail, done };
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

// ── Drawing ───────────────────────────────────────────────────────────────

const HALO = {
  paintOrder: "stroke",
  stroke: "var(--bg)",
  strokeWidth: 4,
  strokeLinejoin: "round",
} as const;

function Robot({
  pose,
  stroke,
  fill = "none",
  dash,
  width = 2.5,
}: {
  pose: Pose;
  stroke: string;
  fill?: string;
  dash?: string;
  width?: number;
}) {
  const r = ROBOT_HALF * S;
  return (
    <g
      transform={`translate(${sx(pose.x)} ${sy(pose.y)}) rotate(${-pose.t / DEG})`}
    >
      <rect
        x={-r}
        y={-r}
        width={2 * r}
        height={2 * r}
        rx={4}
        fill={fill}
        stroke={stroke}
        strokeWidth={width}
        strokeDasharray={dash}
      />
      {/* The front, where the camera is. */}
      <line
        x1={r - 7}
        y1={-r + 8}
        x2={r - 7}
        y2={r - 8}
        stroke={stroke}
        strokeWidth={width + 1.5}
        strokeLinecap="round"
      />
    </g>
  );
}

/** A pose too small to need a whole robot: a ring with its heading. */
function Marker({
  pose,
  color,
  filled,
}: {
  pose: Pose;
  color: string;
  filled?: boolean;
}) {
  const x = sx(pose.x);
  const y = sy(pose.y);
  return (
    <g>
      <circle
        cx={x}
        cy={y}
        r={8}
        fill={filled ? color : "var(--bg)"}
        stroke={color}
        strokeWidth={2.5}
      />
      <line
        x1={x}
        y1={y}
        x2={x + 18 * Math.cos(pose.t)}
        y2={y - 18 * Math.sin(pose.t)}
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
    </g>
  );
}

function Label({
  at,
  dx,
  dy,
  anchor = "start",
  color = "var(--tx)",
  children,
}: {
  at: { x: number; y: number };
  dx: number;
  dy: number;
  anchor?: "start" | "middle" | "end";
  color?: string;
  children: React.ReactNode;
}) {
  return (
    <text
      x={sx(at.x) + dx}
      y={sy(at.y) + dy}
      textAnchor={anchor}
      fontSize={18}
      fontFamily="var(--font-mono)"
      fill={color}
      style={HALO}
    >
      {children}
    </text>
  );
}

function Arrow({
  from,
  to,
  color,
  marker,
  dash,
}: {
  from: { x: number; y: number };
  to: { x: number; y: number };
  color: string;
  marker: string;
  dash?: string;
}) {
  return (
    <line
      x1={sx(from.x)}
      y1={sy(from.y)}
      x2={sx(to.x)}
      y2={sy(to.y)}
      stroke={color}
      strokeWidth={3}
      strokeDasharray={dash}
      markerEnd={`url(#${marker})`}
    />
  );
}

// ── Controls ──────────────────────────────────────────────────────────────

function Segmented<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset
      className="m-0 inline-flex flex-wrap gap-px border p-0.5 text-meta"
      style={{
        background: "var(--bg2)",
        borderColor: "var(--rule)",
        borderRadius: 3,
      }}
    >
      <legend className="sr-only">{legend}</legend>
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <label
            key={opt.value}
            className="quiz-option inline-flex min-h-11 cursor-pointer items-center px-3 transition-colors sm:min-h-0 sm:py-1.5"
            style={{
              borderRadius: 2,
              background: active ? "var(--accent-soft)" : "transparent",
              color: active ? "var(--tx)" : "var(--tx3)",
            }}
          >
            <input
              type="radio"
              className="quiz-radio"
              name={name}
              value={opt.value}
              checked={active}
              onChange={() => onChange(opt.value)}
            />
            {opt.label}
          </label>
        );
      })}
    </fieldset>
  );
}

const fmt = (p: Pose) =>
  `(${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${Math.round(p.t / DEG)}°)`;

const buttonClass =
  "inline-flex min-h-11 items-center gap-1.5 rounded-md border border-[var(--rule)] bg-[var(--bg)] px-3 text-meta font-medium text-[var(--tx)] transition-colors hover:bg-[var(--rule)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:min-h-0 sm:py-1.5 disabled:opacity-50";

// ── The explainer ─────────────────────────────────────────────────────────

export default function TagPoseExplainer() {
  const uid = useId().replace(/:/g, "");
  const accentHead = `${uid}-accent`;
  const plainHead = `${uid}-plain`;

  const [stage, setStage] = useState<Stage>("calibrate");
  const [offsetCm, setOffsetCm] = useState(15);
  const [camera, setCamera] = useState<Camera>("seen");
  const offset = offsetCm / 100;

  const [sim, setSim] = useState<Sim>(() => startSim(offset, camera));
  const [running, setRunning] = useState(false);
  const reduced = useReducedMotion();

  // The loop reads these through refs, so the camera toggle works mid-drive.
  const simRef = useRef(sim);
  const live = useRef({ offset, camera });
  useEffect(() => {
    live.current = { offset, camera };
  }, [offset, camera]);

  const commit = (s: Sim) => {
    simRef.current = s;
    setSim(s);
  };

  const reset = (off: number, cam: Camera) => {
    setRunning(false);
    commit(startSim(off, cam));
  };

  const run = () => {
    const current = simRef.current;
    const from =
      current.done || current.trail.length > 1
        ? startSim(offset, camera)
        : current;
    if (reduced) {
      let s = from;
      for (let i = 0; i < 1000 && !s.done; i++) s = stepSim(s, offset, camera);
      commit(s);
      return;
    }
    commit(from);
    setRunning(true);
  };

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let last = performance.now();
    let carry = 0;
    const tick = (now: number) => {
      carry += Math.min(0.1, (now - last) / 1000);
      last = now;
      let next = simRef.current;
      while (carry >= DT) {
        next = stepSim(next, live.current.offset, live.current.camera);
        carry -= DT;
      }
      simRef.current = next;
      setSim(next);
      if (next.done) {
        setRunning(false);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running]);

  // A new offset is a new calibration day, so the drive starts over.
  const chooseOffset = (cm: number) => {
    setOffsetCm(cm);
    reset(cm / 100, camera);
  };

  const chooseCamera = (c: Camera) => {
    setCamera(c);
    // "Never" is about the start of the drive, so it cannot happen halfway.
    if (c === "never" || camera === "never") reset(offset, c);
  };

  // ── The static picture for Calibrate and Steps 1 and 2 ──
  const spot = tagReading(PLACE, offset);
  const truth = stage === "drive" ? sim.truth : START;
  const odometrySays =
    stage === "drive"
      ? sim.odometrySays
      : {
          x: START.x + ODOMETRY_OFF.x,
          y: START.y + ODOMETRY_OFF.y,
          t: START.t,
        };
  const tagSays = tagReading(truth, offset);
  const goal =
    stage === "drive" ? sim.goal : goalFrom(odometrySays, tagSays, spot);
  const returned = get(odometrySays, goal, spot);
  const missCm = Math.round(
    Math.hypot(sim.truth.x - PLACE.x, sim.truth.y - PLACE.y) * 100
  );

  const tagSeenNow = stage !== "drive" || camera === "seen";

  let caption: React.ReactNode;
  if (stage === "calibrate") {
    caption =
      offsetCm === 0 ? (
        <>
          The robot is parked where it scores. Tag 26 is exactly where the field
          drawing puts it, so <code>PoseFromTag26</code> reads{" "}
          <code>{fmt(spot)}</code>. Type that in as <code>spot</code>.
        </>
      ) : (
        <>
          The robot is parked where it scores. Tag 26 is mounted{" "}
          {Math.abs(offsetCm)} cm {offsetCm > 0 ? "above" : "below"} where the
          field drawing puts it, so <code>PoseFromTag26</code> reads{" "}
          {Math.abs(offsetCm)} cm off too: <code>{fmt(spot)}</code>. Type that
          in as <code>spot</code>, offset and all.
        </>
      );
  } else if (stage === "step1") {
    caption = (
      <>
        <code>robotToSpot = spot.minus(tagSays)</code> is the arrow from{" "}
        <code>tagSays</code> to <code>spot</code>. Draw the same arrow from{" "}
        <code>odometrySays</code> and it ends at <code>goal</code>: where
        odometry thinks the spot is.
      </>
    );
  } else if (stage === "step2") {
    caption = (
      <>
        <code>goalToRobot = odometrySays.minus(goal)</code> is the arrow from{" "}
        <code>goal</code> back to the robot. Draw it again from{" "}
        <code>spot</code>, and it ends at the pose <code>get()</code> hands
        BLine. While the tag is in view, that is <code>tagSays</code>.
      </>
    );
  } else if (camera === "never") {
    caption = (
      <>
        The camera never saw tag 26, so <code>goal</code> is empty and{" "}
        <code>get()</code> returns <code>spot</code>. BLine thinks the robot is
        already there. Nothing moves.
      </>
    );
  } else if (sim.done) {
    caption = (
      <>
        Stopped {missCm === 0 ? "on" : `${missCm} cm from`} the place it was
        parked on calibration day
        {missCm === 0
          ? ", whatever the tag's offset."
          : ". The wheels slip a little, and with the tag lost nothing corrects them."}
      </>
    );
  } else if (camera === "seen") {
    caption = (
      <>
        The camera sees tag 26, so <code>goal</code> is worked out again every
        picture. Wheel slip never builds up.
      </>
    );
  } else {
    caption = (
      <>
        Tag lost. <code>goal</code> stays where it was last seen, and odometry
        carries the robot the rest of the way.
      </>
    );
  }

  const showSteps = stage === "step1" || stage === "step2";

  return (
    <section
      className="module measure-wide relative"
      style={{ paddingTop: 40 }}
      aria-label="TagPose, step by step"
    >
      <span className="module-tag">TagPose · step through</span>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          legend="Choose a stage"
          name={`${uid}-stage`}
          options={STAGES}
          value={stage}
          onChange={(s) => {
            setStage(s);
            if (s !== "drive") reset(offset, camera);
          }}
        />
      </div>

      {stage === "drive" && (
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <Segmented
            legend="What the camera sees"
            name={`${uid}-camera`}
            options={CAMERAS}
            value={camera}
            onChange={chooseCamera}
          />
          <button
            type="button"
            className={buttonClass}
            onClick={run}
            disabled={running || camera === "never"}
          >
            <Play className="h-3 w-3" aria-hidden />
            Hold X
          </button>
          <button
            type="button"
            className={buttonClass}
            onClick={() => reset(offset, camera)}
            aria-label="Put the robot back at the start"
          >
            <RotateCcw className="h-3 w-3" aria-hidden />
            Reset
          </button>
        </div>
      )}

      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Top view of the carpet in front of tag 26. ${
          stage === "calibrate"
            ? "The robot is parked on the place it scores from."
            : stage === "drive"
              ? "The robot drives toward the place it scores from."
              : "The robot is out on the carpet, with tagSays, odometrySays, goal and spot drawn."
        }`}
        className="block h-auto w-full"
        style={{
          background: "var(--bg)",
          border: "1px solid var(--rule)",
          borderRadius: 3,
        }}
      >
        <defs>
          {[
            [accentHead, "var(--accent)"],
            [plainHead, "var(--tx2)"],
          ].map(([id, color]) => (
            <marker
              key={id}
              id={id}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="4"
              markerHeight="4"
              orient="auto-start-reverse"
            >
              <path d="M0,0 L10,5 L0,10 z" fill={color} />
            </marker>
          ))}
        </defs>

        {/* The wall, the tag where it really is, and where the drawing puts it. */}
        <rect
          x={sx(WALL_X)}
          y={0}
          width={W - sx(WALL_X)}
          height={H}
          fill="var(--bg3)"
        />
        <line
          x1={sx(WALL_X)}
          y1={0}
          x2={sx(WALL_X)}
          y2={H}
          stroke="var(--tx3)"
          strokeWidth={2}
        />
        {offsetCm !== 0 && (
          <rect
            x={sx(WALL_X) - 4}
            y={sy(TAG_Y - offset) - 16}
            width={12}
            height={32}
            fill="none"
            stroke="var(--tx3)"
            strokeWidth={1.5}
            strokeDasharray="3 3"
          />
        )}
        <rect
          x={sx(WALL_X) - 4}
          y={sy(TAG_Y) - 16}
          width={12}
          height={32}
          fill="var(--tx)"
        />
        <text
          x={sx(WALL_X) + 14}
          y={sy(TAG_Y) - 22}
          textAnchor="middle"
          fontSize={18}
          fontWeight={700}
          fontFamily="var(--font-mono)"
          fill="var(--tx)"
          style={HALO}
        >
          26
        </text>
        {stage === "calibrate" && offsetCm !== 0 && (
          <Label
            at={{ x: WALL_X, y: TAG_Y - offset }}
            dx={-10}
            dy={offset > 0 ? 34 : -24}
            anchor="end"
            color="var(--tx3)"
          >
            drawing
          </Label>
        )}

        {/* Where the robot has driven this run. */}
        {stage === "drive" && sim.trail.length > 1 && (
          <polyline
            points={sim.trail.map((p) => `${sx(p.x)},${sy(p.y)}`).join(" ")}
            fill="none"
            stroke="var(--tx3)"
            strokeWidth={1.5}
            strokeDasharray="2 4"
          />
        )}

        {/* The real robot. Nothing in the code ever sees this one. */}
        <Robot
          pose={stage === "calibrate" ? PLACE : truth}
          stroke="var(--tx2)"
          fill="var(--bg3)"
          width={1.5}
        />

        {stage === "calibrate" ? (
          <>
            <Marker pose={spot} color="var(--accent)" filled />
            <Label at={PLACE} dx={0} dy={-42} anchor="middle">
              robot, parked
            </Label>
            <Label
              at={spot}
              dx={-14}
              dy={offset >= 0 ? 26 : -16}
              anchor="end"
              color="var(--accent)"
            >
              spot
            </Label>
          </>
        ) : (
          <>
            {/* Arrows under everything, labels over everything. */}
            {stage === "step1" && goal && (
              <>
                <Arrow
                  from={tagSays}
                  to={spot}
                  color="var(--accent)"
                  marker={accentHead}
                />
                <Arrow
                  from={odometrySays}
                  to={goal}
                  color="var(--accent)"
                  marker={accentHead}
                  dash="8 5"
                />
              </>
            )}
            {stage === "step2" && goal && (
              <>
                <Arrow
                  from={goal}
                  to={odometrySays}
                  color="var(--tx2)"
                  marker={plainHead}
                />
                <Arrow
                  from={spot}
                  to={returned}
                  color="var(--tx2)"
                  marker={plainHead}
                  dash="8 5"
                />
              </>
            )}

            <Robot pose={odometrySays} stroke="var(--tx2)" dash="6 4" />
            {tagSeenNow && <Robot pose={tagSays} stroke="var(--accent)" />}
            <Marker pose={spot} color="var(--accent)" filled />
            {goal && <Marker pose={goal} color="var(--tx)" />}

            <Label
              at={spot}
              dx={0}
              dy={34}
              anchor="middle"
              color="var(--accent)"
            >
              spot
            </Label>
            {goal && (
              <Label at={goal} dx={14} dy={-12}>
                goal
              </Label>
            )}
            {stage !== "drive" && (
              <Label at={odometrySays} dx={0} dy={-46} anchor="middle">
                odometrySays
              </Label>
            )}
            {showSteps && (
              <Label at={tagSays} dx={-30} dy={58} color="var(--accent)">
                {stage === "step2" ? "tagSays = get()" : "tagSays"}
              </Label>
            )}
            {stage === "step1" && (
              <Label
                at={{
                  x: (tagSays.x + spot.x) / 2,
                  y: (tagSays.y + spot.y) / 2,
                }}
                dx={14}
                dy={30}
                color="var(--accent)"
              >
                robotToSpot
              </Label>
            )}
            {stage === "step2" && goal && (
              <Label
                at={goal}
                dx={-14}
                dy={-12}
                anchor="end"
                color="var(--tx2)"
              >
                goalToRobot
              </Label>
            )}

            {stage === "drive" && (
              <Robot
                pose={returned}
                stroke="var(--accent)"
                dash="2 4"
                width={2.5}
              />
            )}
          </>
        )}
      </svg>

      {/* The key, in the same strokes as the picture. */}
      <div
        className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-micro"
        style={{ color: "var(--tx2)" }}
      >
        <KeyItem swatch={<Swatch fill="var(--bg3)" stroke="var(--tx2)" />}>
          robot
        </KeyItem>
        {stage !== "calibrate" && (
          <>
            <KeyItem swatch={<Swatch stroke="var(--accent)" />}>
              tagSays
            </KeyItem>
            <KeyItem swatch={<Swatch stroke="var(--tx2)" dash="4 3" />}>
              odometrySays
            </KeyItem>
            <KeyItem swatch={<Dot color="var(--tx)" />}>goal</KeyItem>
          </>
        )}
        <KeyItem swatch={<Dot color="var(--accent)" filled />}>spot</KeyItem>
        {stage === "drive" && (
          <KeyItem swatch={<Swatch stroke="var(--accent)" dash="2 3" />}>
            get(), handed to BLine
          </KeyItem>
        )}
      </div>

      <p
        className="mt-3 text-note"
        style={{ color: "var(--tx)" }}
        aria-live="polite"
      >
        {caption}
      </p>

      <div className="mt-4 flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor={`${uid}-offset`}
            className="font-mono text-note font-semibold"
            style={{ color: "var(--tx)" }}
          >
            Tag 26 mounted off by
          </label>
          <span className="font-mono text-note tabular-nums">
            {offsetCm} cm
          </span>
        </div>
        <input
          id={`${uid}-offset`}
          type="range"
          min={-25}
          max={25}
          step={1}
          value={offsetCm}
          onChange={(e) => chooseOffset(parseInt(e.target.value, 10))}
          className="pid-slider w-full"
          aria-valuetext={`${offsetCm} centimeters`}
          style={
            {
              ["--slider-fill" as string]: `${((offsetCm + 25) / 50) * 100}%`,
            } as React.CSSProperties
          }
        />
        <span className="text-micro" style={{ color: "var(--tx3)" }}>
          Drawn larger than life. Real tags are off by a few cm.
        </span>
      </div>
    </section>
  );
}

function KeyItem({
  swatch,
  children,
}: {
  swatch: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 font-mono">
      {swatch}
      {children}
    </span>
  );
}

function Swatch({
  stroke,
  fill = "none",
  dash,
}: {
  stroke: string;
  fill?: string;
  dash?: string;
}) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
      <rect
        x="1.5"
        y="1.5"
        width="11"
        height="11"
        rx="1.5"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
        strokeDasharray={dash}
      />
    </svg>
  );
}

function Dot({ color, filled }: { color: string; filled?: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
      <circle
        cx="7"
        cy="7"
        r="4.5"
        fill={filled ? color : "none"}
        stroke={color}
        strokeWidth="1.5"
      />
    </svg>
  );
}
