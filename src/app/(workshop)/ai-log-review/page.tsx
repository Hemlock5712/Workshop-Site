import PageTemplate from "@/components/PageTemplate";
import LessonSection from "@/components/lesson/LessonSection";
import FigureGrid from "@/components/lesson/FigureGrid";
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
 * The one Extras & AI lesson. The assistant reads logs through
 * frc-agent-toolkit (github.com/j0n5m1th/frc-agent-toolkit) and never writes
 * robot code or changes gains. It was three lessons until December 2026:
 * AI Tuning Review was cut, and AI Match Review became the last section here,
 * because a match log is the same skill on a file from the robot.
 *
 * Every claim about the toolkit comes from its own docs: `docs/WPILOG.md`,
 * `docs/CHECKS.md`, `docs/SAFETY.md`, `docs/GETTING_STARTED.md`,
 * `docs/SYSTEMCORE.md` and `docs/FAQ.md`. In particular the scan reads loop
 * time only from AdvantageKit topic names and the battery only from
 * conventional names, so on a log from `/conditions-and-logging` both come
 * back unchecked. The lesson teaches that as the point rather than hiding it.
 *
 * Only the `wpilog` server stays on, plus `systemcore` while fetching a match
 * log. The deny rule in `.claude/settings.local.json` makes "no code" a
 * setting on the laptop rather than a request in a prompt.
 *
 * The SSH key install is a terminal step the toolkit will not do from chat
 * for any password but the public default. The page sends the student to the
 * `systemcore-provision` skill for the exact command rather than printing
 * one, because the command depends on where the plugin is installed.
 */
