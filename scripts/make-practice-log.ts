/**
 * Writes the made-up practice match that /ai-log-review links to: one robot
 * .wpilog with known faults in it.
 *
 *   npx tsx scripts/make-practice-log.ts public/logs/practice-match.wpilog
 *
 * The answers are in public/logs/practice-match-answers.txt, a separate file
 * because Claude can read anything in the project's logs folder. Update them
 * when a number here changes. The file follows WPILib's published WPILOG spec.
 */
import { writeFileSync } from "node:fs";

const DT = 0.02;
const DURATION = 90;
const AUTO = [5, 20] as const;
const TELEOP = [23, 83] as const;

// Which motor each number in Frame.currents belongs to.
const MOTORS = [
  "Drive/FrontLeft",
  "Drive/FrontRight",
  "Drive/BackLeft",
  "Drive/BackRight",
  "Arm",
  "Flywheel",
  "Intake",
];
const DRIVE = [0, 1, 2, 3];
const ARM = 4;
const FLYWHEEL = 5;
const INTAKE = 6;

let seed = 5712;
function noise(size: number): number {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return (seed / 2147483648 - 0.5) * 2 * size;
}
const within = (t: number, from: number, to: number) => t >= from && t < to;

type Value = number | boolean;
interface Frame {
  t: number;
  battery: number;
  brownout: boolean;
  enabled: boolean;
  auto: boolean;
  currents: number[];
  signals: Record<string, Value>;
}

function simulate(): Frame[] {
  const frames: Frame[] = [];
  let arm = 0;
  let wheel = 0;
  let speed = 0;
  let brownout = false;
  let brownoutStart = 0;
  for (let i = 0; i < DURATION / DT; i++) {
    const t = i * DT;
    const auto = within(t, ...AUTO);
    const enabled = auto || within(t, ...TELEOP);
    const live = enabled && !brownout;

    // What the drivers asked for.
    let driveTarget = 0;
    if (within(t, 7, 9) || within(t, 13, 15)) driveTarget = 1.5;
    if (within(t, 26, 30) || within(t, 48, 52)) driveTarget = 2;
    // The driver backs off right after the first brownout.
    if (within(t, 41, 41.3)) driveTarget = 4.5;
    if (within(t, 41.3, 44)) driveTarget = 2;
    if (within(t, 61, 68)) driveTarget = 4;
    let armTarget = 0;
    if (within(t, 10, 13)) armTarget = 1;
    if (within(t, 32, 37)) armTarget = 1.2;
    if (within(t, 41, 46)) armTarget = 1.6;
    const wheelTarget = within(t, 38, 47) || within(t, 58, 70) ? 400 : 0;
    const intakeOn = within(t, 26, 29) || within(t, 62, 65.5);

    // Fault 3: on this one move the arm settles 0.05 rad short.
    const armGoal = within(t, 32, 37) ? armTarget - 0.05 : armTarget;

    const armError = armGoal - arm;
    const currents = new Array<number>(MOTORS.length).fill(0);
    if (live) {
      const push = Math.max(0, driveTarget - speed);
      // Fault 1: a full-speed launch and an arm lift land together at 41 s.
      const drive =
        driveTarget === 0 ? 0 : driveTarget === 4 ? 55 : 8 + push * 14;
      for (const c of DRIVE) currents[c] = drive + noise(1.5);
      currents[ARM] =
        armTarget > 0 ? 6 + Math.min(80, Math.abs(armError) * 55) : 0;
      currents[FLYWHEEL] =
        wheelTarget > 0 ? 45 + (wheelTarget - wheel) * 0.05 + noise(2) : 0;
      // Fault 2: the intake jams at 62 s and its current climbs slowly, until
      // the driver lets go just after the brownout.
      if (intakeOn)
        currents[INTAKE] = t > 60 ? Math.min(115, 15 + (t - 62) * 26) : 15;
    }
    for (let c = 0; c < MOTORS.length; c++)
      currents[c] = Math.max(0, currents[c] ?? 0);

    const total = currents.reduce((a, b) => a + b, 0);
    const battery = 12.5 - 0.0172 * total - t * 0.003 + noise(0.02);
    const wasBrownout = brownout;
    if (battery < 6 && !brownout) {
      brownout = true;
      brownoutStart = t;
    } else if (battery > 7.5 && t - brownoutStart > 0.3) brownout = false;

    if (live) {
      arm += armError * 3 * DT;
      wheel += (wheelTarget - wheel) * 1.5 * DT;
      speed += (driveTarget - speed) * 2 * DT;
    } else {
      wheel *= 1 - 0.3 * DT;
      speed *= 1 - 1.5 * DT;
    }
    frames.push({
      t,
      battery,
      brownout: brownout || wasBrownout,
      enabled,
      auto,
      currents,
      signals: {
        "Arm/Position": arm,
        "Arm/TargetPosition": armTarget,
        "Arm/AtTarget": Math.abs(armTarget - arm) < 0.03,
        "Arm/AppliedVoltage": live ? Math.min(12, armError * 9) : 0,
        "Flywheel/Velocity": wheel,
        "Flywheel/TargetVelocity": wheelTarget,
        "Flywheel/AtTarget": Math.abs(wheelTarget - wheel) < 10,
        "Flywheel/AppliedVoltage": live ? wheelTarget * 0.02 : 0,
        "Drive/Speed": speed,
        "Drive/TargetSpeed": driveTarget,
        "Intake/AppliedVoltage": live && intakeOn ? 8 : 0,
      },
    });
  }
  return frames;
}

