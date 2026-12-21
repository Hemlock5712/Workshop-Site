/**
 * Single source of truth for lesson order, workshop groups, progress, search,
 * and previous/next navigation.
 */

import type { Route } from "next";

export type LessonSectionId =
  | "main"
  | "workshop1"
  | "workshop2"
  | "workshop3"
  | "workshop4"
  | "workshop5"
  | "workshop6"
  | "workshop7"
  | "extras";

export interface Lesson {
  slug: Route;
  title: string;
  shortLabel?: string;
  section: LessonSectionId;
  /** Side material that can be skipped without breaking the required path. */
  optional?: boolean;
  /**
   * The lesson leans on pose estimation, which changes between the WPILib 2027
   * alpha and beta. The
   * page is reviewed, but a student should know the code will move. Use this
   * for a single lesson; `SectionMeta.apiChanging` covers a whole workshop.
   */
  apiChanging?: boolean;
}

export interface SectionMeta {
  id: LessonSectionId;
  title: string;
  num: string;
  blurb: string;
  /**
   * Set on a workshop built on an API that is about to change, so a student
   * does not learn this season's code without a heads up. The pages stay
   * linked and readable. The string is the reason, shown under the group
   * heading. Clear it when the new API lands and the lessons are updated.
   */
  apiChanging?: string;
}

export const SECTIONS: ReadonlyArray<SectionMeta> = [
  {
    id: "main",
    title: "Getting Started",
    num: "00",
    blurb:
      "What the workshop is, what you need installed, and the CAD for the mechanisms.",
  },
  {
    id: "workshop1",
    title: "Hardware & CTRE",
    num: "01",
    blurb:
      "Set up, identify, test, and tune a motor entirely in Phoenix Tuner X.",
  },
  {
    id: "workshop2",
    title: "Code Foundations",
    num: "02",
    blurb:
      "The Java and the Commands v3 vocabulary a robot program is built out of, before you write any of it.",
  },
  {
    id: "workshop3",
    title: "Robot Programming",
    num: "03",
    blurb:
      "Make the project, write the mechanism and its commands, bind them to a controller, and drive it closed loop.",
  },
  {
    id: "workshop4",
    title: "Routines",
    num: "04",
    blurb:
      "Know when a mechanism has arrived, log it, and write routines that wait on it, for a button and for autonomous.",
  },
  {
    id: "workshop5",
    title: "Swerve",
    num: "05",
    blurb:
      "Learn the parts and the terms, generate TunerConstants, and tune the drive.",
  },
  {
    id: "workshop6",
    title: "Navigation",
    num: "06",
    blurb:
      "Run an autonomous, follow BLine paths, and drive to a pose on the field.",
  },
  {
    id: "workshop7",
    title: "Vision",
    num: "07",
    blurb:
      "Mount a camera, correct odometry with AprilTags, and line up on a tag.",
    apiChanging:
      "The 2027 beta moves 0,0 to field center with red on the left. Reviewed, but these poses will change.",
  },
  // Not a workshop. Side lessons for a team in a situation the bench course
  // does not assume, such as writing code before the robot exists. Each one
  // states its own prerequisites and nothing in Workshops 1 to 7 needs it.
  // The AI lesson teaches an assistant that reads logs and never writes robot
  // code: a fix nobody on the team can explain is a fix nobody can undo at an
  // event.
  {
    id: "extras",
    title: "Extras & AI",
    num: "EX",
    blurb:
      "Side lessons outside the bench course: simulating a mechanism you have not built yet, and an AI assistant that reads your logs and changes nothing.",
  },
];

/**
 * The flat lesson list. Ordering here drives every linear view of the course.
 * Workshop 1 is intentionally code-free; Java begins at Workshop 2, and the
 * first file a student writes by hand is in Workshop 3.
 *
 * Titles are names, not sentences. This list feeds the breadcrumb, the
 * drawer, the search results and the prev/next arrows, and in every one of
 * those places a student is scanning rather than reading. `shortLabel` now
 * exists only for the two titles that still do not fit a drawer row.
 * See `context/lesson-budget.md`.
 */