export default function AILogReview() {
  return (
    <PageTemplate
      title="AI Log Review"
      lede="An AI assistant reads your .wpilog and points at the moments worth a look."
      needs={[
        <>
          The <code>.wpilog</code> from <strong>Conditions and Logging</strong>,
          still in your project&apos;s <code>logs</code> folder.
        </>,
        <>A laptop signed in to a mentor&apos;s Claude account.</>,
        <>AdvantageScope, installed from Prerequisites.</>,
      ]}
      time="25 minutes"
    >
      <Split>
        <ProseBlock>
          <p>
            It reads the file and changes nothing. You confirm every lead in
            AdvantageScope before anyone acts on it, and a student who
            understands the code makes the fix.
          </p>
          <p>
            The reason is the event floor. Nobody can debug code between matches
            that nobody on the team understands.
          </p>
        </ProseBlock>
        <MarginNote label="Accounts">
          Anthropic&apos;s terms require Claude users to be 18 or older. A
          mentor installs Claude Code and signs in. Students ask the questions
          and check the answers.
        </MarginNote>
      </Split>

      <LessonSection id="read-never-write" title="Read, never write">
        <p>
          The toolkit is a set of small servers that give Claude Code tools for
          robot data: logs, live NetworkTables, the SystemCore, and CTRE
          devices. Most of them only read. A tool that changes the robot stays
          hidden until someone turns its switch on, and Claude Code asks before
          every call.
        </p>
        <p>
          Every answer the assistant gives is one of three kinds. Ask which kind
          before you act on it.
        </p>
        <FigureGrid
          cols={3}
          items={[
            {
              label: "Fact",
              term: "In the log",
              body: (
                <>
                  A value the log recorded at a time. You can find it in
                  AdvantageScope and read the same number.
                </>
              ),
            },
            {
              label: "Inference",
              term: "Computed from the log",
              body: (
                <>
                  A peak, an average, or a settling time. It is only as good as
                  the topic it was computed from.
                </>
              ),
            },
            {
              label: "Hypothesis",
              term: "A cause",
              body: (
                <>
                  Why it happened. A log records values, not causes, so treat a
                  hypothesis as the next test to run on the robot.
                </>
              ),
            },
          ]}
        />
      </LessonSection>

      <LessonSection id="install" title="Install the toolkit">
        <p>
          Do this in the shop, not at an event. The first run downloads Python
          and its packages, and the assistant needs an internet connection the
          whole time.
        </p>
        <ol className="ml-5 list-decimal space-y-3">
          <li>
            Install <strong>Claude Code</strong>, version 2.1.295 or newer, and{" "}
            <strong>uv</strong>, from the PowerShell command on each install
            page. Then open a new PowerShell window and run{" "}
            <code>uv --version</code>. <strong>You should see:</strong> a
            version number.
          </li>
          <li>
            <code>cd</code> into your robot project, the folder with{" "}
            <code>build.gradle</code> in it, and type <code>claude</code>.
          </li>
          <li>
            Run these two lines in Claude Code, one at a time.
            <div className="mt-2">
              <CodeBlock
                language="text"
                title="Claude Code: add the plugin"
                code={`/plugin marketplace add j0n5m1th/frc-agent-toolkit
/plugin install frc-toolkit@frc-toolkit`}
              />
            </div>
          </li>
          <li>
            Type <code>/mcp</code> and switch off every server except{" "}
            <code>wpilog</code>. <strong>You should see:</strong>{" "}
            <code>wpilog</code> connected. A server marked failed on the first
            start is still building its Python environment, so wait a minute and
            reconnect it.
          </li>
          <li>
            Save this as <code>.claude/settings.local.json</code> in the
            project, then restart Claude Code.
            <div className="mt-2">
              <CodeBlock
                language="json"
                filename=".claude/settings.local.json"
                title="Claude Code may not edit files here"
                code={`{
  "permissions": {
    "deny": ["Edit", "Write"]
  }
}`}
              />
            </div>
          </li>
        </ol>
        <p>
          The deny rule turns &quot;do not change my code&quot; from a request
          in a prompt into a setting on this laptop.
        </p>
      </LessonSection>

      <LessonSection id="ask-about-your-log" title="Ask about your own log">
        <p>
          Start with the log from Conditions and Logging. You already know what
          happened in that run, so you can grade every answer.
        </p>
        <ol className="ml-5 list-decimal space-y-3">
          <li>
            Paste this prompt.
            <div className="mt-2">
              <CodeBlock
                language="text"
                title="Prompt: open the log"
                code={`Open the newest .wpilog in the logs folder. Tell me how long it is,
when the robot was enabled, and which topics it recorded.
Do not change any files.`}
              />
            </div>
            <strong>You should see:</strong> one enabled interval that matches
            when you enabled the OpMode, and your mechanism&apos;s table under{" "}
            <code>NT:/Telemetry</code> with four topics in it.
          </li>
          <li>
            Then ask for a scan.
            <div className="mt-2">
              <CodeBlock
                language="text"
                title="Prompt: scan"
                code={`Scan this log for problems. For each one, give the topic, the time,
and whether it is a fact, an inference or a hypothesis.
Then list what the scan could not check.`}
              />
            </div>
            <strong>You should see:</strong> a short ranked list, and a second
            list of checks it skipped.
          </li>
        </ol>
        <p>
          Read the skipped list as closely as the ranked one. The battery and
          loop-time checks need topic names this course does not log, so expect
          both to come back unchecked. Unchecked does not mean fine.
        </p>
      </LessonSection>

      <LessonSection id="confirm-the-lead" title="Confirm in AdvantageScope">
        <ol className="ml-5 list-decimal space-y-3">
          <li>
            Open the same file in AdvantageScope. Pick one line from either
            answer, and ask the assistant for its exact topic name and time.
          </li>
          <li>
            Plot that topic and move the cursor to that time.{" "}
            <strong>You should see:</strong> the value the assistant reported.
          </li>
        </ol>
        <p>
          The two programs can disagree on the time by a little, because each
          picks its own time zero. Match the shape of the trace first, then the
          number.
        </p>
        <FigureGrid
          cols={3}
          items={[
            {
              label: "Wrong name",
              term: "A topic that is not there",
              body: (
                <>
                  Ask which tool returned it. A name the assistant guessed is
                  not evidence.
                </>
              ),
            },
            {
              label: "Too sure",
              term: "A cause stated as fact",
              body: (
                <>Ask whether it is a fact, an inference, or a hypothesis.</>
              ),
            },
            {
              label: "Silence",
              term: "An empty answer",
              body: (
                <>
                  The log holds no data for that question. It does not mean
                  nothing went wrong.
                </>
              ),
            },
          ]}
        />
      </LessonSection>

      <LessonSection id="between-matches" title="Between matches">
        <Split>
          <ProseBlock>
            <p>
              At an event the log comes off the SystemCore instead of out of
              your project. Run this once in the shop on a practice match before
              you rely on it in the pits.
            </p>
          </ProseBlock>
          <MarginNote label="Rules">
            The toolkit&apos;s authors have not checked whether competition
            rules allow it, and this site has not either. Read the current game
            manual and ask the event&apos;s Q&amp;A first.
          </MarginNote>
        </Split>
        <p>Before the event:</p>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            Know where your internet comes from. The servers run on the laptop,
            but the assistant needs a connection, and venues often have none.
          </li>
          <li>
            Install the SSH key on the SystemCore once. In Claude Code, run{" "}
            <code>/frc-toolkit:systemcore-provision</code> and follow the
            command it gives you at a terminal.
          </li>
          <li>
            Download every log before a SystemCore OS update. The web update
            keeps robot logs only if <strong>Retain Robot Logs</strong> is
            ticked, and it is off by default.
          </li>
        </ul>
        <p>
          After a match, switch on <code>systemcore</code> next to{" "}
          <code>wpilog</code> in <code>/mcp</code>, then paste this prompt.
        </p>
        <CodeBlock
          language="text"
          title="Prompt: fetch and review the match"
          code={`Download the newest log on the Systemcore that is not still being
written. Review it: what happened in one line, what to fix first with
topic, time and how sure you are, what the log cannot tell us, and the
next test to run on the robot. Do not change any files.`}
        />
        <p>
          <strong>You should see:</strong> a log from a few minutes ago and a
          four-part report on it.
        </p>
        <p>
          A gap the log cannot fill is a signal to add to your mechanism&apos;s{" "}
          <code>logTo</code>. Every fix-first item goes through AdvantageScope,
          as above, before the student who owns that code touches it.
        </p>
        <WatchOut>
          Fetch logs in the pits with the robot disabled, never while it is
          queued or on the field. Turn the <code>systemcore</code> server off
          again when you are done.
        </WatchOut>
      </LessonSection>

      <LessonSection id="check-your-work" title="Check your work">
        <p>
          You are done when you have checked one answer against the trace
          yourself, and the project is exactly as you left it.
        </p>
        <Box variant="alert-success" title="You should see">
          <ul className="ml-5 list-disc space-y-2">
            <li>
              The enabled interval the assistant reported, matching the one in
              AdvantageScope.
            </li>
            <li>
              One line from an answer, found at its time in AdvantageScope with
              the same value.
            </li>
            <li>
              A practice-match log pulled off the SystemCore, with a next test
              written down.
            </li>
            <li>
              <code>git status</code> in the project showing no changes from the
              assistant.
            </li>
          </ul>
        </Box>
        <DocumentationButton
          href="https://github.com/j0n5m1th/frc-agent-toolkit"
          title="frc-agent-toolkit on GitHub"
          icon={<BookOpen className="h-5 w-5" />}
        />
      </LessonSection>

      <Quiz
        questions={[
          {
            id: 1,
            question:
              "The assistant says the arm overshot because kP is too high. What kind of claim is the part after because?",
            options: [
              "A fact, because the assistant read it from the log",
              "An inference, because it is a statistic",
              "A hypothesis, because a cause is outside what the log records",
              "A fact, once the assistant has scanned the whole log",
            ],
            correctAnswer: 2,
            explanation:
              "The overshoot itself is in the log. Why it overshot is a cause, and a log records values, not causes. Treat it as the next test: change kP in Tuner X and see whether the overshoot moves.",
          },
          {
            id: 2,
            question:
              "The scan lists the battery check as not checked. What does that tell you?",
            options: [
              "The log has no topic the scan recognizes as the battery",
              "The battery stayed above the brownout voltage",
              "The scan stopped partway through the file",
              "The battery check runs only during a real match",
            ],
            correctAnswer: 0,
            explanation:
              "Not checked is missing data, not a clean result. The scan uses a battery topic only when its name follows a known convention, and the topics from Conditions and Logging do not include one.",
          },
          {
            id: 3,
            question:
              "The assistant reports a current spike at 12.4 seconds. What do you do before acting on it?",
            options: [
              "Ask the assistant whether it is sure",
              "Run the scan a second time and compare",
              "Change the current limit and see whether the spike goes away",
              "Plot that topic in AdvantageScope and read the value at that time yourself",
            ],
            correctAnswer: 3,
            explanation:
              "Asking again gets another answer from the same source. Finding the value in AdvantageScope turns the claim into a fact you checked, and that is the only kind worth changing the robot for.",
          },
          {
            id: 4,
            question: "Why do you download logs before a SystemCore OS update?",
            options: [
              "The update needs the disk space the logs take up",
              "The update keeps robot logs only if Retain Robot Logs is ticked, and it is off by default",
              "Old logs make the update take longer",
              "Logs written by the old image will not open afterward",
            ],
            correctAnswer: 1,
            explanation:
              "The web update replaces the disk image. Unless Retain Robot Logs is ticked, every log on the controller goes with it, including the match you meant to review.",
          },
          {
            id: 5,
            question: "The venue has no internet. What still works?",
            options: [
              "The assistant, from answers it saved earlier",
              "Everything, because the toolkit runs offline",
              "The servers on the laptop, but not the assistant that talks to them",
              "Nothing, because the servers upload logs to read them",
            ],
            correctAnswer: 2,
            explanation:
              "The servers read files and the robot on the local network. The assistant runs remotely and needs its own connection, so plan where it comes from before load-in.",
          },
        ]}
      />
    </PageTemplate>
  );
}