function wpilog(frames: Frame[]): Buffer {
  const out: Buffer[] = [];
  const header = Buffer.alloc(12);
  header.write("WPILOG", 0, "ascii");
  header.writeUInt16LE(0x0100, 6);
  out.push(header);
  const record = (id: number, payload: Buffer, us: number) => {
    const head = Buffer.alloc(17);
    head.writeUInt8(0x7f, 0); // 4-byte id, 4-byte size, 8-byte time
    head.writeUInt32LE(id, 1);
    head.writeUInt32LE(payload.length, 5);
    head.writeBigUInt64LE(BigInt(us), 9);
    out.push(head, payload);
  };
  const text = (s: string) => {
    const body = Buffer.from(s, "utf8");
    const size = Buffer.alloc(4);
    size.writeUInt32LE(body.length);
    return Buffer.concat([size, body]);
  };
  const ids = new Map<string, number>();
  const last = new Map<string, Value>();
  const put = (name: string, value: Value, us: number) => {
    let id = ids.get(name);
    if (id === undefined) {
      id = ids.size + 1;
      ids.set(name, id);
      const start = Buffer.alloc(5);
      start.writeUInt32LE(id, 1);
      const type = typeof value === "boolean" ? "boolean" : "double";
      record(0, Buffer.concat([start, text(name), text(type), text("")]), us);
    }
    if (last.get(name) === value) return;
    last.set(name, value);
    const payload = Buffer.alloc(typeof value === "boolean" ? 1 : 8);
    if (typeof value === "boolean") payload.writeUInt8(value ? 1 : 0);
    else payload.writeDoubleLE(value);
    record(id, payload, us);
  };
  for (const f of frames) {
    const us = Math.round(f.t * 1e6);
    put("DS:enabled", f.enabled, us);
    put("DS:autonomous", f.auto, us);
    put("NT:/Telemetry/BatteryVoltage", Number(f.battery.toFixed(3)), us);
    MOTORS.forEach((motor, c) =>
      put(
        `NT:/Telemetry/${motor}/SupplyCurrent`,
        Number((f.currents[c] ?? 0).toFixed(2)),
        us
      )
    );
    for (const [name, value] of Object.entries(f.signals))
      put(
        `NT:/Telemetry/${name}`,
        typeof value === "number" ? Number(value.toFixed(4)) : value,
        us
      );
  }
  return Buffer.concat(out);
}

const file = process.argv[2];
if (!file) throw new Error("Give an output file.");
const frames = simulate();
writeFileSync(file, wpilog(frames));
let was = false;
for (const f of frames) {
  if (f.brownout !== was)
    console.log(
      `${f.brownout ? "brownout" : "recovered"} at ${f.t.toFixed(2)} s, ${f.battery.toFixed(2)} V`
    );
  was = f.brownout;
}
