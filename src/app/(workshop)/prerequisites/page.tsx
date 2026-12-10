import Link from "next/link";
import PageTemplate from "@/components/PageTemplate";
import LessonSection from "@/components/lesson/LessonSection";
import { MarginNote, ProseBlock, Split } from "@/components/lesson/Prose";
import GlossaryTerm from "@/components/GlossaryTerm";
import Box from "@/components/Box";
import { lessonMetadata } from "@/lib/lessonMetadata";

export const metadata = lessonMetadata("/prerequisites");

const linkStyle = "text-[var(--accent)] underline hover:no-underline";

export default function Prerequisites() {
  return (
    <PageTemplate
      title="Prerequisites"
      lede="What to install on your laptop and what to have on the bench."
      needs={[
        <>A laptop you can install software on.</>,
        <>About half an hour, most of it waiting on downloads.</>,
        <>
          The arm or flywheel from <strong>Mechanism CAD</strong>, built and
          wired.
        </>,
      ]}
      time="8 minutes"
    >
      <Split>
        <ProseBlock>
          <p>
            Work through both lists before{" "}
            <Link href="/hardware" className={linkStyle}>
              Hardware Setup
            </Link>
            , the first page that asks you to plug something in. Nothing here is
            hard. It is a long wait on installers.
          </p>
        </ProseBlock>
      </Split>

      <LessonSection id="what-to-install" title="What to install">
        <p>
          Install these five programs, in any order. Do not install Java on its
          own, because WPILib brings the version this workshop runs on.
        </p>
        <ol className="ml-5 list-decimal space-y-3">
          <li>
            <a
              href="https://github.com/wpilibsuite/allwpilib/releases/tag/v2027.0.0-alpha-7"
              className={linkStyle}
              target="_blank"
              rel="noopener noreferrer"
            >
              <strong>
                <GlossaryTerm term="wpilib">WPILib</GlossaryTerm> 2027 alpha 7
              </strong>
            </a>
            . Take <code>v2027.0.0-alpha-7</code> from its release page, not the
            install guide. The guide still points at last season, because
            nothing about 2027 is official yet. Alpha 8 is also out, but stay on
            alpha 7. The installer adds its own copy of VS Code and of Java 25.
          </li>
          <li>
            <a
              href="https://github.com/wpilibsuite/FirstDriverStation-Public/releases"
              className={linkStyle}
              target="_blank"
              rel="noopener noreferrer"
            >
              <strong>FRC Driver Station</strong>
            </a>
            . This is the new Driver Station tool, which replaces the old Game
            Tools download.
          </li>
          <li>
            <a
              href="https://apps.microsoft.com/detail/9NVV4PWDW27Z"
              className={linkStyle}
              target="_blank"
              rel="noopener noreferrer"
            >
              <strong>Phoenix Tuner X</strong>
            </a>
            . From the Microsoft Store, so it keeps itself current. Tuner X
            configures and tunes{" "}
            <GlossaryTerm term="motor controller">TalonFX</GlossaryTerm> and the
            rest of the CTRE hardware, and all of Workshop 1 happens inside it.
          </li>
          <li>
            <a
              href="https://github.com/Mechanical-Advantage/AdvantageScope/releases"
              className={linkStyle}
              target="_blank"
              rel="noopener noreferrer"
            >
              <strong>AdvantageScope</strong>
            </a>
            . It reads robot logs, and Workshop 4 leans on the plots.
          </li>
          <li>
            <a
              href="https://git-scm.com/downloads"
              className={linkStyle}
              target="_blank"
              rel="noopener noreferrer"
            >
              <strong>Git</strong>
            </a>
            . Any current version.
          </li>
        </ol>
      </LessonSection>

      <LessonSection id="the-2027-alpha-stack" title="The 2027 alpha stack">
        <Split>
          <ProseBlock>
            <p>
              This workshop runs on the WPILib{" "}
              <strong>2027 alpha 7 release</strong>, an early test version of
              FRC&apos;s programming tools. It uses <strong>Java 25</strong> and
              runs on <strong>SystemCore</strong>, the robot&apos;s onboard
              computer. The installer in step 1 brought all of it.
            </p>
            <p>
              You build the robot project yourself on{" "}
              <Link href="/project-setup" className={linkStyle}>
                Project Setup
              </Link>
              , with a tool that came with the installer, so there is nothing
              else to download yet. The swerve lessons in Workshops 5 to 7 hand
              you a ready-made project instead.
            </p>
          </ProseBlock>
          <MarginNote label="What alpha means">
            Alpha means an early test version. A method that exists today can be
            renamed before the season starts, so the Java on this site may need
            small changes later.
          </MarginNote>
        </Split>
      </LessonSection>

      <LessonSection id="java-nothing-to-install" title="Java comes later">
        <ProseBlock>
          <p>
            Java is taught later, in{" "}
            <Link href="/java-basics" className={linkStyle}>
              Java Basics
            </Link>{" "}
            in Workshop 2, and robot code starts in Workshop 3. If you have
            never written Java, we recommend Codecademy&apos;s free{" "}
            <a
              href="https://www.codecademy.com/learn/learn-java"
              className={linkStyle}
              target="_blank"
              rel="noopener noreferrer"
            >
              Learn Java
            </a>{" "}
            course. Either way, we explain the code as we go.
          </p>
        </ProseBlock>
      </LessonSection>

      <LessonSection id="the-minimum-to-follow" title="Hardware on the bench">
        <p>
          All of Workshop 1 happens inside Tuner X. It talks to the motor
          through the CANivore, tells it what to do, and graphs what it does.
        </p>
        <p>
          You find each motor and check which way it turns on{" "}
          <Link href="/mechanism-setup" className={linkStyle}>
            Motor Setup
          </Link>
          , then tune it against how it behaves on{" "}
          <Link href="/pid-control" className={linkStyle}>
            PID Tuning
          </Link>
          .
        </p>
        <ul className="ml-5 list-disc space-y-3">
          <li>
            <strong>The assembled mechanism.</strong> The arm or the flywheel
            from{" "}
            <Link href="/mechanism-cad" className={linkStyle}>
              Mechanism CAD
            </Link>
            , built and wired. Its bill of materials is the exact parts list,
            down to the battery cable and the CAN terminating resistor. A
            mechanism off an old robot works too, as long as it runs the
            hardware below.
          </li>
          <li>
            <strong>A Kraken X44.</strong> The motor Tuner X drives. Its TalonFX
            controller sits inside the case, so there is no separate controller
            to wire.
          </li>
          <li>
            <strong>A CANcoder.</strong> The WCP ThroughBore encoder is a
            CANcoder inside, so the code calls it one. It reports the arm&apos;s
            real angle and keeps that angle through a power cycle. The arm build
            uses one; the flywheel build does not.
          </li>
          <li>
            <strong>A CANivore.</strong> Plugs into a USB port and runs the CAN
            bus the motor and encoder sit on. Name yours <code>canivore</code>,
            because the code in Workshop 3 looks for that name.
          </li>
          <li>
            <strong>A charged battery and its cable.</strong> A fresh one gives
            about 12 V. Bench tests on{" "}
            <Link href="/mechanism-setup" className={linkStyle}>
              Motor Setup
            </Link>{" "}
            use only a volt or two, but the motor still needs a real battery
            behind it.
          </li>
        </ul>
        <p>
          You do not need a SystemCore, a radio, or a robot. The whole rig is a
          laptop with a CANivore plugged into it, sitting next to one mechanism
          on a table. Workshop 3 adds an Xbox-style controller, and Workshop 5
          moves to a swerve drivetrain.
        </p>
      </LessonSection>

      <LessonSection id="check-your-work" title="Check your work">
        <p>Open all five programs once before you leave this page.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-note">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--rule)" }}>
                <th className="px-3 py-2 text-left">Program</th>
                <th className="px-3 py-2 text-left">What you should see</th>
              </tr>
            </thead>
            <tbody style={{ color: "var(--tx2)" }}>
              <tr style={{ borderBottom: "1px solid var(--rule-soft)" }}>
                <td className="px-3 py-2">WPILib VS Code</td>
                <td className="px-3 py-2">
                  It opens, and the folder it installed into is named for the
                  2027 alpha.
                </td>
              </tr>
              <tr style={{ borderBottom: "1px solid var(--rule-soft)" }}>
                <td className="px-3 py-2">Driver Station</td>
                <td className="px-3 py-2">
                  It opens with its status lights red. Nothing is connected yet.
                </td>
              </tr>
              <tr style={{ borderBottom: "1px solid var(--rule-soft)" }}>
                <td className="px-3 py-2">Phoenix Tuner X</td>
                <td className="px-3 py-2">
                  It opens and lists no devices. The CANivore is still in a
                  drawer.
                </td>
              </tr>
              <tr style={{ borderBottom: "1px solid var(--rule-soft)" }}>
                <td className="px-3 py-2">AdvantageScope</td>
                <td className="px-3 py-2">
                  It opens to an empty window with no log loaded.
                </td>
              </tr>
              <tr>
                <td className="px-3 py-2">Git</td>
                <td className="px-3 py-2">
                  <code>git --version</code> prints a version in a terminal.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <Box variant="alert-success" title="Ready to start">
          <ul className="ml-5 list-disc space-y-2">
            <li>All five programs open, none of them with an error.</li>
            <li>The mechanism is assembled and on the bench.</li>
            <li>The battery is charged and its cable is on the table.</li>
          </ul>
        </Box>
        <p>
          Next is{" "}
          <Link href="/hardware" className={linkStyle}>
            Hardware Setup
          </Link>
          , where you plug the CANivore in and find every device in Tuner X.
        </p>
      </LessonSection>
    </PageTemplate>
  );
}
