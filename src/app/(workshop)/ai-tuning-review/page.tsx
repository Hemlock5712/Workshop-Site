import PageTemplate from "@/components/PageTemplate";
import LessonSection from "@/components/lesson/LessonSection";
import CodeBlock from "@/components/CodeBlock";
import Box from "@/components/Box";
import DocumentationButton from "@/components/DocumentationButton";
import { MarginNote, ProseBlock, Split } from "@/components/lesson/Prose";
import Quiz from "@/components/Quiz";
import MechanismSelector from "@/components/lesson/MechanismSelector";
import { M, Mech } from "@/components/lesson/Mechanism";
import { BookOpen } from "lucide-react";

/**
 * Written once, read twice. The topic names are the ones `logTo` writes on
 * `/conditions-and-logging`, and the prompt and the report table fork because
 * an arm is judged on position and a flywheel on velocity. Both are logged as
 * `Measure`s, so the log holds SI units: radians and radians per second.
 *
 * The check is frc-agent-toolkit's `wpilog_mechanism` (see its
 * `docs/CHECKS.md`). It guesses neither topic, counts a step when the target
 * moves more than 5% of its previous value, and calls a step settled once the
 * measurement stays within 5%. Stalls and temperature need velocity and
 * current topics `/conditions-and-logging` does not publish, so they are left out.
 *
 * The assistant measures. Gains still change in Tuner X and reach the code
 * through Generate Code, as on `/motion-magic-code`. The flywheel row points
 * at acceleration only, because MotionMagicVelocityVoltage ignores cruise
 * velocity.
 */
