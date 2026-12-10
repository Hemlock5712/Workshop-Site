import PageTemplate from "@/components/PageTemplate";
import { ProseBlock, Split } from "@/components/lesson/Prose";
import LessonSection from "@/components/lesson/LessonSection";
import FigureGrid from "@/components/lesson/FigureGrid";
import Box from "@/components/Box";
import Link from "next/link";
import { getLessonGroups } from "@/data/lessons";
import { lessonMetadata } from "@/lib/lessonMetadata";

export const metadata = lessonMetadata("/introduction");

/**
 * The roadmap is read straight off `src/data/lessons.ts`: group number, group
 * title, group blurb, lesson order, lesson numbers, optional flags. There is
 * no local copy of any of it.
 *
 * There used to be a `ROADMAP` const here holding hand-typed headings and
 * blurbs beside the derived lesson lists, which meant `SECTIONS` in
 * `lessons.ts` and this file said two different things about the same five
 * workshops. Add or rename a workshop in `lessons.ts` and this page follows.
 */
const WORKSHOPS = getLessonGroups().filter((group) => group.id !== "main");

/**
 * Counted off `WORKSHOPS`, not off `LESSON_COUNT`. `LESSON_COUNT` is every
 * lesson including the three Getting Started pages, which the roadmap below
 * does not list, so quoting it here printed a total the page then failed to
 * show.
 */
const WORKSHOP_LESSONS = WORKSHOPS.reduce(
  (total, group) => total + group.lessons.length,
  0
);

export default function Introduction() {
  return (
    <PageTemplate
      title="Workshop Overview"
      lede="A written version of Team 5712's programming workshops."
      needs={[
        <>
          Every download on{" "}
          <Link href="/prerequisites" className="underline font-medium">
            Prerequisites
          </Link>
          , done before the first hardware lesson.
        </>,
        <>
          A mechanism to run.{" "}
          <Link href="/mechanism-cad" className="underline font-medium">
            Mechanism CAD
          </Link>{" "}
          has models for two.
        </>,
      ]}
      time="4 minutes"
    >
      <p>
        The course starts with a simple mechanism, a flywheel or an arm, and
        works up to a swerve drive. To keep things simple, it covers CTRE
        mechanisms and swerve drives only.
      </p>

      <Split>
        <ProseBlock>
          <p>
            Nothing here assumes you have written code before. It does assume
            you have a mechanism to run.
          </p>
          <p>
            Team 5712, Hemlock&apos;s Gray Matter, wrote this workshop and still
            teaches it in a room. These pages are the same material in the same
            order, so a team can work through it without us.
          </p>
        </ProseBlock>
      </Split>

      {/* ── hardware is not optional ─────────────────────────────────── */}
      <LessonSection id="the-hardware-is-the-course" title="Required hardware">
        <p>
          You need real hardware for this workshop. Later lessons run your code
          in &quot;hardware simulation,&quot; which sounds fake but is not. Your
          laptop takes the place of the robot&apos;s computer, and everything
          else is real: the motors, the wiring and the arm on the bench.
        </p>

        <p>
          The workshop is written for these exact parts, with no instructions
          for other motor controllers. With different hardware you can still
          learn the ideas, but the code will not work as written.
        </p>
      </LessonSection>

      {/* ── the stack ────────────────────────────────────────────────── */}
      <LessonSection id="what-you-are-learning-exactly" title="The 2027 stack">
        <p>
          WPILib is the set of tools every FRC team uses to program a robot. For
          2027 it brings a new way to write robot code, called Commands v3, and
          that is what this workshop teaches. When you move to a robot, use a
          SystemCore. A roboRIO cannot run Commands v3.
        </p>

        <FigureGrid
          cols={2}
          items={[
            {
              label: "Library",
              term: "WPILib 2027 alpha",
              body: (
                <>
                  Commands v3 and OpModes. Each robot mode is its own class, and
                  each mechanism hands out the commands that drive it.
                </>
              ),
            },
            {
              label: "Language",
              term: "Java 25",
              body: (
                <>
                  Packages start with <code>org.wpilib</code>. An example that
                  says <code>edu.wpi.first</code> was written for an older year.
                </>
              ),
            },
            {
              label: "Controller",
              term: "SystemCore",
              body: (
                <>
                  The board your code deploys to. Setup instructions written for
                  a roboRIO do not apply.
                </>
              ),
            },
            {
              label: "Vendor",
              term: "Phoenix 6 alpha",
              body: (
                <>
                  CTRE&apos;s library. It drives every motor and sensor you
                  touch.
                </>
              ),
            },
          ]}
        />
      </LessonSection>

      {/* ── the road ─────────────────────────────────────────────────── */}
      <LessonSection id="the-road-ahead" title="The road ahead">
        <p>
          Read the pages in order. The workshops build on each other, and each
          one assumes the hardware or the code from the one before it.
        </p>
      </LessonSection>

      {/* ── the check ────────────────────────────────────────────────── */}
      <LessonSection id="check-your-work" title="Check your work">
        <p>
          You won&apos;t be running any code on this page, but you will need to
          gather a few things before moving forward. Make sure you have
          everything in the list below.
        </p>

        <ol className="ml-5 list-decimal space-y-3">
          <li>A mechanism on a bench, powered, with plenty of room to run.</li>
          <li>A laptop you are allowed to install software on.</li>
        </ol>

        <Box variant="alert-success" title="You are ready when">
          <p>
            Both lines above are true, and the hardware is in front of you
            rather than on a purchase order.
          </p>
        </Box>

        <p>
          Next is{" "}
          <Link href="/prerequisites" className="underline font-medium">
            Prerequisites
          </Link>
          , which is every download and account you need before the hardware
          gets plugged in.
        </p>
      </LessonSection>
    </PageTemplate>
  );
}