export const LESSONS: ReadonlyArray<Lesson> = [
  // Getting Started
  {
    slug: "/introduction",
    title: "Workshop Overview",
    section: "main",
  },
  { slug: "/prerequisites", title: "Prerequisites", section: "main" },
  {
    slug: "/mechanism-cad",
    title: "Mechanism CAD",
    section: "main",
    optional: true,
  },

  // Workshop 1: Hardware & CTRE
  { slug: "/hardware", title: "Hardware Setup", section: "workshop1" },
  {
    slug: "/mechanism-setup",
    title: "Motor Setup & CAN IDs",
    shortLabel: "Motor Setup",
    section: "workshop1",
  },
  {
    slug: "/pid-control",
    title: "PID Tuning in Tuner X",
    shortLabel: "PID Tuning",
    section: "workshop1",
  },
  {
    slug: "/motion-magic",
    title: "Motion Magic in Tuner X",
    shortLabel: "Motion Magic",
    section: "workshop1",
  },

  // Workshop 2: Code Foundations
  { slug: "/java-basics", title: "Java Basics", section: "workshop2" },
  {
    slug: "/command-framework",
    title: "The Command Framework",
    shortLabel: "Command Framework",
    section: "workshop2",
  },

  // Workshop 3: Robot Programming. Project Setup opens it rather than closing
  // Workshop 2: making the project is the first thing you do to write code,
  // not the last idea you learn before writing it.
  { slug: "/project-setup", title: "Project Setup", section: "workshop3" },
  {
    slug: "/mechanisms",
    title: "Mechanisms",
    section: "workshop3",
  },
  {
    slug: "/adding-commands",
    title: "Writing Commands",
    section: "workshop3",
  },
  { slug: "/opmodes", title: "OpModes", section: "workshop3" },
  {
    slug: "/running-program",
    title: "Hardware Simulation",
    section: "workshop3",
  },
  // The lesson the chain always had a branch for and never had a page.
  // `mech-3-MotionMagic` is where the gains measured in Workshop 1 finally
  // reach the robot program, so Workshop 3 ends with the mechanism running
  // closed loop rather than with a logging aside.
  {
    slug: "/motion-magic-code",
    title: "Motion Magic in Code",
    shortLabel: "Motion Magic Code",
    section: "workshop3",
  },
  // Workshop 4: Routines. Arrival checks, the log and coroutines are
  // arm-and-flywheel lessons that need nothing but the bench project, and they
  // carry the chain from `mech-3-MotionMagic` through `mech-4-ReadingState` to
  // `mech-5-Coroutines`.
  //
  // They are their own workshop rather than the tail of Robot Programming
  // because Workshop 3 is about making one mechanism work and this is about
  // making several of them cooperate without a driver.
  //
  // November 2026: Finish Conditions and Logging merged. The getters are
  // logged as soon as they are written, so `AtTarget` in the log is the
  // lesson's check, and Coroutines starts with a log already running. Logging
  // used to close the workshop, after the routine it exists to explain.
  {
    slug: "/conditions-and-logging",
    title: "Conditions and Logging",
    section: "workshop4",
  },
  // Coroutines follows because its waits are built out of `isAtTarget()`. It
  // is the only place the course builds a routine: Command Composition was cut
  // in November 2026, because Commands v3 composes with coroutines.
  // `mech-5-Coroutines` writes the Y button, then the same routine in
  // autonomous, where every wait is bounded.
  {
    slug: "/coroutines",
    title: "Coroutines",
    section: "workshop4",
  },

  // Workshop 5: Swerve. Owner's review, November 2026, split the old
  // Swerve & Autonomous and Vision & Navigation into Swerve, Navigation and
  // Vision. How Swerve Works became Swerve Basics (components, then terms),
  // and Swerve Calibration folded into Swerve Drive Tuning.
  {
    slug: "/swerve-basics",
    title: "Swerve Basics",
    section: "workshop5",
  },
  {
    slug: "/swerve-drive-project",
    title: "Swerve Project Generator",
    shortLabel: "Swerve Setup",
    section: "workshop5",
  },
  // Steer gains first, then wheel radius, top speed and the drive loop.
  {
    slug: "/swerve-drive-tuning",
    title: "Swerve Drive Tuning",
    section: "workshop5",
  },
  // Workshop 6: Navigation. Autonomous comes first: it drives a timed routine
  // with no library, so a student has a working auto before BLine adds paths
  // on top of it.
  {
    slug: "/autonomous",
    title: "Autonomous",
    section: "workshop6",
  },
  // Replaced PathPlanner in November 2026; /pathplanner redirects here.
  {
    slug: "/bline",
    title: "BLine Paths",
    section: "workshop6",
    apiChanging: true,
  },
  // November 2026: every on-the-fly drive is a one-waypoint BLine path.
  // Drive to Point aims it at a field pose. Profiled Drive to Point is gone:
  // BLine already profiles, so it had nothing left to teach.
  {
    slug: "/drive-to-point",
    title: "Drive to Point",
    section: "workshop6",
    apiChanging: true,
  },

  // Workshop 7: Vision. Vision is two lessons again, as it was
  // until August 2026: the bench work has no Java in it and the code lesson
  // has no screwdriver in it, and folding them together left one hardware
  // procedure stranded inside a code page.
  {
    slug: "/vision-hardware",
    title: "Vision Hardware",
    section: "workshop7",
  },
  {
    slug: "/vision-implementation",
    title: "Vision",
    section: "workshop7",
  },
  // Align to Tag drives to a spot recorded at one tag, on what that tag says,
  // so it sits after Vision, which it needs.
  { slug: "/align-to-tag", title: "Align to Tag", section: "workshop7" },

  // Extras. Mechanism Simulation is `mech-sim`, one commit on
  // `mech-5-Coroutines`: a physics model per mechanism under Simulate Robot
  // Code, for teams programming before the robot is built.
  {
    slug: "/mechanism-simulation",
    title: "Mechanism Simulation",
    shortLabel: "Mechanism Sim",
    section: "extras",
    optional: true,
  },

  // The AI lesson. The assistant reads logs and never edits the project.
  // AI Tuning Review was cut and AI Match Review folded in, December 2026.
  {
    slug: "/ai-log-review",
    title: "AI Log Review",
    section: "extras",
    optional: true,
  },
];

