import PageTemplate from "@/components/PageTemplate";
import LessonSection from "@/components/lesson/LessonSection";
import FigureGrid from "@/components/lesson/FigureGrid";
import CodeBlock from "@/components/CodeBlock";
import Box from "@/components/Box";
import ImageBlock from "@/components/ImageBlock";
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
 * Rewritten the same month to teach rather than configure. The page is built
 * around one idea, that an answer about a log is either something the log
 * recorded or a guess about why, and one worked example of each on the
 * student's own arm. Setup is a short procedure in the middle, not the frame.
 *
 * Setup is the Claude desktop app's Code tab and one prompt, owner's call. The
 * desktop app has no `/plugin` or `/mcp` panel (code.claude.com desktop docs),
 * so Claude runs `claude plugin marketplace add` and `claude plugin install`
 * itself, and the + > Add plugins menu is the fallback. With no `/mcp`, all
 * eleven toolkit servers stay on; the toolkit hides any tool that changes the
 * robot until someone turns it on, so nothing here switches servers off.
 *
 * Every claim about the toolkit comes from its own docs: `docs/WPILOG.md`,
 * `docs/CHECKS.md`, `docs/SAFETY.md`, `docs/GETTING_STARTED.md`,
 * `docs/SYSTEMCORE.md` and `docs/FAQ.md`. In particular the scan reads loop
 * time only from AdvantageKit topic names and the battery only from
 * conventional names, so on a log from `/conditions-and-logging` both come
 * back unchecked. `BatteryVoltage` and `SupplyCurrent` in Between matches are
 * the exact names its power check looks for. The 2027 Driver Station's own log
 * has battery voltage but no motor currents (`docs/LoggingKeys.md` in
 * FirstDriverStation-Public), so the robot code has to log them.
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
      lede="Use an AI assistant to find the moments in a log worth looking at."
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
      <Box
        variant="alert-danger"
        tag="AI and code"
        title="AI code on the robot"
      >
        <p>
          We recommend AI for reading logs, coming up with ideas, and getting
          unstuck. We do not allow code written by AI on the robot unless a
          student has read every line and typed it in by hand.
        </p>
        <p className="mt-3">
          Pasting AI code to make the robot do something advanced is tempting,
          but it bloats the project. In an offseason test, our team built the
          same new features twice. The AI version was about 6,500 lines and the
          hand-written one about 2,000, and both worked the same. At an event,
          nobody could have fixed a bug in those 6,500 lines. Most events we
          attend have no internet, so AI could not have helped either.
        </p>
      </Box>

      <p>
        A log from one short run holds thousands of values. The hard part is
        knowing where to look. An <strong>AI assistant</strong> can read the
        whole file in seconds and point at the few moments that stand out. Each
        of those is a <strong>lead</strong>: a place to look, not an answer.
        This lesson teaches you to tell the difference, because an assistant
        that is wrong sounds exactly as sure as one that is right.
      </p>

      <LessonSection id="fact-or-guess" title="Fact or guess">
        <p>
          The assistant sees what you see in AdvantageScope: topic names, values
          and times, but not the robot. It cannot tell a loose belt from a low
          gain, because both look like the same line on a plot.
        </p>
        <p>
          So most answers mix two things: something the log recorded, which you
          can check, and a guess about why, which the log cannot show. Here is
          one answer about an arm, split in two.
        </p>
        <div className="measure-wide overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-note">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--rule)" }}>
                <th className="px-3 py-2 text-left">The assistant says</th>
                <th className="px-3 py-2 text-left">What it is</th>
                <th className="px-3 py-2 text-left">What you do</th>
              </tr>
            </thead>
            <tbody style={{ color: "var(--tx2)" }}>
              <tr style={{ borderBottom: "1px solid var(--rule-soft)" }}>
                <td className="px-3 py-2">
                  &quot;At 14.2 s, <code>Position</code> stopped 0.05 rad short
                  of <code>TargetPosition</code>.&quot;
                </td>
                <td className="px-3 py-2">Recorded in the log</td>
                <td className="px-3 py-2">
                  Find it in AdvantageScope and read the number yourself.
                </td>
              </tr>
              <tr>
                <td className="px-3 py-2">
                  &quot;This is probably because <code>kG</code> is too
                  low.&quot;
                </td>
                <td className="px-3 py-2">A guess about why</td>
                <td className="px-3 py-2">
                  Treat it as an idea to test on the robot, in Tuner X.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Only the first kind is a reason to touch the robot, and only after you
          have found it yourself.
        </p>
      </LessonSection>

      <LessonSection id="set-up" title="Set up the toolkit">
        <Split>
          <ProseBlock>
            <p>
              The assistant here is Claude Code, inside the Claude desktop app,
              with a free plugin called frc-agent-toolkit that gives it tools
              for opening robot logs. Do this in the shop. The first run
              downloads Python, and the assistant needs internet the whole time.
            </p>
          </ProseBlock>
          <MarginNote label="Accounts">
            Anthropic&apos;s terms require Claude users to be 18 or older. A
            mentor installs the app, signs in, and approves each command Claude
            asks to run. Students ask the questions and check the answers.
          </MarginNote>
        </Split>
        <ol className="ml-5 list-decimal space-y-3">
          <li>
            Download and install the{" "}
            <a
              href="https://claude.com/download"
              className="text-[var(--accent)] underline hover:no-underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              <strong>Claude desktop app</strong>
            </a>
            , for Windows or Mac, and sign in.
          </li>
          <li>
            Click <strong>Code</strong>, the <code>&lt;/&gt;</code> button in
            the top right corner. The regular chat cannot open a project.
            <ImageBlock
              src="/images/ai-log-review/code-tab.png"
              maxWidth={420}
              alt="Screenshot of the Claude desktop app's top bar with the Code button, a less-than slash greater-than icon in the top right corner, circled in red."
              caption="The Code button sits next to the chat button in the top right."
            />
          </li>
          <li>
            Click the folder menu under the prompt box and open your robot
            project, the folder with <code>build.gradle</code> in it.
            <ImageBlock
              src="/images/ai-log-review/folder-menu.png"
              alt="Screenshot of the Code tab's prompt box with the folder menu under it circled in red. The menu shows the open folder's name."
              caption="The folder menu shows the open folder. Yours shows your robot project."
            />
          </li>
          <li>
            Paste this prompt, and approve each command it asks to run.
            <div className="mt-2">
              <CodeBlock
                language="text"
                title="Prompt: set up"
                code={`Set this project up for reading robot logs with frc-agent-toolkit.
1. Install uv if "uv --version" does not work.
2. Run "claude plugin marketplace add j0n5m1th/frc-agent-toolkit",
   then "claude plugin install frc-toolkit@frc-toolkit".
3. Create .claude/settings.local.json with this, keeping anything
   already in the file: {"permissions": {"deny": ["Edit", "Write"]}}
4. Tell me what worked and what failed.`}
              />
            </div>
            <strong>You should see:</strong> uv, the plugin, and the settings
            file all reported as done.
          </li>
          <li>
            Start a new session in the same folder, so the plugin and the
            settings file load. The first start can take a minute.
          </li>
        </ol>
        <p>
          If Claude cannot install the plugin, click <strong>+</strong> next to
          the prompt box, choose <strong>Add plugins</strong>, and add{" "}
          <code>j0n5m1th/frc-agent-toolkit</code> there instead.
        </p>
        <p>
          The settings file stops Claude Code from editing anything in the
          project, so the rule at the top of this page holds even by accident.
        </p>
      </LessonSection>

      <LessonSection id="a-run-you-know" title="Ask about a run you know">
        <p>
          Start with the log from Conditions and Logging. You were there for
          that run, so grade the assistant here before you trust it with a log
          you have never seen.
        </p>
        <CodeBlock
          language="text"
          title="Prompt"
          code={`Open the newest .wpilog in the logs folder. How long is it, when was
the robot enabled, and which topics did it record?`}
        />
        <p>
          <strong>You should see:</strong> one enabled stretch that matches when
          you enabled the OpMode, and your mechanism&apos;s table under{" "}
          <code>NT:/Telemetry</code> with four topics in it. If it gets this
          wrong on a run you remember, do not trust the next answer.
        </p>
        <p>Now ask it to look for trouble.</p>
        <CodeBlock
          language="text"
          title="Prompt"
          code={`Scan this log for problems. For each one, give the topic and the
time, and say whether it is in the log or a guess about why.
Then list what you could not check.`}
        />
        <p>
          The scan looks for a battery voltage and a loop time, and your log has
          neither, so both come back on the could-not-check list. That does not
          mean the battery was fine. It means nobody recorded it.
        </p>
        <p>
          The same scan works live over NetworkTables, on a running simulator.
        </p>
      </LessonSection>

      <LessonSection id="check-one-answer" title="Check one answer">
        <p>
          Pick one line from the assistant&apos;s answers and ask it for that
          exact topic and time. Open the same file in AdvantageScope, plot that
          topic, and move the cursor to that time.{" "}
          <strong>You should see:</strong> the value the assistant reported.
        </p>
        <p>
          The two times may differ a little, since each program picks its own
          zero. When the check fails, it usually fails in one of three ways.
        </p>
        <FigureGrid
          cols={3}
          items={[
            {
              label: "Wrong name",
              term: "A topic you do not have",
              body: (
                <>
                  The assistant made up a name that sounds right. Ask it which
                  tool returned that topic.
                </>
              ),
            },
            {
              label: "Too sure",
              term: "A guess stated as fact",
              body: (
                <>
                  The answer says why without saying how it knows. Ask whether
                  that part is in the log.
                </>
              ),
            },
            {
              label: "Silence",
              term: "Nothing found",
              body: (
                <>
                  An empty answer means the log has no data for the question,
                  not that nothing went wrong.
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
              Practice in the shop first. Save our made-up{" "}
              <a
                href="/logs/practice-match.wpilog"
                download
                className="text-[var(--accent)] underline hover:no-underline"
              >
                practice match
              </a>{" "}
              into your <code>logs</code> folder. Run the prompt below, but
              start it with &quot;Open the practice-match.wpilog&quot;, then
              check the{" "}
              <a
                href="/logs/practice-match-answers.txt"
                className="text-[var(--accent)] underline hover:no-underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                answers
              </a>
              .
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
            Plan your internet. The toolkit runs on the laptop, but the
            assistant needs a connection, and many venues have none.
          </li>
          <li>
            Log what a brownout needs. Add{" "}
            <code>
              table.log(&quot;SupplyCurrent&quot;,
              motor.getSupplyCurrent().getValue())
            </code>{" "}
            to each <code>logTo</code>, and{" "}
            <code>
              Telemetry.log(&quot;BatteryVoltage&quot;,
              RobotController.getBatteryVoltage())
            </code>{" "}
            to <code>robotPeriodic</code>.
          </li>
          <li>
            Install the SSH key on the SystemCore. In Claude Code, run{" "}
            <code>/frc-toolkit:systemcore-provision</code> and follow the
            command it gives you at a terminal.
          </li>
          <li>
            Download every log before a SystemCore OS update. The update keeps
            them only if <strong>Retain Robot Logs</strong> is ticked, and it is
            off by default.
          </li>
        </ul>
        <p>
          After a match, connect the laptop to the robot and ask for a report.
        </p>
        <CodeBlock
          language="text"
          title="Prompt: match report"
          code={`Download the newest log on the Systemcore that is not still being
written. In four parts: what happened in one line, what to fix first
with topic, time and how sure you are, what the log cannot tell us,
and the next test to run on the robot.

If the battery browned out, look from 2 seconds before each brownout
to 1 second after:
1. List the motors by peak SupplyCurrent, highest first.
2. For each big draw, say if it started with the others, spiked,
   climbed slowly, or was already high.
3. Say what the robot was doing, and which topic shows it.`}
        />
        <p>
          In a <strong>brownout</strong>, the battery voltage drops so low that
          the robot cuts power to its motors.
        </p>
        <p>
          Check every fix-first item in AdvantageScope, then hand it to the
          student who owns that code. A question the log cannot answer shows
          what to add to your mechanism&apos;s <code>logTo</code>.
        </p>
        <p>
          If the SystemCore itself looks like the problem, ask Claude for a{" "}
          <strong>support bundle</strong>. Upload that file to{" "}
          <a
            href="https://tools.limelightvision.io/ghost-csa"
            className="text-[var(--accent)] underline hover:no-underline"
            target="_blank"
            rel="noopener noreferrer"
          >
            Ghost CSA
          </a>
          , Limelight&apos;s AI tool for reading them.
        </p>
        <WatchOut>
          Fetch logs and bundles in the pits with the robot disabled, never
          while it is queued or on the field.
        </WatchOut>
      </LessonSection>

      <LessonSection id="check-your-work" title="Check your work">
        <p>
          You are done when you have checked one answer against the plot
          yourself, and the project is exactly as you left it.
        </p>
        <Box variant="alert-success" title="You should see">
          <ul className="ml-5 list-disc space-y-2">
            <li>
              The enabled stretch the assistant reported, matching the one in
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
              <code>git status</code> showing no changes from the assistant.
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
              'The assistant says, "The arm overshot at 9.1 s because kP is too high." Which part can you check in the log?',
            options: [
              "Both parts, because both came from the same file",
              "Neither part, because only Tuner X shows overshoot",
              "The overshoot at 9.1 s, but not the reason for it",
              "The kP value, but not whether the arm overshot",
            ],
            correctAnswer: 2,
            explanation:
              "The overshoot is a value the log recorded, so you can find it in AdvantageScope. Why it happened is a guess. Test it by changing kP in Tuner X and recording another run.",
          },
          {
            id: 2,
            question:
              "Why does the lesson start with the log from Conditions and Logging instead of a match log?",
            options: [
              "You saw that run, so you can tell when an answer is wrong",
              "Match logs are too large for the assistant to open",
              "The toolkit can only read logs inside the project folder",
              "AdvantageScope cannot open logs from the SystemCore",
            ],
            correctAnswer: 0,
            explanation:
              "On a run you watched, a wrong answer stands out. Grading the assistant there tells you how far to trust it on a log you have never seen.",
          },
          {
            id: 3,
            question:
              "The scan lists the battery check under what it could not check. What does that mean?",
            options: [
              "The battery stayed above brownout for the whole run",
              "The scan stopped partway through the file",
              "The battery check only runs during a real match",
              "The log has no battery voltage for the scan to read",
            ],
            correctAnswer: 3,
            explanation:
              "Could not check means missing data, not a clean result. Your log holds your mechanism's four topics and no battery voltage, so the battery could have sagged and nobody would know.",
          },
          {
            id: 4,
            question:
              "The assistant reports a current spike at 12.4 s. What do you do before acting on it?",
            options: [
              "Ask the assistant how sure it is",
              "Plot that topic in AdvantageScope and read 12.4 s yourself",
              "Run the scan again and see if it agrees",
              "Lower the current limit and see if the spike goes away",
            ],
            correctAnswer: 1,
            explanation:
              "Asking again gets a second answer from the same source. Reading the value in AdvantageScope turns the claim into something you checked.",
          },
          {
            id: 5,
            question:
              "What does the .claude/settings.local.json file from the setup prompt do?",
            options: [
              "It tells the toolkit where the logs folder is",
              "It signs Claude in to the mentor's account",
              "It stops Claude from editing files in the project",
              "It turns off the toolkit tools that change the robot",
            ],
            correctAnswer: 2,
            explanation:
              "The deny rule blocks Claude's Edit and Write tools in this project. Every change to the robot stays with a student who can explain it, which is what you need when something breaks between matches.",
          },
          {
            id: 6,
            question: "The venue has no internet. What can you still do?",
            options: [
              "Everything, because the toolkit runs on the laptop",
              "Ask the assistant, using answers it saved earlier",
              "Nothing, because the toolkit uploads logs to read them",
              "Open the log in AdvantageScope, but not ask the assistant",
            ],
            correctAnswer: 3,
            explanation:
              "The toolkit runs on the laptop, but the assistant needs a connection to answer anything. Plan where that comes from before the event, and AdvantageScope still works either way.",
          },
        ]}
      />
    </PageTemplate>
  );
}
