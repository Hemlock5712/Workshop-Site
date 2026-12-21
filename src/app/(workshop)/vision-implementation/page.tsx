import PageTemplate from "@/components/PageTemplate";
import LessonSection from "@/components/lesson/LessonSection";
import Box from "@/components/Box";
import DocumentationButton from "@/components/DocumentationButton";
import CodeBlock from "@/components/CodeBlock";
import Quiz from "@/components/Quiz";
import { BookOpen } from "lucide-react";
import { lessonMetadata } from "@/lib/lessonMetadata";

export const metadata = lessonMetadata("/vision-implementation");

/**
 * December 2026: rewritten onto LimelightLib 2's own tools. A
 * `PoseEstimateConfig` per solver now holds the gates and the trust math the
 * September page wrote by hand, and the library publishes its own telemetry,
 * so `Vision` keeps only the solver choice and the hand-off to the drivetrain.
 * Same shape as Limelight's WPILib driver PR (allwpilib#9845, open, December
 * 2026).
 *
 * Owner's calls, December 2026 review:
 *   - No simulation here. It gets its own page after `/mechanism-simulation`.
 *   - MegaTag1 with two or more tags, MegaTag2 with one. MegaTag1's heading is
 *     a real measurement, so its config trusts heading (`withStdDevTheta`)
 *     and it corrects the pose's heading. MegaTag2 is handed that heading, so
 *     its default UNTRUSTED heading stays. This is the pose estimate's
 *     heading, not the Pigeon's own reading: nothing resets the gyro.
 *   - Prose is for an 11-year-old. No "the object knows", no "remembers".
 *
 * MegaTag1's config adds `withMinTagCount(2)`. The code already falls back to
 * MegaTag2 under two tags, so the gate never drops a frame we use. It is there
 * so the library's telemetry shows a one-tag MegaTag1 try as rejected with
 * TAG_COUNT instead of drawing an "accepted" MegaTag1 pose we threw away.
 *
 * API is the vendordep `swerve-vision` already pins, `2.0.0-beta9-alpha7`,
 * read off its sources jar, not from memory:
 *   new Limelight(name).withPoseEstimateConfig_MT1(cfg)._MT2(cfg)  return this
 *   PoseEstimateConfig.defaultMT1()  ambiguity 0.7, one tag 3 m, xy 0.5
 *   PoseEstimateConfig.defaultMT2()  xy 0.3, no gates
 *     both: heading UNTRUSTED, scale = distance^1 / tagCount^0.5
 *   .withMinTagCount(n) .withMaxAvgTagDistance(m) .withStdDevXY(m)
 *   .withStdDevTheta(rad)
 *   Limelight.setSharedRobotOrientation(double degrees)   static, flushes
 *   camera.readResultsQueue() -> LimelightResults[]       arrival order
 *   camera.getPoseEstimate(LimelightResults, PoseEstimateType)
 *     applies the config and publishes telemetry
 *   PoseEstimate.pose / .timestampSeconds / .stdDevs / .fieldedTagCount
 *   PoseEstimate.isValid()   fieldedTagCount > 0 && rejectionFlags == 0
 *   Telemetry is on by default: limelight_telemetry/<name>/<type>/accepted,
 *   rejected, rejectionReasons.
 * Cameras follow the shared heading unless `setRobotOrientation` opted them
 * out, so the old `setUseSharedOrientation(true)` line went.
 *
 * WATCH THE VENDORDEP. `2027.1.x-alpha7` renamed `withPoseEstimateConfig_MT1`
 * / `_MT2` to `withPoseEstimateConfigMT1` / `MT2`, made telemetry an explicit
 * `camera.logTelemetry()` under `limelight/<name>`, and swapped
 * `getPoseEstimate(frame, type)` to `(type, frame)`. A bump changes this page.
 *
 * Trust numbers: xy 0.5 is the owner's (Recording 13 follow-up); heading 1.0
 * is the September page's starting point. Neither is tuned on a robot. The
 * library divides by the square root of the tag count, not the count. The
 * share rule 0.1 / (0.1 + stdDev) was measured on `swerve-vision` in sim.
 *
 * NOT YET DONE: rebuild `swerve-vision` with this `Vision.java` (not built
 * here). `swerve-align-to-tag` adds its PoseFromTag<id> loop at the top of
 * `addFrame`; that method is gone, so the loop moves inside the frame loop in
 * `update()`, unchanged. Update `/align-to-tag` to match.
 */