const SLUG_INDEX: ReadonlyMap<string, number> = new Map(
  LESSONS.map((lesson, index) => [lesson.slug, index])
);

export function findLessonBySlug(slug: string): Lesson | null {
  const index = SLUG_INDEX.get(slug);
  return index === undefined ? null : (LESSONS[index] ?? null);
}

export function getPreviousLesson(slug: string): Lesson | null {
  const index = SLUG_INDEX.get(slug);
  if (index === undefined || index === 0) return null;
  return LESSONS[index - 1] ?? null;
}

export function getNextLesson(slug: string): Lesson | null {
  const index = SLUG_INDEX.get(slug);
  if (index === undefined || index === LESSONS.length - 1) return null;
  return LESSONS[index + 1] ?? null;
}

export function getLessonsBySection(
  section: LessonSectionId
): ReadonlyArray<Lesson> {
  return LESSONS.filter((lesson) => lesson.section === section);
}

export function getSidebarLabel(lesson: Lesson): string {
  return lesson.shortLabel ?? lesson.title;
}

export const LESSON_COUNT = LESSONS.length;

export function getLessonNumber(slug: string): string | null {
  const index = SLUG_INDEX.get(slug);
  return index === undefined ? null : String(index + 1).padStart(2, "0");
}

export function getSectionOf(slug: string): SectionMeta | null {
  const lesson = findLessonBySlug(slug);
  if (!lesson) return null;
  return SECTIONS.find((section) => section.id === lesson.section) ?? null;
}

/**
 * True when a lesson, or the workshop it sits in, is flagged as built on the
 * pose estimation API that is about to change.
 */
export function isApiChanging(slug: string): boolean {
  const lesson = findLessonBySlug(slug);
  if (!lesson) return false;
  return Boolean(lesson.apiChanging || getSectionOf(slug)?.apiChanging);
}

export interface LessonGroup extends SectionMeta {
  lessons: ReadonlyArray<Lesson & { num: string }>;
}

export function getLessonGroups(): ReadonlyArray<LessonGroup> {
  return SECTIONS.map((section) => ({
    ...section,
    lessons: LESSONS.filter((lesson) => lesson.section === section.id).map(
      (lesson) => ({
        ...lesson,
        num: getLessonNumber(lesson.slug) ?? "",
      })
    ),
  }));
}
