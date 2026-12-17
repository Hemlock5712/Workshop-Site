import PageTemplate from "@/components/PageTemplate";
import LessonSection from "@/components/lesson/LessonSection";
import FigureGrid from "@/components/lesson/FigureGrid";
import CodeBlock from "@/components/CodeBlock";
import Box from "@/components/Box";
import DocumentationButton from "@/components/DocumentationButton";
import { MarginNote, ProseBlock, Split } from "@/components/lesson/Prose";
import Quiz from "@/components/Quiz";
import { BookOpen } from "lucide-react";

/**
 * First of the Extras & AI lessons. The assistant reads logs through
 * frc-agent-toolkit (github.com/j0n5m1th/frc-agent-toolkit) and never writes
 * robot code or changes gains. That is the stance of the whole group, set
 * here once and leaned on by `/ai-tuning-review` and `/ai-match-review`.
 *
 * Every claim about the toolkit comes from its own docs: `docs/WPILOG.md`,
 * `docs/CHECKS.md`, `docs/SAFETY.md`, `docs/GETTING_STARTED.md`. In
 * particular the scan reads loop time only from AdvantageKit topic names and
 * the battery only from conventional names, so on a log from `/conditions-
 * and-logging` both come back unchecked. The lesson teaches that as the
 * point rather than hiding it.
 *
 * Only the `wpilog` server stays on. The deny rule in
 * `.claude/settings.local.json` makes "no code" a setting on the laptop
 * rather than a request in a prompt.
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
      time="20 minutes"
    >
      <Split>
        <ProseBlock>
          <p>
            It reads the file and changes nothing. You confirm every lead in
            AdvantageScope before anyone acts on it.
          </p>
          <p>
            Every lesson before this one has you write the code yourself, and
            this one keeps it that way. The assistant here reads logs. It does
            not write robot code, and it does not change gains.
          </p>
          <p>
            The reason is the event floor. Nobody can debug code between matches
            that nobody on the team understands. The person fixing it is always
            someone who did not write it.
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
        <p>
          Only a fact you have found yourself in AdvantageScope is a reason to
          change the robot.
        </p>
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
            <strong>uv</strong>. Each install page has a PowerShell command for
            Windows.
          </li>
          <li>
            Close PowerShell, open a new window, and run{" "}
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
          Each server that is on costs tokens in every session, and one that is
          off costs nothing. The deny rule turns &quot;do not change my
          code&quot; from a request in a prompt into a setting on this laptop.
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
          Read the skipped list as closely as the ranked one. The scan uses a
          battery topic only when its name follows a known convention, and the
          topics from Conditions and Logging do not include one. It reads loop
          time only from AdvantageKit names, which this course does not use. On
          your file, expect both checks to come back unchecked. Unchecked does
          not mean fine.
        </p>
      </LessonSection>

      <LessonSection id="confirm-the-lead" title="Confirm in AdvantageScope">
        <p>
          Pick one line from either answer and find it yourself. This is the
          habit the whole group of lessons is built on.
        </p>
        <ol className="ml-5 list-decimal space-y-3">
          <li>Open the same file in AdvantageScope.</li>
          <li>
            Ask the assistant for the exact topic name and time of the line you
            picked.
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
                  The answer names a topic your tree does not have. Ask which
                  tool returned it. A name the assistant guessed is not
                  evidence.
                </>
              ),
            },
            {
              label: "Too sure",
              term: "A cause stated as fact",
              body: (
                <>
                  The answer says why without saying how it knows. Ask whether
                  it is a fact, an inference, or a hypothesis.
                </>
              ),
            },
            {
              label: "Silence",
              term: "An empty answer",
              body: (
                <>
                  No result means the log holds no data for that question. It
                  does not mean nothing went wrong.
                </>
              ),
            },
          ]}
        />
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
            <li>A list of what the scan could not check.</li>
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
              "Why does this course keep the assistant from writing robot code?",
            options: [
              "Assistants cannot write Commands v3 Java",
              "The toolkit refuses to open Java files",
              "A log server cannot run while code is being edited",
              "Code nobody on the team understands cannot be debugged between matches",
            ],
            correctAnswer: 3,
            explanation:
              "An assistant can write code that looks right. When it fails at an event, the person fixing it has to understand it, and nobody does. Reading logs leaves every change with a student who can explain it.",
          },
          {
            id: 4,
            question:
              "The assistant reports a current spike at 12.4 seconds. What do you do before acting on it?",
            options: [
              "Ask the assistant whether it is sure",
              "Plot that topic in AdvantageScope and read the value at that time yourself",
              "Run the scan a second time and compare",
              "Change the current limit and see whether the spike goes away",
            ],
            correctAnswer: 1,
            explanation:
              "Asking again gets another answer from the same source. Finding the value in AdvantageScope turns the claim into a fact you checked, and that is the only kind worth changing the robot for.",
          },
        ]}
      />
    </PageTemplate>
  );
}
