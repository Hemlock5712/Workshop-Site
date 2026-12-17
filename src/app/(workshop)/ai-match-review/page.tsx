import PageTemplate from "@/components/PageTemplate";
import LessonSection from "@/components/lesson/LessonSection";
import CodeBlock from "@/components/CodeBlock";
import Box from "@/components/Box";
import DocumentationButton from "@/components/DocumentationButton";
import {
  MarginNote,
  ProseBlock,
  Split,
  WatchOut,
} from "@/components/lesson/Prose";
import Quiz from "@/components/Quiz";
import { BookOpen } from "lucide-react";

/**
 * The between-match loop with frc-agent-toolkit: the `systemcore` server
 * pulls the log, the `wpilib-triage` skill writes the four-part report, and
 * the `wpilib-compare` skill sets one match beside the last.
 *
 * Sources in the toolkit: `docs/SYSTEMCORE.md` (logs need SSH; the web OS
 * update keeps robot logs only if "Retain Robot Logs" is ticked, off by
 * default since image 17), `docs/FAQ.md` (the authors have not checked the
 * competition rules; the servers run locally but the assistant needs its own
 * connection), and the two skills named above.
 *
 * The SSH key install is a terminal step the toolkit will not do from chat
 * for any password but the public default. The page sends the student to the
 * `systemcore-provision` skill for the exact command rather than printing
 * one, because the command depends on where the plugin is installed.
 */