export default function VisionImplementation() {
  return (
    <PageTemplate
      title="Vision"
      lede="This lesson feeds AprilTag sightings into the pose estimator so the camera pulls odometry back toward the truth."
      needs={[
        <>
          A camera mounted, wired and calibrated in{" "}
          <strong>Vision Hardware</strong>, and its name written down.
        </>,
        <>
          Odometry you trust, from <strong>Swerve Drive Tuning</strong>. Vision
          corrects drift, not a wrong wheel radius.
        </>,
        <>The swerve project.</>,
        <>Two AprilTags a little apart. Printed ones on a wall work.</>,
      ]}
      branch="swerve-vision"
      time="11 minutes"
    >
      <Box variant="alert-warning" title="Check this on the robot">
        <p>
          This page needs a real camera. Simulating one comes later, in its own
          lesson.
        </p>
      </Box>

      <LessonSection id="the-vision-class" title="The Vision class">
        <p>
          Every time the camera sees an AprilTag, it works out where the robot
          is on the field. We call that a sighting. This lesson sends each good
          sighting to the drivetrain, which mixes it with what the wheels say.
        </p>
        <p>
          The swerve project already has LimelightLib installed. It gives you a{" "}
          <code>Limelight</code> class, and you make one for each camera.
          LimelightLib can also throw out bad sightings and score how much to
          trust the good ones. You tell it the rules.
        </p>
        <DocumentationButton
          href="https://docs.limelightvision.io/docs/docs-limelight/apis/limelight-lib"
          title="Limelight: LimelightLib"
          icon={<BookOpen className="h-5 w-5" />}
        />
        <p>
          Create <code>src/main/java/first/robot/mechanisms/Vision.java</code>.
          It needs two things to start: the drivetrain, so it can send sightings
          there, and one <code>Limelight</code> for each camera name.
        </p>
        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/mechanisms/Vision.java"
          code={`package first.robot.mechanisms;

import com.limelightvision.Limelight;
import java.util.ArrayList;
import java.util.List;

public class Vision {
  private final CommandSwerveDrivetrain drivetrain;
  private final List<Limelight> cameras = new ArrayList<>();

  public Vision(CommandSwerveDrivetrain drivetrain, String... cameraNames) {
    this.drivetrain = drivetrain;
    for (String name : cameraNames) {
      Limelight camera = new Limelight(name);
      cameras.add(camera);
    }
  }
}`}
        />
      </LessonSection>

      <LessonSection id="two-ways-to-solve" title="Two ways to solve">
        <p>The camera can work out the robot&apos;s spot two ways.</p>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            <strong>MegaTag1</strong> uses only the tags. It finds where the
            robot is and which way it faces. It needs two or more tags to get
            the direction right.
          </li>
          <li>
            <strong>MegaTag2</strong> asks the robot which way it faces, then
            finds only where it is. One tag is enough.
          </li>
        </ul>
        <p>
          So we use MegaTag1 when the camera sees two or more tags, and MegaTag2
          when it sees one. MegaTag1 also fixes the robot&apos;s heading when it
          has drifted. MegaTag2 then gets that fixed heading.
        </p>
        <p>
          Each one gets its own rules. Here is what the numbers mean. A standard
          deviation is how far off a sighting might be. A small one pulls the
          robot&apos;s pose hard toward the camera&apos;s answer. A big one
          pulls gently. The drivetrain trusts its own wheels to 0.1, so each
          sighting moves the pose this share of the way: 0.1 / (0.1 + standard
          deviation).
        </p>
        <ul className="ml-5 list-disc space-y-2">
          <li>0.1 moves the pose halfway to the camera&apos;s answer.</li>
          <li>0.5 moves it a sixth of the way.</li>
          <li>0.9 moves it a tenth of the way.</li>
        </ul>
        <p>
          The numbers you set are for one tag one meter away. LimelightLib makes
          them bigger for tags farther away and smaller when it sees more tags.
          If the pose jumps around on your robot, raise them.
        </p>
        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/mechanisms/Vision.java"
          highlightLines={[
            3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22,
            23, 24,
          ]}
          code={`  public Vision(CommandSwerveDrivetrain drivetrain, String... cameraNames) {
    this.drivetrain = drivetrain;
    // Rules for MegaTag1. It needs two or more tags.
    PoseEstimateConfig megaTag1 =
        PoseEstimateConfig.defaultMT1()
            .withMinTagCount(2)
            // Past 4 meters a tag is too small in the picture to trust.
            .withMaxAvgTagDistance(4.0)
            // How far off the position might be, in meters.
            .withStdDevXY(0.5)
            // How far off the heading might be, in radians. MegaTag1 measures heading for real,
            // so we let it fix ours.
            .withStdDevTheta(1.0);
    // Rules for MegaTag2, for when there is one tag. It borrows our heading, so the defaults
    // already ignore the heading it sends back.
    PoseEstimateConfig megaTag2 =
        PoseEstimateConfig.defaultMT2()
            .withMaxAvgTagDistance(4.0)
            .withStdDevXY(0.5);
    for (String name : cameraNames) {
      Limelight camera =
          new Limelight(name)
              .withPoseEstimateConfig_MT1(megaTag1)
              .withPoseEstimateConfig_MT2(megaTag2);
      cameras.add(camera);
    }
  }`}
        />
      </LessonSection>

      <LessonSection id="every-loop" title="Every loop">
        <p>
          A camera does not drive anything, so <code>Vision</code> is not a
          mechanism. Instead, the constructor asks the scheduler to run{" "}
          <code>update()</code> every loop, in every mode.
        </p>
        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/mechanisms/Vision.java"
          code={`    // ... the end of the constructor, after the loop
    Scheduler.getDefault().addPeriodic(() -> update());
  }

  private void update() {
    // Tell every camera which way the robot faces, for MegaTag2.
    Limelight.setSharedRobotOrientation(drivetrain.getPose().getRotation().getDegrees());

    for (Limelight camera : cameras) {
      // Every picture since the last loop, oldest first, so none is skipped or used twice.
      for (LimelightResults frame : camera.readResultsQueue()) {
        // Two or more tags: MegaTag1, which can fix our heading too.
        PoseEstimate estimate = camera.getPoseEstimate(frame, PoseEstimateType.MT1_WPIBLUE);
        if (estimate.fieldedTagCount < 2) {
          // One tag: MegaTag2, which borrows our heading and finds only position.
          estimate = camera.getPoseEstimate(frame, PoseEstimateType.MT2_WPIBLUE);
        }
        // False when the picture broke one of the rules.
        if (estimate.isValid()) {
          drivetrain.addVisionMeasurement(
              estimate.pose, estimate.timestampSeconds, estimate.stdDevs);
        }
      }
    }
  }`}
        />
        <p>Here is what each part does.</p>
        <ul className="ml-5 list-disc space-y-2">
          <li>
            <code>readResultsQueue()</code> gives you every picture the camera
            took since the last loop. Sometimes that is none, sometimes two.
          </li>
          <li>
            <code>getPoseEstimate</code> solves one picture with the method you
            pick and checks it against that method&apos;s rules.
          </li>
          <li>
            <code>timestampSeconds</code> is when the picture was taken, a
            little before now. The drivetrain uses it to place the sighting at
            the right moment.
          </li>
        </ul>
        <p>
          You do not need to log anything. LimelightLib already records every
          sighting it kept, every one it threw out, and the reason, under{" "}
          <code>limelight_telemetry</code>.
        </p>

        <p>The finished file, with its imports:</p>
        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/mechanisms/Vision.java"
          title="Vision.java"
          collapsed
          code={`package first.robot.mechanisms;

import com.limelightvision.Limelight;
import com.limelightvision.LimelightResults;
import com.limelightvision.PoseEstimate;
import com.limelightvision.PoseEstimateConfig;
import com.limelightvision.PoseEstimateType;
import java.util.ArrayList;
import java.util.List;
import org.wpilib.command3.Scheduler;

/**
 * Sends AprilTag sightings from every Limelight on the robot to the drivetrain's pose estimator,
 * so the camera pulls odometry back toward the truth. LimelightLib checks each sighting against
 * the rules set here and scores how much to trust it.
 *
 * <p>A camera does not drive anything, so this is not a {@code Mechanism}. It runs from the
 * scheduler's periodic list instead, every loop and in every mode.
 */
public class Vision {
  private final CommandSwerveDrivetrain drivetrain;
  private final List<Limelight> cameras = new ArrayList<>();

  /**
   * @param drivetrain the drivetrain whose pose estimate the cameras correct
   * @param cameraNames each camera's NetworkTables name, exactly as set in its web interface
   */
  public Vision(CommandSwerveDrivetrain drivetrain, String... cameraNames) {
    this.drivetrain = drivetrain;
    // Rules for MegaTag1. It needs two or more tags.
    PoseEstimateConfig megaTag1 =
        PoseEstimateConfig.defaultMT1()
            .withMinTagCount(2)
            // Past 4 meters a tag is too small in the picture to trust.
            .withMaxAvgTagDistance(4.0)
            // How far off the position might be, in meters.
            .withStdDevXY(0.5)
            // How far off the heading might be, in radians. MegaTag1 measures heading for real,
            // so we let it fix ours.
            .withStdDevTheta(1.0);
    // Rules for MegaTag2, for when there is one tag. It borrows our heading, so the defaults
    // already ignore the heading it sends back.
    PoseEstimateConfig megaTag2 =
        PoseEstimateConfig.defaultMT2()
            .withMaxAvgTagDistance(4.0)
            .withStdDevXY(0.5);
    for (String name : cameraNames) {
      Limelight camera =
          new Limelight(name)
              .withPoseEstimateConfig_MT1(megaTag1)
              .withPoseEstimateConfig_MT2(megaTag2);
      cameras.add(camera);
    }
    Scheduler.getDefault().addPeriodic(() -> update());
  }

  private void update() {
    // Tell every camera which way the robot faces, for MegaTag2.
    Limelight.setSharedRobotOrientation(drivetrain.getPose().getRotation().getDegrees());

    for (Limelight camera : cameras) {
      // Every picture since the last loop, oldest first, so none is skipped or used twice.
      for (LimelightResults frame : camera.readResultsQueue()) {
        // Two or more tags: MegaTag1, which can fix our heading too.
        PoseEstimate estimate = camera.getPoseEstimate(frame, PoseEstimateType.MT1_WPIBLUE);
        if (estimate.fieldedTagCount < 2) {
          // One tag: MegaTag2, which borrows our heading and finds only position.
          estimate = camera.getPoseEstimate(frame, PoseEstimateType.MT2_WPIBLUE);
        }
        // False when the picture broke one of the rules.
        if (estimate.isValid()) {
          drivetrain.addVisionMeasurement(
              estimate.pose, estimate.timestampSeconds, estimate.stdDevs);
        }
      }
    }
  }
}`}
        />
      </LessonSection>

      <LessonSection id="start-it-in-robot" title="Start it in Robot">
        <p>
          Add one field to <code>Robot</code>, under the drivetrain. An OpMode
          is thrown away every time the mode changes, and vision has to keep
          working in every mode.
        </p>
        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/Robot.java"
          highlightLines={[2, 8, 9]}
          code={`import first.robot.mechanisms.CommandSwerveDrivetrain;
import first.robot.mechanisms.Vision;

// ... the other imports, unchanged

public class Robot extends OpModeRobot {
  public final CommandSwerveDrivetrain drivetrain = TunerConstants.createDrivetrain();
  // Every camera on the robot, by its NetworkTables name. A second camera is a second string.
  public final Vision vision = new Vision(drivetrain, "limelight");

  // ... the constructor and robotPeriodic, unchanged
}`}
        />
        <p>
          The string has to match the camera&apos;s NetworkTables name exactly,
          the one you wrote down in <strong>Vision Hardware</strong>.
        </p>
      </LessonSection>

      <LessonSection id="check-your-work" title="Check your work">
        <p>
          Deploy, put the robot on the floor, and open AdvantageScope. On the 2D
          field, show <code>Drivetrain/Pose</code> and the <code>accepted</code>{" "}
          pose from both <code>limelight_telemetry/limelight/MT1_WPIBLUE</code>{" "}
          and <code>limelight_telemetry/limelight/MT2_WPIBLUE</code>. Each of
          those also has a <code>rejectionReasons</code> entry that says why a
          sighting was thrown out.
        </p>
        <ol className="ml-5 list-decimal space-y-3">
          <li>Park about two meters from one tag.</li>
          <li>Turn until the camera sees both tags.</li>
          <li>Back away past four meters, then come close again.</li>
          <li>
            Enable Teleop. Face the robot about 45 degrees away from straight
            downfield and press the left bumper to reset the heading. The pose
            now points the wrong way. Turn back until the camera sees both tags.
          </li>
        </ol>
        <Box variant="alert-success" title="You should see">
          <p>
            With one tag, the MegaTag2 pose sits on top of the
            drivetrain&apos;s. With two, the MegaTag1 pose does. Past four
            meters both disappear and the reason reads <code>TAG_DISTANCE</code>
            . After step 4, the drivetrain&apos;s heading swings back to where
            the robot really faces.
          </p>
        </Box>
      </LessonSection>

      <Quiz
        questions={[
          {
            id: 1,
            question:
              "The camera sees exactly one AprilTag. Which method does Vision.java use, and why?",
            options: [
              "MegaTag2, because one tag cannot show which way the robot faces, so it borrows the robot's heading",
              "Neither: a picture with one tag is skipped",
              "Both, and it averages the two answers",
              "MegaTag1, because it is more accurate with any number of tags",
            ],
            correctAnswer: 0,
            explanation:
              "It asks MegaTag1 first and checks the tag count. Under two tags it asks again with MegaTag2, which takes the robot's heading as given and finds only position.",
          },
          {
            id: 2,
            question:
              "Why does the code go through readResultsQueue() instead of reading the newest picture?",
            options: [
              "The newest picture is only available in simulation",
              "The queue is the only call that has a timestamp",
              "The queue has every picture since the last loop, so none is missed and none is used twice",
              "Reading the newest picture slows down the camera",
            ],
            correctAnswer: 2,
            explanation:
              "Camera pictures and robot loops do not line up. Some loops get no new picture and some get two. The queue gives you exactly what arrived.",
          },
          {
            id: 3,
            question:
              "A picture of two tags 5 meters away arrives. What happens to it?",
            options: [
              "It is used, but with a large standard deviation",
              "withMaxAvgTagDistance(4.0) rejects it, isValid() is false, and it never reaches the drivetrain",
              "It is used, because two tags always pass",
              "The camera switches to MegaTag2 for it",
            ],
            correctAnswer: 1,
            explanation:
              "The distance rule throws it out. LimelightLib still records it as rejected, with TAG_DISTANCE as the reason, so you can see it happen.",
          },
          {
            id: 4,
            question:
              "Why does addVisionMeasurement take estimate.timestampSeconds instead of the current time?",
            options: [
              "The current time is not available inside update()",
              "The drivetrain rejects any sighting stamped with the current time",
              "The timestamp tells the drivetrain which camera sent the picture",
              "The picture was taken a little before your code saw it, so the sighting belongs to that moment",
            ],
            correctAnswer: 3,
            explanation:
              "A picture takes time to process and arrive, and the robot keeps moving. The drivetrain needs to know when it was taken to place it correctly.",
          },
          {
            id: 5,
            question:
              "Why can MegaTag1 fix the robot's heading but MegaTag2 cannot?",
            options: [
              "MegaTag2 does not send a heading at all",
              "MegaTag1 only runs while the robot is disabled",
              "MegaTag2 is given the robot's heading, so the heading it sends back is just ours again",
              "MegaTag1 uses the gyro and MegaTag2 does not",
            ],
            correctAnswer: 2,
            explanation:
              "MegaTag1 measures heading from the tags. MegaTag2 starts from the heading we send it, so its heading cannot tell us anything new, and its rules ignore it.",
          },
          {
            id: 6,
            question:
              "Why is Vision a field on Robot rather than something an OpMode creates?",
            options: [
              "OpMode constructors run before the drivetrain exists",
              "An OpMode is thrown away when the mode changes, and vision has to keep working in every mode",
              "Only Robot is allowed to make a Limelight",
              "Vision only matters during autonomous, which Robot owns",
            ],
            correctAnswer: 1,
            explanation:
              "Each OpMode is made when its mode is picked and thrown away when the mode changes. Odometry drifts in every mode, so Vision lives on Robot, which lasts through all of them.",
          },
        ]}
      />
    </PageTemplate>
  );
}
