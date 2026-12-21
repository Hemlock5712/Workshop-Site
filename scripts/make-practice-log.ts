/**
 * Writes the made-up practice match that /ai-log-review links to: a robot
 * .wpilog plus a Driver Station .dslog and .dsevents, with known faults in it.
 *
 *   npx tsx scripts/make-practice-log.ts <output folder>
 *
 * Zip the four files into public/logs/practice-match.zip. The answers are in
 * public/logs/practice-match-answers.txt, kept out of the zip because Claude
 * can read anything in the project's logs folder.
 *
 * WPILOG follows WPILib's published spec. FIRST does not publish the Driver
 * Station format, so .dslog version 4 follows what AdvantageScope reads.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DT = 0.02;
const DURATION = 90;
/** The robot program starts this long before the Driver Station log does. */
const CLOCK_OFFSET = 7.3;
const AUTO = [5, 20] as const;
const TELEOP = [23, 83] as const;
const START = Date.UTC(2026, 11, 21, 17, 0, 0) / 1000;
const NAME = "practice-match";

// Power channels, also written out as the wiring list.
const DRIVE = [0, 1, 2, 3];
const STEER = [4, 5, 6, 7];
const ARM = 10;
const FLYWHEEL = 11;
const INTAKE = 14;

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
    const currents = new Array<number>(24).fill(0);
    if (live) {
      const push = Math.max(0, driveTarget - speed);
      // Fault 1: a full-speed launch and an arm lift land together at 41 s.
      const drive =
        driveTarget === 0 ? 0 : driveTarget === 4 ? 55 : 8 + push * 14;
      for (const c of DRIVE) currents[c] = drive + noise(1.5);
      for (const c of STEER) currents[c] = driveTarget > 0 ? 3 + noise(1) : 0.5;
      currents[ARM] =
        armTarget > 0 ? 6 + Math.min(80, Math.abs(armError) * 55) : 0;
      currents[FLYWHEEL] =
        wheelTarget > 0 ? 45 + (wheelTarget - wheel) * 0.05 + noise(2) : 0;
      // Fault 2: the intake jams at 62 s and its current climbs slowly, until
      // the driver lets go just after the brownout.
      if (intakeOn)
        currents[INTAKE] = t > 60 ? Math.min(115, 15 + (t - 62) * 26) : 15;
    }
    for (let c = 0; c < 24; c++)
      currents[c] = Math.min(127, Math.max(0, currents[c] ?? 0));

    const total = currents.reduce((a, b) => a + b, 0);
    const battery = 12.5 - 0.0165 * total - t * 0.003 + noise(0.02);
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
    const us = Math.round((f.t + CLOCK_OFFSET) * 1e6);
    put("DS:enabled", f.enabled, us);
    put("DS:autonomous", f.auto, us);
    for (const [name, value] of Object.entries(f.signals))
      put(
        `NT:/Telemetry/${name}`,
        typeof value === "number" ? Number(value.toFixed(4)) : value,
        us
      );
  }
  return Buffer.concat(out);
}

/** LabVIEW time: whole seconds since 1904, then a 64-bit fraction. */
function labview(t: number): Buffer {
  const b = Buffer.alloc(16);
  b.writeBigInt64BE(BigInt(START + Math.floor(t) + 2082844800), 0);
  b.writeBigUInt64BE(
    BigInt(Math.floor((t - Math.floor(t)) * 2 ** 32)) << BigInt(32),
    8
  );
  return b;
}
function dsHeader(): Buffer {
  const version = Buffer.alloc(4);
  version.writeInt32BE(4);
  return Buffer.concat([version, labview(0)]);
}

function dslog(frames: Frame[]): Buffer {
  const out = [dsHeader()];
  for (const f of frames) {
    const b = Buffer.alloc(47);
    b.writeUInt8(12, 0); // trip time, half milliseconds
    b.writeInt8(0, 1); // packet loss
    b.writeUInt16BE(Math.round(f.battery * 256), 2);
    b.writeUInt8(70, 4); // CPU, half percent
    // Status bits are active low.
    const teleop = f.enabled && !f.auto;
    let set = 0;
    if (f.brownout) set |= 1 << 7;
    if (teleop) set |= (1 << 5) | (1 << 2);
    if (f.auto) set |= 1 << 1;
    if (!f.enabled) set |= (1 << 3) | 1;
    b.writeUInt8(~set & 0xff, 5);
    b.writeUInt8(80, 6); // CAN use, half percent
    b.writeUInt8(90, 7); // Wi-Fi signal
    b.writeUInt16BE(512, 8); // Wi-Fi bandwidth
    b.writeUInt8(33, 13); // REV power distribution hub
    // Channels 0 to 19: three 10-bit values in each 32-bit word.
    for (let word = 0; word < 7; word++) {
      let bits = 0;
      for (let k = 0; k < 3; k++) {
        const c = word * 3 + k;
        if (c < 20)
          bits += Math.round((f.currents[c] ?? 0) * 8) * 2 ** (k * 10);
      }
      if (word < 6) b.writeUInt32LE(bits, 15 + word * 4);
      else b.writeUIntLE(bits, 15 + word * 4, 3);
    }
    out.push(b);
  }
  return Buffer.concat(out);
}

function dsevents(frames: Frame[]): Buffer {
  const events: [number, string][] = [
    [0.5, "Practice match, made-up data"],
    [AUTO[0], "Autonomous enabled"],
    [TELEOP[0], "Teleop enabled"],
    [TELEOP[1], "Robot disabled"],
  ];
  const out = [dsHeader()];
  for (const [t, message] of events) {
    if (t > frames.length * DT) continue;
    const body = Buffer.from(
      `<TagVersion>1 <time> ${t.toFixed(3)} <message> ${message} `,
      "utf8"
    );
    const size = Buffer.alloc(4);
    size.writeInt32BE(body.length);
    out.push(labview(t), size, body);
  }
  return Buffer.concat(out);
}

const folder = process.argv[2];
if (!folder) throw new Error("Give an output folder.");
mkdirSync(folder, { recursive: true });
const frames = simulate();
writeFileSync(join(folder, `${NAME}.wpilog`), wpilog(frames));
writeFileSync(join(folder, `${NAME}.dslog`), dslog(frames));
writeFileSync(join(folder, `${NAME}.dsevents`), dsevents(frames));
writeFileSync(
  join(folder, `${NAME}-wiring.txt`),
  `Practice match power channels
0 to 3: drive motors
4 to 7: steer motors
${ARM}: arm
${FLYWHEEL}: flywheel
${INTAKE}: intake
All other channels are empty.
`
);
let was = false;
for (const f of frames) {
  if (f.brownout !== was)
    console.log(
      `${f.brownout ? "brownout" : "recovered"} at ${f.t.toFixed(2)} s, ${f.battery.toFixed(2)} V`
    );
  was = f.brownout;
}