export default function AIMatchReview() {
  return (
    <PageTemplate
      title="AI Match Review"
      lede="Between matches, the assistant pulls the log off the SystemCore and writes a short report."
      needs={[
        <>
          The toolkit set up in <strong>AI Log Review</strong>.
        </>,
        <>
          A robot that logs with <code>DataLogManager</code>, as in{" "}
          <strong>Conditions and Logging</strong>.
        </>,
        <>The current game manual, read with your mentors.</>,
      ]}
      time="15 minutes"
    >
      <Split>
        <ProseBlock>
          <p>
            It can set that report beside the last match. A student who
            understands the code makes the fix.
          </p>
          <p>
            An event is the worst place to learn a tool. Run this whole page in
            the shop on a practice match, at least once, before you rely on it
            in the pits.
          </p>
        </ProseBlock>
        <MarginNote label="Rules">
          The toolkit&apos;s authors have not checked whether competition rules
          allow it, and this site has not either. Read the current game manual
          and ask the event&apos;s Q&amp;A before you use it at an event.
        </MarginNote>
      </Split>

      <LessonSection id="before-the-event" title="Before the event">
        <ul className="ml-5 list-disc space-y-2">
          <li>
            Know where your internet comes from. The servers run on the laptop,
            but the assistant needs a connection, and venues often have none.
          </li>
          <li>
            Run every first-time download in the shop: uv&apos;s Python, the
            plugin, and each server you plan to use.
          </li>
          <li>
            Install the SSH key on the SystemCore once. Logs need it. In Claude
            Code, run <code>/frc-toolkit:systemcore-provision</code> and follow
            the command it gives you at a terminal.
          </li>
          <li>
            Download every log before a SystemCore OS update. The web update
            keeps robot logs only if <strong>Retain Robot Logs</strong> is
            ticked, and it is off by default.
          </li>
        </ul>
      </LessonSection>

      <LessonSection id="get-the-log" title="Get the log">
        <ol className="ml-5 list-decimal space-y-3">
          <li>
            In <code>/mcp</code>, switch on <code>systemcore</code> next to{" "}
            <code>wpilog</code>.
          </li>
          <li>
            Paste this prompt.
            <div className="mt-2">
              <CodeBlock
                language="text"
                title="Prompt: fetch the match"
                code={`List the logs on the Systemcore, newest first. Download the newest
one that is not still being written. Do not change any files.`}
              />
            </div>
            <strong>You should see:</strong> a file from a few minutes ago, the
            match you just played.
          </li>
          <li>
            Approve when Claude Code asks to read the file from the download
            folder, or copy it into the project&apos;s <code>logs</code> folder
            first.
          </li>
        </ol>
        <WatchOut>
          Fetch logs in the pits with the robot disabled, never while it is
          queued or on the field. Turn the <code>systemcore</code> server off
          again when you are done.
        </WatchOut>
      </LessonSection>

      <LessonSection id="the-report" title="The four-part report">
        <CodeBlock
          language="text"
          title="Prompt: review the match"
          code={`Review this match. Tell me what happened in one line, what to fix
first with topic, time and how sure you are, what the log cannot tell
us, and the next test to run on the robot. Do not change any files.`}
        />
        <p>
          Read the last two parts as closely as the first two. A gap the log
          cannot fill is a signal to add, the way Conditions and Logging added
          four. The next test is something to run in the pits, not a code
          change.
        </p>
        <p>
          Every item under fix first goes through AdvantageScope before anyone
          touches the robot, exactly as in AI Log Review. Then the fix goes to
          the student who owns that code.
        </p>
      </LessonSection>

      <LessonSection id="compare-matches" title="Compare with the last match">
        <CodeBlock
          language="text"
          title="Prompt: what changed"
          code={`Open the log from our previous match too. Tell me what differs
between the two: the code version, any tuned values, and the scan
results. Do not change any files.`}
        />
        <p>
          A different code version can explain everything else on the list, so
          the assistant reports it first. After that, treat each difference as a
          lead. One match against one match is two samples, and two samples
          cannot prove a cause.
        </p>
      </LessonSection>

      <LessonSection id="check-your-work" title="Check your work">
        <p>
          You are done when a practice match goes from the robot to a written
          next test without the assistant changing anything.
        </p>
        <Box variant="alert-success" title="You should see">
          <ul className="ml-5 list-disc space-y-2">
            <li>The log from the match you just played, open on the laptop.</li>
            <li>
              A four-part report, with every fix-first item found in
              AdvantageScope.
            </li>
            <li>
              A next test, written down, that a student can run in the pits.
            </li>
            <li>
              <code>git status</code> showing only changes a student made.
            </li>
          </ul>
        </Box>
        <DocumentationButton
          href="https://github.com/j0n5m1th/frc-agent-toolkit/blob/master/docs/SYSTEMCORE.md"
          title="frc-agent-toolkit: the SystemCore server"
          icon={<BookOpen className="h-5 w-5" />}
        />
      </LessonSection>

      <Quiz
        questions={[
          {
            id: 1,
            question: "Why do you download logs before a SystemCore OS update?",
            options: [
              "The update needs the disk space the logs take up",
              "Old logs make the update take longer",
              "The update keeps robot logs only if Retain Robot Logs is ticked, and it is off by default",
              "Logs written by the old image will not open afterward",
            ],
            correctAnswer: 2,
            explanation:
              "The web update replaces the disk image. Unless Retain Robot Logs is ticked, every log on the controller goes with it, including the match you meant to review.",
          },
          {
            id: 2,
            question:
              "The report says the log cannot tell whether the intake motor stalled. What does that point to?",
            options: [
              "A signal to add to the mechanism's logTo, so the next log can answer it",
              "A broken intake motor",
              "A bug in the toolkit",
              "Nothing, because a missing answer means the intake was fine",
            ],
            correctAnswer: 0,
            explanation:
              "The log holds only what the robot recorded. A question it cannot answer is a signal nobody published yet, and logTo is where you add one.",
          },
          {
            id: 3,
            question: "The venue has no internet. What still works?",
            options: [
              "The assistant, from answers it saved earlier",
              "The servers on the laptop, but not the assistant that talks to them",
              "Nothing, because the servers upload logs to read them",
              "Everything, because the toolkit runs offline",
            ],
            correctAnswer: 1,
            explanation:
              "The servers read files and the robot on the local network. The assistant runs remotely and needs its own connection, so plan where it comes from before load-in.",
          },
          {
            id: 4,
            question:
              "Auto worked in practice and missed in the match. The comparison shows a different code version. What first?",
            options: [
              "Replace the battery",
              "Retune the drivetrain gains",
              "Ask the assistant to fix the code",
              "Find out what changed in the code, because that can explain every other difference",
            ],
            correctAnswer: 3,
            explanation:
              "Two runs of different code are not a fair comparison. Settle what changed in the code before reading anything else on the list as a cause.",
          },
        ]}
      />
    </PageTemplate>
  );
}
