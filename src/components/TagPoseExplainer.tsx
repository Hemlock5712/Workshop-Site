"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { ChevronLeft, ChevronRight, Play, RotateCcw } from "lucide-react";

/**
 * What Align to Tag does, drawn from above, for `/align-to-tag`.
 *
 * Owner's design, December 2026. Two sections, each stepped through one
 * thing at a time, and every pose drawn as a whole robot so a heading shows:
 *
 * - Calibrate: place the robot, read `Drivetrain/Pose`, read
 *   `Vision/limelight/PoseFromTag26`, see that they disagree, type the tag's
 *   answer in as `spot`.
 * - Drive: the two steps of `TagPose.get()`, one transform at a time, then
 *   the path BLine drives, then the drive itself with the tag seen, lost, or
 *   never seen.
 *
 * The world is a 4 m patch of carpet in front of tag 26. The tag and the place
 * the robot scores from are where they physically are; the field drawing,
 * which is what Limelight measures from, puts tag 26 `offset` lower. So every
 * reading from tag 26, `tagSays` and the recorded `spot` alike, is off the
 * same way, and the robot still ends on the place.
 *
 * No numbers are shown for the poses. Limelight measures from the center of
 * the field and `getPose()` from the blue corner, so the two readings can look
 * nothing alike on a dashboard; only their difference, drawn here, matters.
 *
 * The math is real `Pose2d` `minus` and `plus`, with rotation. Every pose in
 * the Drive section shares one heading, so an arrow copied from one pose to
 * another keeps its direction on screen as well as in the robot's frame.
 *
 * Odometry starts 0.6 m off and slips a little as the wheels turn. With the
 * tag in view the slip never shows, because `goal` is worked out again every
 * picture. With the tag lost it does: the page's "the closer the last
 * sighting, the less the wheels guess".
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
const Y1 = 5.0;
const S = 100; // SVG units per meter
const W = (X1 - X0) * S;
const H = (Y1 - Y0) * S;
const sx = (x: number) => (x - X0) * S;
const sy = (y: number) => (Y1 - y) * S;

/**
 * Calibrate looks closer: the poses there are centimeters apart, not meters.
 * Text is sized in SVG units, so it scales by the same factor to read the
 * same size in both views.
 */
const ZOOM_X0 = 1.65;
const ZOOM = (X1 - ZOOM_X0) / (X1 - X0);
const Scale = createContext(1);

const WALL_X = 4.0;
const TAG_Y = 4.0;
/** A second tag on the same wall, to show what pulls the field pose around. */
const OTHER_TAG_Y = 3.2;
/** Where the robot scores from. Tag 26's reading here is `spot`. */
const PLACE: Pose = { x: 3.0, y: 4.0, t: 0 };
/** Where `getPose()` puts the robot on calibration day, pulled by tag 25. */
const FIELD_POSE_OFF: Pose = { x: 0.1, y: 0.14, t: -7 * DEG };
/** Where the robot is when X is pressed. */
const START: Pose = { x: 0.95, y: 2.95, t: 30 * DEG };
/** How far odometry is off when the button is pressed. */
const ODOMETRY_OFF = { x: 0.4, y: 0.6 };
/** Wheels read 2% long and 1.5 degrees to the left of the real motion. */
const SLIP_SCALE = 1.02;
const SLIP_ANGLE = 1.5 * DEG;

const ROBOT_HALF = 0.3;
/** Center to the corner of a turned robot, plus room for a label. */
const LABEL_GAP = 0.48;

type Section = "calibrate" | "drive";
type Camera = "seen" | "lost" | "never";

const SECTIONS: ReadonlyArray<{ value: Section; label: string }> = [
  { value: "calibrate", label: "Calibrate" },
  { value: "drive", label: "Drive" },
];

const CAMERAS: ReadonlyArray<{ value: Camera; label: string }> = [
  { value: "seen", label: "Sees tag 26" },
  { value: "lost", label: "Tag lost" },
  { value: "never", label: "Never saw it" },
];