export default function AITuningReview() {
  return (
    <PageTemplate
      title="AI Tuning Review"
      lede="The assistant measures how your last gain change worked, and you choose the next one."
      needs={[
        <>
          The toolkit set up in <strong>AI Log Review</strong>.
        </>,
        <>
          The project from <strong>Motion Magic in Code</strong>, logging the
          mechanism as in <strong>Conditions and Logging</strong>.
        </>,
        <>Tuner X connected to the CANivore.</>,
      ]}
      time="20 minutes"
    >
      <MechanismSelector />

      <Split>
        <ProseBlock>
          <p>
            Gains still change in Tuner X. A log shows how the last change
            worked on the real mechanism.
          </p>
          <p>
            Workshop 1 taught you to read a step response off a plot by eye.
            That still works. The assistant adds numbers you can put side by
            side. It reports how far past the target the <M k="noun" /> went,
            how long it took to settle, and how large the error got.
          </p>
          <p>
            Two runs, one gain apart, with numbers for each, show whether the
            change helped. The assistant measures both. You decide what to
            change.
          </p>
        </ProseBlock>
      </Split>

      <LessonSection id="record-a-run" title="Record a run">
        <ol className="ml-5 list-decimal space-y-3">
          <li>
            Start the program with{" "}
            <strong>WPILib: Hardware Sim Robot Code</strong> and enable the
            OpMode.
          </li>
          <Mech for="arm" as="li">
            Send the arm to one target, let it settle, and send it back. Do that
            three times.
          </Mech>
          <Mech for="flywheel" as="li">
            Spin the flywheel to its target, hold it until it settles, and let
            it coast down. Do that three times.
          </Mech>
          <li>
            Disable, then stop the program, so the end of the file gets written.
          </li>
        </ol>
        <p>
          Three moves give the check three steps to measure. One step can be a
          fluke. Three that agree describe the gains.
        </p>
      </LessonSection>

      <LessonSection id="name-the-signals" title="Name the signals">
        <Split>
          <ProseBlock>
            <p>
              Nothing in a log says which topic is a target and which is a
              measurement, so the check guesses neither. You name both, and they
              must be in the same units.
            </p>
          </ProseBlock>
          <MarginNote label="Steps">
            The check counts a step each time the target moves by more than 5%
            of its last value. A step is settled once the measurement stays
            within 5% of the new target.
          </MarginNote>
        </Split>
        <Mech for="arm">
          <CodeBlock
            language="text"
            title="Prompt: judge the arm"
            code={`Open the newest .wpilog in the logs folder. Judge how well the arm
followed its target. The setpoint is NT:/Telemetry/Arm/TargetPosition
and the measurement is NT:/Telemetry/Arm/Position, both in radians. Report the following error, the
overshoot and settling time of each step, and the largest error with
its time. Do not change any files.`}
          />
        </Mech>
        <Mech for="flywheel">
          <CodeBlock
            language="text"
            title="Prompt: judge the flywheel"
            code={`Open the newest .wpilog in the logs folder. Judge how well the
flywheel followed its target. The setpoint is
NT:/Telemetry/Flywheel/TargetVelocity and the measurement is
NT:/Telemetry/Flywheel/Velocity, both in radians per second.
Report the following error, the overshoot and settling time of each
step, and the largest error with its time. Do not change any files.`}
          />
        </Mech>
        <p>
          <strong>You should see:</strong> three steps, each with an overshoot
          and a settling time, and the two topic names you gave. A report that
          names other topics picked its own, so ask again with yours.
        </p>
      </LessonSection>

      <LessonSection id="read-the-report" title="Read the report">
        <p>
          Each number points at a setting you already know from Workshop 1.
          These are rules of thumb, not a diagnosis. The report measures the
          trace and knows nothing about your gains.
        </p>
        <Mech for="arm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-note">
              <thead>
                <tr style={{ borderBottom: "1px solid var(--rule)" }}>
                  <th className="px-3 py-2 text-left">Report shows</th>
                  <th className="px-3 py-2 text-left">On the plot</th>
                  <th className="px-3 py-2 text-left">Look at</th>
                </tr>
              </thead>
              <tbody style={{ color: "var(--tx2)" }}>
                <tr style={{ borderBottom: "1px solid var(--rule-soft)" }}>
                  <td className="px-3 py-2">Overshoot</td>
                  <td className="px-3 py-2">
                    Position passes the target and comes back.
                  </td>
                  <td className="px-3 py-2">
                    Lower <code>kP</code>, or add <code>kD</code>.
                  </td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--rule-soft)" }}>
                  <td className="px-3 py-2">Steady error</td>
                  <td className="px-3 py-2">
                    Position settles short of the target.
                  </td>
                  <td className="px-3 py-2">
                    <code>kG</code> if the gap changes with angle, otherwise{" "}
                    <code>kP</code>.
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Long settling, no overshoot</td>
                  <td className="px-3 py-2">
                    Position arrives cleanly and slowly.
                  </td>
                  <td className="px-3 py-2">
                    <code>MotionMagicCruiseVelocity</code> and{" "}
                    <code>MotionMagicAcceleration</code>.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </Mech>
        <Mech for="flywheel">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-note">
              <thead>
                <tr style={{ borderBottom: "1px solid var(--rule)" }}>
                  <th className="px-3 py-2 text-left">Report shows</th>
                  <th className="px-3 py-2 text-left">On the plot</th>
                  <th className="px-3 py-2 text-left">Look at</th>
                </tr>
              </thead>
              <tbody style={{ color: "var(--tx2)" }}>
                <tr style={{ borderBottom: "1px solid var(--rule-soft)" }}>
                  <td className="px-3 py-2">Overshoot</td>
                  <td className="px-3 py-2">
                    Speed passes the target and drops back.
                  </td>
                  <td className="px-3 py-2">
                    Lower <code>kP</code>.
                  </td>
                </tr>
                <tr style={{ borderBottom: "1px solid var(--rule-soft)" }}>
                  <td className="px-3 py-2">Steady error</td>
                  <td className="px-3 py-2">
                    Speed holds above or below the target.
                  </td>
                  <td className="px-3 py-2">
                    <code>kV</code> first, then <code>kP</code>.
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2">Long settling, no overshoot</td>
                  <td className="px-3 py-2">
                    Speed climbs cleanly and slowly.
                  </td>
                  <td className="px-3 py-2">
                    <code>MotionMagicAcceleration</code>.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </Mech>
        <p>
          Settling time includes the Motion Magic profile itself. A slow trip
          with no overshoot is usually the profile doing what you told it to,
          and more <code>kP</code> will not make it faster.
        </p>
      </LessonSection>

      <LessonSection id="one-change-two-logs" title="One change, two logs">
        <p>
          Change one value between runs. Change two, and the second log cannot
          tell you which one moved the numbers.
        </p>
        <ol className="ml-5 list-decimal space-y-3">
          <li>
            Add <code>-before</code> to the name of the log you just measured.
          </li>
          <li>
            In Tuner X, change the one value the report pointed at. Generate the
            config and paste it into <M k="file" />, as in{" "}
            <strong>Motion Magic in Code</strong>.
          </li>
          <li>Record the same three moves again.</li>
          <li>
            Paste this prompt.
            <div className="mt-2">
              <CodeBlock
                language="text"
                title="Prompt: compare two runs"
                code={`Run the same check on the -before log and on the newest log, with the
same setpoint and measurement. Put the numbers side by side.
Do not change any files and do not suggest code.`}
              />
            </div>
            <strong>You should see:</strong> the number you aimed at moving the
            way you expected. If it moved the wrong way, put the old value back
            before you try another.
          </li>
        </ol>
      </LessonSection>

      <LessonSection id="check-your-work" title="Check your work">
        <p>
          You are done when two runs, one value apart, tell you whether that
          value helped, and you made every change yourself.
        </p>
        <Box variant="alert-success" title="You should see">
          <ul className="ml-5 list-disc space-y-2">
            <li>A report that names the two topics you gave it.</li>
            <li>
              The largest error in the report, found at its time in
              AdvantageScope.
            </li>
            <li>
              The number you aimed at, moved in the direction you expected
              between the two runs.
            </li>
            <li>
              Every change to the project made by you, in Tuner X and in{" "}
              <M k="file" />.
            </li>
          </ul>
        </Box>
        <DocumentationButton
          href="https://v6.docs.ctr-electronics.com/en/stable/docs/api-reference/device-specific/talonfx/manual-pid-tuning.html"
          title="CTRE: Manual PID tuning"
          icon={<BookOpen className="h-5 w-5" />}
        />
      </LessonSection>

      <Quiz
        questions={[
          {
            id: 1,
            question:
              "Why do you name the setpoint and measurement topics in the prompt?",
            options: [
              "The assistant reads faster with fewer topics",
              "Nothing in a log marks a topic as a target or a measurement",
              "The toolkit can only open two topics at a time",
              "AdvantageScope needs the names to open the file",
            ],
            correctAnswer: 1,
            explanation:
              "A log holds names and values. Which one is the target is something only you know, so the check guesses neither. A report built on topics it picked itself measures something you did not ask about.",
          },
          {
            id: 2,
            question:
              "Every step shows a long settling time and no overshoot. Where do you look first?",
            options: [
              "kP, because it is set too high",
              "The CANcoder offset in Tuner X",
              "Neutral mode, which should be Coast",
              "The Motion Magic settings, which limit how fast the trip can go",
            ],
            correctAnswer: 3,
            explanation:
              "Settling time includes the profile. A clean, slow arrival is the profile running at the speed you set, so the change belongs in the Motion Magic settings, not in a feedback gain.",
          },
          {
            id: 3,
            question:
              "You raise kP and lower kD, then record a run. Overshoot doubled. What did you learn?",
            options: [
              "Not enough to say which change caused it",
              "kP caused it, since more kP adds overshoot",
              "kD caused it, since less damping adds overshoot",
              "Each change caused half of it",
            ],
            correctAnswer: 0,
            explanation:
              "Both changes push overshoot the same way, so the log cannot separate them. Put one back, record again, and the next pair of logs will answer the question.",
          },
          {
            id: 4,
            question: "The assistant suggests a new kP value. What do you do?",
            options: [
              "Paste it into the config and deploy",
              "Ask it to write the config change for you",
              "Treat it as a hypothesis, make the change in Tuner X yourself, and measure a new run",
              "Ignore it, because the assistant cannot read gains",
            ],
            correctAnswer: 2,
            explanation:
              "A suggested gain is a cause the assistant cannot see in the log. Making the change yourself and measuring the next run turns it into something you know.",
          },
        ]}
      />
    </PageTemplate>
  );
}