const CALIBRATE_STEPS = [
  "Place the robot",
  "Read the field pose",
  "Read tag 26",
  "Type in the spot",
] as const;

const DRIVE_STEPS = [
  "Hold X",
  "robotToSpot",
  "goal",
  "goalToRobot",
  "Hand BLine a pose",
  "The path",
  "Drive",
] as const;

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

const START_ODOMETRY: Pose = {
  x: START.x + ODOMETRY_OFF.x,
  y: START.y + ODOMETRY_OFF.y,
  t: START.t,
};

type Sim = {
  truth: Pose;
  odometrySays: Pose;
  goal: Pose | null;
  trail: { x: number; y: number }[];
  done: boolean;
};

function startSim(offset: number, camera: Camera): Sim {
  const spot = tagReading(PLACE, offset);
  const goal =
    camera === "never"
      ? null
      : goalFrom(START_ODOMETRY, tagReading(START, offset), spot);
  return {
    truth: START,
    odometrySays: START_ODOMETRY,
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

/** How each pose is drawn. The key under the picture uses the same table. */
const LOOK = {
  robot: { stroke: "var(--tx2)", fill: "var(--bg3)", dash: undefined },
  field: { stroke: "var(--tx2)", fill: "none", dash: "6 4" },
  tag: { stroke: "var(--accent)", fill: "none", dash: undefined },
  spot: { stroke: "var(--accent)", fill: "var(--accent-soft)", dash: "2 3" },
  goal: { stroke: "var(--tx)", fill: "none", dash: "2 3" },
  bline: { stroke: "var(--accent)", fill: "none", dash: "8 4" },
} as const;
type Look = keyof typeof LOOK;

function Robot({
  pose,
  look,
  faded,
}: {
  pose: Pose;
  look: Look;
  faded?: boolean;
}) {
  const r = ROBOT_HALF * S;
  const { stroke, fill, dash } = LOOK[look];
  const width = look === "robot" ? 1.5 : 2.5;
  return (
    <g
      transform={`translate(${sx(pose.x)} ${sy(pose.y)}) rotate(${-pose.t / DEG})`}
      opacity={faded ? 0.35 : 1}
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

type Side = "above" | "below" | "left" | "right";

/** A label beside a robot-sized pose, clear of its corners. */
function Label({
  at,
  side,
  color = "var(--tx)",
  nudge = 0,
  children,
}: {
  at: { x: number; y: number };
  side: Side;
  color?: string;
  /** Along the side, in SVG units, to step around a neighbour. */
  nudge?: number;
  children: React.ReactNode;
}) {
  const k = useContext(Scale);
  const g = LABEL_GAP * S;
  const x = sx(at.x);
  const y = sy(at.y);
  const place = {
    above: { x: x + nudge, y: y - g + 6 * k, anchor: "middle" },
    below: { x: x + nudge, y: y + g + 6 * k, anchor: "middle" },
    left: { x: x - g + 8, y: y + 6 * k + nudge, anchor: "end" },
    right: { x: x + g - 8, y: y + 6 * k + nudge, anchor: "start" },
  }[side];
  return (
    <text
      x={place.x}
      y={place.y}
      textAnchor={place.anchor as "middle" | "end" | "start"}
      fontSize={18 * k}
      fontFamily="var(--font-mono)"
      fill={color}
      style={{ ...HALO, strokeWidth: 4 * k }}
    >
      {children}
    </text>
  );
}

/** A label at a point, for arrows. */
function TextAt({
  at,
  dx = 0,
  dy = 0,
  anchor = "start",
  color = "var(--tx)",
  children,
}: {
  at: { x: number; y: number };
  dx?: number;
  dy?: number;
  anchor?: "start" | "middle" | "end";
  color?: string;
  children: React.ReactNode;
}) {
  const k = useContext(Scale);
  return (
    <text
      x={sx(at.x) + dx}
      y={sy(at.y) + dy}
      textAnchor={anchor}
      fontSize={18 * k}
      fontFamily="var(--font-mono)"
      fill={color}
      style={{ ...HALO, strokeWidth: 4 * k }}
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
  faded,
  width = 3,
}: {
  from: { x: number; y: number };
  to: { x: number; y: number };
  color: string;
  marker: string;
  dash?: string;
  faded?: boolean;
  width?: number;
}) {
  return (
    <line
      x1={sx(from.x)}
      y1={sy(from.y)}
      x2={sx(to.x)}
      y2={sy(to.y)}
      stroke={color}
      strokeWidth={width}
      strokeDasharray={dash}
      markerEnd={`url(#${marker})`}
      opacity={faded ? 0.3 : 1}
    />
  );
}

function Tag({
  y,
  drawnY,
  id,
}: {
  y: number;
  drawnY: number | null;
  id: string;
}) {
  const k = useContext(Scale);
  return (
    <g>
      {drawnY !== null && (
        <rect
          x={sx(WALL_X) - 4}
          y={sy(drawnY) - 16}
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
        y={sy(y) - 16}
        width={12}
        height={32}
        fill="var(--tx)"
      />
      <text
        x={sx(WALL_X) + 14 * k}
        y={sy(y) - 16 - 6 * k}
        textAnchor="middle"
        fontSize={16 * k}
        fontWeight={700}
        fontFamily="var(--font-mono)"
        fill="var(--tx)"
        style={{ ...HALO, strokeWidth: 4 * k }}
      >
        {id}
      </text>
    </g>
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

const buttonClass =
  "inline-flex min-h-11 items-center gap-1.5 rounded-md border border-[var(--rule)] bg-[var(--bg)] px-3 text-meta font-medium text-[var(--tx)] transition-colors hover:bg-[var(--rule)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:min-h-0 sm:py-1.5 disabled:opacity-40";

// ── The explainer ─────────────────────────────────────────────────────────

export default function TagPoseExplainer() {
  const uid = useId().replace(/:/g, "");
  const accentHead = `${uid}-accent`;
  const plainHead = `${uid}-plain`;

  const [section, setSection] = useState<Section>("calibrate");
  const [step, setStep] = useState(0);
  const [offsetCm, setOffsetCm] = useState(15);
  const [camera, setCamera] = useState<Camera>("seen");
  const offset = offsetCm / 100;

  const [sim, setSim] = useState<Sim>(() => startSim(offset, camera));
  const [running, setRunning] = useState(false);
  const reduced = useReducedMotion();

  // The loop reads these through refs, so the camera toggle works mid-drive.
  const simRef = useRef(sim);
  const live = useRef({ offset, camera, reduced });
  useEffect(() => {
    live.current = { offset, camera, reduced };
  }, [offset, camera, reduced]);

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
      // Reduced motion switched on mid-drive: jump to the end instead of animating.
      if (live.current.reduced) {
        for (let i = 0; i < 1000 && !next.done; i++) {
          next = stepSim(next, live.current.offset, live.current.camera);
        }
        carry = 0;
      }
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

  const steps = section === "calibrate" ? CALIBRATE_STEPS : DRIVE_STEPS;
  const last = steps.length - 1;
  const driving = section === "drive" && step === last;

  const goTo = (sec: Section, n: number) => {
    setSection(sec);
    setStep(n);
    reset(offset, camera);
  };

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

  // ── Calibrate ──
  const fieldPose = plus(PLACE, FIELD_POSE_OFF);
  const spot = tagReading(PLACE, offset);
  const disagreeCm = Math.round(
    Math.hypot(fieldPose.x - spot.x, fieldPose.y - spot.y) * 100
  );
  const disagreeDeg = Math.round(Math.abs(wrap(fieldPose.t - spot.t)) / DEG);

  // ── Drive ──
  const truth = driving ? sim.truth : START;
  const odometrySays = driving ? sim.odometrySays : START_ODOMETRY;
  const tagSays = tagReading(truth, offset);
  const goal = driving ? sim.goal : goalFrom(odometrySays, tagSays, spot);
  const returned = get(odometrySays, goal, spot);
  const missCm = Math.round(
    Math.hypot(sim.truth.x - PLACE.x, sim.truth.y - PLACE.y) * 100
  );
  const tagInView = !driving || camera === "seen";

  const off = Math.abs(offsetCm);
  const mountNote =
    offsetCm === 0
      ? "Tag 26 is exactly where the field drawing puts it."
      : `Tag 26 is mounted ${off} cm ${offsetCm > 0 ? "above" : "below"} where the field drawing puts it, and its answer is ${off} cm off too.`;

  let caption: React.ReactNode;
  if (section === "calibrate") {
    caption = [
      <>
        Disable the robot and push it to exactly where it scores, with the
        camera on tag 26.
      </>,
      <>
        <code>Drivetrain/Pose</code> is where <code>getPose()</code> puts the
        robot: the wheels, corrected by every tag the camera sees. In{" "}
        <code>TagPose</code> this is <code>odometrySays</code>.
      </>,
      <>
        <code>Vision/limelight/PoseFromTag26</code> is where tag 26 alone puts
        the robot. Right now the two disagree by {disagreeCm} cm and{" "}
        {disagreeDeg}°, so steering to this spot on the field pose would stop
        about that far off, and the gap changes as tags come and go. With only
        tag 26 in view they can agree, but tag 25 or any other tag pulls the
        field pose, and vision can only correct it so much. {mountNote}
      </>,
      <>
        Type <code>PoseFromTag26</code> into the binding as <code>spot</code>,
        offset and all. Every later answer from tag 26 is off the same way, so
        the offset cancels.
      </>,
    ][step];
  } else if (!driving) {
    caption = [
      <>
        X is pressed out on the carpet. <code>odometrySays</code> is{" "}
        <code>getPose()</code>, <code>tagSays</code> is tag 26&apos;s answer in
        this picture, and <code>spot</code> is what you typed in.
      </>,
      <>
        <code>robotToSpot = spot.minus(tagSays)</code>: the move from where the
        tag says the robot is to the spot.
      </>,
      <>
        <code>goal = odometrySays.plus(robotToSpot)</code>: the same move, made
        from where odometry says the robot is. <code>goal</code> is the spot by
        odometry, and <code>TagPose</code> remembers it.
      </>,
      <>
        <code>goalToRobot = odometrySays.minus(goal)</code>: how far the robot
        is from <code>goal</code>, by odometry.
      </>,
      <>
        <code>spot.plus(goalToRobot)</code>: the same distance, measured from{" "}
        <code>spot</code>. That is what <code>get()</code> returns. While the
        tag is in view it lands on <code>tagSays</code>.
      </>,
      <>
        BLine drives one straight path to <code>spot</code>, and reads{" "}
        <code>get()</code> every loop as where the robot is.
      </>,
    ][step];
  } else if (camera === "never") {
    caption = (
      <>
        The camera never saw tag 26, so <code>goal</code> is empty and{" "}
        <code>get()</code> returns <code>spot</code>. BLine thinks the robot is
        already there. Nothing moves.
      </>
    );
  } else if (sim.done) {
    caption =
      missCm === 0 ? (
        <>
          Stopped on the place it was parked on calibration day, whatever the
          tag&apos;s offset.
        </>
      ) : (
        <>
          Stopped {missCm} cm from the place it was parked on calibration day.
          The wheels slip a little, and with the tag lost nothing corrects them.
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

  // What the picture holds at this step.
  const cal = section === "calibrate";
  const showField = cal ? step >= 1 : true;
  const showTag = cal ? step >= 2 && step < 3 : tagInView;
  const showSpot = cal ? step >= 3 : true;
  const showGoal = !cal && step >= 2 && goal !== null;

  // The key lists only what is on screen.
  const key: { look: Look; name: string }[] = [
    { look: "robot", name: "robot" },
  ];
  if (showField)
    key.push({
      look: "field",
      name: cal ? "Drivetrain/Pose" : "odometrySays",
    });
  if (showTag)
    key.push({ look: "tag", name: cal ? "PoseFromTag26" : "tagSays" });
  if (showSpot) key.push({ look: "spot", name: "spot" });
  if (showGoal) key.push({ look: "goal", name: "goal" });
  if (!cal && step >= 4) key.push({ look: "bline", name: "get()" });

  const tagLow = spot.y <= PLACE.y;

  return (
    <section
      className="module measure-wide relative"
      style={{ paddingTop: 40 }}
      aria-label="Align to Tag, step by step"
    >
      <span className="module-tag">TagPose · step through</span>

      <div className="mb-3">
        <Segmented
          legend="Choose a section"
          name={`${uid}-section`}
          options={SECTIONS}
          value={section}
          onChange={(s) => goTo(s, 0)}
        />
      </div>

      <div className="mb-2 font-mono text-note font-semibold">
        {step + 1}. {steps[step]}
      </div>

      <Scale.Provider value={cal ? ZOOM : 1}>
        <svg
          viewBox={
            cal ? `${sx(ZOOM_X0)} 0 ${W * ZOOM} ${H * ZOOM}` : `0 0 ${W} ${H}`
          }
          role="img"
          aria-label={`Top view of the carpet in front of tags 26 and 25. Step ${step + 1}: ${steps[step]}.`}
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

          {/* The wall and its two tags. Tag 26's outline is the field drawing. */}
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
          <Tag
            y={TAG_Y}
            drawnY={offsetCm === 0 ? null : TAG_Y - offset}
            id="26"
          />
          <Tag y={OTHER_TAG_Y} drawnY={null} id="25" />

          {cal ? (
            <>
              {showSpot && <Robot pose={spot} look="spot" />}
              {showTag && <Robot pose={spot} look="tag" />}
              {showField && (
                <Robot pose={fieldPose} look="field" faded={step >= 3} />
              )}
              <Robot pose={PLACE} look="robot" faded={step >= 1} />

              <Label at={PLACE} side="left">
                robot
              </Label>
              {showField && (
                <Label at={fieldPose} side="above">
                  Drivetrain/Pose
                </Label>
              )}
              {(showTag || showSpot) && (
                <Label
                  at={tagLow ? spot : PLACE}
                  side="below"
                  color="var(--accent)"
                >
                  {showSpot ? "spot" : "PoseFromTag26"}
                </Label>
              )}
            </>
          ) : (
            <>
              {/* Arrows under the robots. Earlier steps fade back. */}
              {step >= 1 && !driving && (
                <Arrow
                  from={tagSays}
                  to={spot}
                  color="var(--accent)"
                  marker={accentHead}
                  faded={step > 2}
                />
              )}
              {step >= 2 && !driving && goal && (
                <Arrow
                  from={odometrySays}
                  to={goal}
                  color="var(--accent)"
                  marker={accentHead}
                  dash="8 5"
                  faded={step > 2}
                />
              )}
              {step >= 3 && !driving && goal && (
                <Arrow
                  from={goal}
                  to={odometrySays}
                  color="var(--tx2)"
                  marker={plainHead}
                  faded={step > 4}
                />
              )}
              {step >= 4 && !driving && (
                <Arrow
                  from={spot}
                  to={returned}
                  color="var(--tx2)"
                  marker={plainHead}
                  dash="8 5"
                  faded={step > 4}
                />
              )}
              {step === 5 && (
                <Arrow
                  from={returned}
                  to={spot}
                  color="var(--accent)"
                  marker={accentHead}
                  width={5}
                />
              )}
              {driving && sim.trail.length > 1 && (
                <polyline
                  points={sim.trail
                    .map((p) => `${sx(p.x)},${sy(p.y)}`)
                    .join(" ")}
                  fill="none"
                  stroke="var(--tx3)"
                  strokeWidth={1.5}
                  strokeDasharray="2 4"
                />
              )}

              <Robot pose={spot} look="spot" />
              {showGoal && goal && <Robot pose={goal} look="goal" />}
              <Robot pose={truth} look="robot" />
              <Robot pose={odometrySays} look="field" />
              {showTag && <Robot pose={tagSays} look="tag" />}
              {step >= 4 && <Robot pose={returned} look="bline" />}

              {!driving && (
                <>
                  <Label at={spot} side="below" color="var(--accent)">
                    spot
                  </Label>
                  <Label at={odometrySays} side="above">
                    odometrySays
                  </Label>
                  <Label
                    at={tagSays}
                    side="below"
                    color="var(--accent)"
                    nudge={step >= 4 ? 44 : 0}
                  >
                    {step >= 4 ? "tagSays = get()" : "tagSays"}
                  </Label>
                  {showGoal && goal && (
                    <Label at={goal} side="left">
                      goal
                    </Label>
                  )}
                  {step === 1 && (
                    <TextAt
                      at={{
                        x: (tagSays.x + spot.x) / 2,
                        y: (tagSays.y + spot.y) / 2,
                      }}
                      anchor="middle"
                      dy={36}
                      color="var(--accent)"
                    >
                      robotToSpot
                    </TextAt>
                  )}
                  {step === 3 && goal && (
                    <TextAt
                      at={{
                        x: 0.3 * odometrySays.x + 0.7 * goal.x,
                        y: 0.3 * odometrySays.y + 0.7 * goal.y,
                      }}
                      anchor="end"
                      dx={-6}
                      dy={-12}
                      color="var(--tx2)"
                    >
                      goalToRobot
                    </TextAt>
                  )}
                </>
              )}
              {driving && (
                <Label at={spot} side="below" color="var(--accent)">
                  spot
                </Label>
              )}
            </>
          )}
        </svg>
      </Scale.Provider>

      {/* The key, in the same strokes as the picture. */}
      <div
        className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-micro"
        style={{ color: "var(--tx2)" }}
      >
        {key.map((k) => (
          <span
            key={k.look}
            className="inline-flex items-center gap-1.5 font-mono"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
              <rect
                x="1.5"
                y="1.5"
                width="11"
                height="11"
                rx="1.5"
                fill={LOOK[k.look].fill}
                stroke={LOOK[k.look].stroke}
                strokeWidth="1.5"
                strokeDasharray={LOOK[k.look].dash ? "2.5 1.5" : undefined}
              />
            </svg>
            {k.name}
          </span>
        ))}
      </div>

      <p
        className="mt-3 text-note"
        style={{ color: "var(--tx)" }}
        aria-live="polite"
      >
        {caption}
      </p>

      {/* Under the caption, so the reader finishes the step and the next
          arrow is right there. */}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={buttonClass}
            onClick={() =>
              step > 0
                ? goTo(section, step - 1)
                : section === "drive" && goTo("calibrate", 3)
            }
            disabled={section === "calibrate" && step === 0}
            aria-label="Previous step"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
          </button>
          <span
            className="micro tabular-nums"
            aria-live="polite"
            style={{ minWidth: "7ch", textAlign: "center" }}
          >
            {step + 1} of {steps.length}
          </span>
          <button
            type="button"
            className={buttonClass}
            onClick={() =>
              step < last
                ? goTo(section, step + 1)
                : section === "calibrate" && goTo("drive", 0)
            }
            disabled={driving}
            aria-label="Next step"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
        {driving && (
          <>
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
            <Segmented
              legend="What the camera sees"
              name={`${uid}-camera`}
              options={CAMERAS}
              value={camera}
              onChange={chooseCamera}
            />
          </>
        )}
      </div>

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
          min={-20}
          max={20}
          step={1}
          value={offsetCm}
          onChange={(e) => chooseOffset(parseInt(e.target.value, 10))}
          className="pid-slider w-full"
          aria-valuetext={`${offsetCm} centimeters`}
          style={
            {
              ["--slider-fill" as string]: `${((offsetCm + 20) / 40) * 100}%`,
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
