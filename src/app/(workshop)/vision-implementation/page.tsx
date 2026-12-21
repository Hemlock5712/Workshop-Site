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
 * December 2026: rewritten onto LimelightLib 2's own tools. The library now
 * does the work the September page did by hand, so `Vision` shrank from a
 * solver choice, a hand-rolled gate, a hand-rolled standard deviation and its
 * own log keys to one `PoseEstimateConfig` and one loop. The same shape is
 * Limelight's in their WPILib driver PR (allwpilib#9845, open, December 2026):
 * a config attached with `withPoseEstimateConfigMT2`, the shared heading, and
 * `readAcceptedPoseEstimates` drained into `addVisionMeasurement` with the
 * estimate's own `stdDevs`.
 *
 * VENDORDEP: this needs `2027.1.9-alpha7` or later. Read off the
 * limelightlib-public Maven sources jar, not from memory:
 *   - `com.limelightvision.sim` (`LimelightSim`, `LimelightHardware`) first
 *     ships in `2027.1.0-alpha7`. `2.0.0-beta9-alpha7`, which `swerve-vision`
 *     pins today, has no sim package.
 *   - `2027.1.9` swapped `getPoseEstimate(frame, type)` to
 *     `getPoseEstimate(type, frame)`. The old page and the `swerve-vision`,
 *     `swerve-align-to-tag` and `swerve-vision-shooting` branches call the old
 *     order and stop compiling on the bump. This page no longer calls it.
 * The file is still `LimelightLib-alpha7.json`; re-check it when the alpha
 * moves.
 *
 * API used, all in 2027.1.9:
 *   new Limelight(name).withPoseEstimateConfigMT2(cfg)   returns this
 *   PoseEstimateConfig.defaultMT2()      xy 0.3, no gates, heading UNTRUSTED,
 *                                        distance^1, tagCount^0.5 (count > 1)
 *   .withMaxAvgTagDistance(m) .withStdDevXY(m)            copies
 *   Limelight.setSharedRobotOrientation(Rotation2d)        static, flushes
 *   camera.readAcceptedPoseEstimates(MT2_WPIBLUE)          drains the queue,
 *                                        isValid() only, sorted by timestamp
 *   PoseEstimate.pose / .timestampSeconds / .stdDevs (Vector<N3>)
 *   camera.logTelemetry()   Telemetry under limelight/<name>: MT2_WPIBLUE/
 *                           accepted, rejected, rejectionReasons; counts/*
 *   new LimelightSim(camera, LimelightHardware.LIMELIGHT_4)
 *     .withCameraPose(Pose3d) .withFieldMap(FieldMap)  .update(Pose2d)
 *     .logTelemetry()   under limelight_sim/<name>
 *   FieldMap.fromDeployDirectory("field")   reads deploy/field.fmap
 * Cameras follow the shared heading unless told not to, so the old
 * `setUseSharedOrientation(true)` line went.
 *
 * MegaTag2 only, on purpose. The September page asked MegaTag1 first and fell
 * back to MegaTag2 under two tags. Both defaults leave the heading UNTRUSTED,
 * so MegaTag1 only ever added a position solve, and Limelight's own examples
 * fuse MegaTag2 alone.
 *
 * The trust number stays the owner's 0.5 (Recording 13 follow-up), but the
 * library's formula is 0.5 x distance / sqrt(tags), not / tags. The share rule
 * 0.1 / (0.1 + stdDev) was measured on `swerve-vision` in sim and is
 * unchanged.
 *
 * The simulator's "true" pose is the drivetrain's own estimate. Phoenix sim
 * odometry is exact, so that is the truth until vision nudges it; the nudges
 * are noise around itself and too small to see in a session. Good enough to
 * watch the gates; not a test of whether vision corrects drift.
 *
 * NOT YET DONE (needs a person with network access):
 *   - Bump the vendordep on `swerve-project` and rebuild every branch above.
 *   - Add `src/main/deploy/field.fmap` to `swerve-vision`.
 *   - `swerve-align-to-tag` logs PoseFromTag<id> off `frame.fiducialTargets`
 *     inside `addFrame`; there is no `addFrame` now. Move that loop onto
 *     `estimate.getFieldedFiducials()` and update `/align-to-tag`.
 *   - None of this is built or run. Build the branch and run sim before merge.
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
        <>An AprilTag for the robot check. A printed one on a wall works.</>,
      ]}
      branch="swerve-vision"
      time="12 minutes"
    >
      <LessonSection id="the-vision-class" title="The Vision class">
        <p>
          The swerve project comes with LimelightLib installed, the same way it
          comes with Phoenix 6 and BLine. It gives you{" "}
          <code>com.limelightvision.Limelight</code>, one object per camera, and
          that object already knows how to filter its own sightings and say how
          much to trust each one. Our job is to tell it our rules and pass along
          what it accepts.
        </p>
        <DocumentationButton
          href="https://docs.limelightvision.io/docs/docs-limelight/apis/limelight-lib"
          title="Limelight: LimelightLib"
          icon={<BookOpen className="h-5 w-5" />}
        />
        <p>
          Create <code>src/main/java/first/robot/mechanisms/Vision.java</code>.
          Start with a class that remembers the drivetrain and makes one{" "}
          <code>Limelight</code> per camera name.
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

        <p>
          The camera can solve a picture two ways. MegaTag1 works out position
          and heading from the tags alone and needs two tags to do it well.
          MegaTag2 takes the heading we send it as given and solves only
          position, so one tag is enough. Our gyro already knows the heading
          better than any picture, so we use MegaTag2 for everything.
        </p>
        <p>
          A <code>PoseEstimateConfig</code> holds the rules for one solver.
          Start from Limelight&apos;s MegaTag2 defaults and change two things.
        </p>
        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/mechanisms/Vision.java"
          highlightLines={[3, 4, 5, 6, 7, 8, 9, 10, 11, 13]}
          code={`  public Vision(CommandSwerveDrivetrain drivetrain, String... cameraNames) {
    this.drivetrain = drivetrain;
    // The rules for every MegaTag2 sighting, starting from Limelight's defaults.
    PoseEstimateConfig trust =
        PoseEstimateConfig.defaultMT2()
            // Past 4 meters a tag is too small in the picture to trust.
            .withMaxAvgTagDistance(4.0)
            // How far off one tag one meter away might be, in meters. The library grows it with
            // distance and shrinks it with more tags. Bigger means calmer. If the pose jumps
            // around on your robot, raise it.
            .withStdDevXY(0.5);
    for (String name : cameraNames) {
      Limelight camera = new Limelight(name).withPoseEstimateConfigMT2(trust);
      cameras.add(camera);
    }
  }`}
        />
        <p>
          Every sighting goes in with a standard deviation, which says how far
          off it might be. It decides how far one picture moves the pose toward
          where the camera says the robot is. The drivetrain trusts its own
          wheels to 0.1, so the share is 0.1 / (0.1 + standard deviation).
        </p>
        <ul className="ml-5 list-disc space-y-2">
          <li>0.1 moves the pose halfway to the camera&apos;s answer.</li>
          <li>0.5 moves it a sixth of the way.</li>
          <li>0.9 moves it a tenth of the way.</li>
        </ul>
        <p>
          The library works the number out for each picture: 0.5 times the
          tags&apos; distance in meters, divided by the square root of the tag
          count. One tag two meters away gets 1.0. Four tags two meters away get
          0.5. The defaults also give heading a huge standard deviation, because
          MegaTag2&apos;s heading is our own heading coming back, and the
          estimator should ignore it.
        </p>

        <p>
          Next, the loop. A camera drives nothing, so <code>Vision</code> is not
          a mechanism. The constructor hands <code>update()</code> to the
          scheduler instead, which runs it every loop in every mode.
        </p>
        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/mechanisms/Vision.java"
          code={`    // ... the end of the constructor, after the loop
    Scheduler.getDefault().addPeriodic(() -> update());
  }

  private void update() {
    Pose2d pose = drivetrain.getPose();
    // MegaTag2 needs the heading. One write reaches every camera.
    Limelight.setSharedRobotOrientation(pose.getRotation());

    for (Limelight camera : cameras) {
      // Every picture since the last loop that passed the rules, oldest first.
      PoseEstimate[] accepted = camera.readAcceptedPoseEstimates(PoseEstimateType.MT2_WPIBLUE);
      for (PoseEstimate estimate : accepted) {
        // The picture's own timestamp and the library's own standard deviations.
        drivetrain.addVisionMeasurement(estimate.pose, estimate.timestampSeconds, estimate.stdDevs);
      }
      // Accepted and rejected poses, and why, under limelight/<camera name>.
      camera.logTelemetry();
    }
  }`}
        />
        <p>
          <code>readAcceptedPoseEstimates</code> hands back every picture that
          arrived since the last call, so none is skipped and none is used
          twice, and drops the ones that broke a rule. Each one carries{" "}
          <code>timestampSeconds</code>, when the picture was taken, which is
          earlier than now. The estimator winds back to that moment to place it.{" "}
          <code>logTelemetry()</code> writes what the camera saw, what it threw
          out and the reason, so you never have to log it yourself.
        </p>
      </LessonSection>

      <LessonSection id="simulation" title="See it in simulation">
        <p>
          LimelightLib comes with a pretend camera, <code>LimelightSim</code>.
          It looks at the field from wherever the robot is, finds the tags a
          real camera would see, and sends pictures over the same NetworkTables
          keys. Your <code>Limelight</code> cannot tell the difference, so the
          code above runs unchanged.
        </p>
        <p>
          The pretend camera needs to know where the tags are. Download the
          season&apos;s field map (an <code>.fmap</code> file) from
          Limelight&apos;s downloads page and save it as{" "}
          <code>src/main/deploy/field.fmap</code>.
        </p>
        <p>
          Then make one pretend camera per real one, only in simulation, and
          move it every loop.
        </p>
        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/mechanisms/Vision.java"
          highlightLines={[
            4, 6, 7, 8, 15, 16, 17, 18, 19, 20, 21, 30, 31, 32, 33, 34, 35,
          ]}
          code={`public class Vision {
  private final CommandSwerveDrivetrain drivetrain;
  private final List<Limelight> cameras = new ArrayList<>();
  private final List<LimelightSim> simCameras = new ArrayList<>();

  // Where the camera sits on the robot, for the simulator only: meters forward, left and up from
  // the center. On the robot, the camera's web interface holds this.
  private final Pose3d simCameraOnRobot = new Pose3d(0.3, 0.0, 0.25, Rotation3d.ZERO);

  public Vision(CommandSwerveDrivetrain drivetrain, String... cameraNames) {
    // ... the trust rules, unchanged
    for (String name : cameraNames) {
      Limelight camera = new Limelight(name).withPoseEstimateConfigMT2(trust);
      cameras.add(camera);
      if (Utils.isSimulation()) {
        // A pretend Limelight 4 that answers to the same name.
        simCameras.add(
            new LimelightSim(camera, LimelightHardware.LIMELIGHT_4)
                .withCameraPose(simCameraOnRobot)
                .withFieldMap(FieldMap.fromDeployDirectory("field")));
      }
    }
    Scheduler.getDefault().addPeriodic(() -> update());
  }

  private void update() {
    Pose2d pose = drivetrain.getPose();
    Limelight.setSharedRobotOrientation(pose.getRotation());

    // The simulator's robot is exactly where its wheels say, so the drivetrain's pose is the
    // truth. Take a picture from there. Never runs on the robot: the list is empty.
    for (LimelightSim simCamera : simCameras) {
      simCamera.update(pose);
      simCamera.logTelemetry();
    }

    // ... the camera loop, unchanged
  }`}
        />
        <Box variant="alert-info" title="What the simulator can show">
          <p>
            The simulator shows the rules working: which pictures pass, which
            fail and why. It cannot show vision fixing drift, because the
            simulated wheels never slip. That part needs the real robot.
          </p>
        </Box>

        <p>The finished file, with its imports:</p>
        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/mechanisms/Vision.java"
          title="Vision.java"
          collapsed
          code={`package first.robot.mechanisms;

import com.ctre.phoenix6.Utils;
import com.limelightvision.FieldMap;
import com.limelightvision.Limelight;
import com.limelightvision.PoseEstimate;
import com.limelightvision.PoseEstimateConfig;
import com.limelightvision.PoseEstimateType;
import com.limelightvision.sim.LimelightHardware;
import com.limelightvision.sim.LimelightSim;
import java.util.ArrayList;
import java.util.List;
import org.wpilib.command3.Scheduler;
import org.wpilib.math.geometry.Pose2d;
import org.wpilib.math.geometry.Pose3d;
import org.wpilib.math.geometry.Rotation3d;

/**
 * Feeds AprilTag sightings from every Limelight on the robot into the drivetrain's pose estimator,
 * so the camera pulls odometry back toward the truth. LimelightLib filters each sighting and works
 * out how much to trust it; this class sets the rules and passes along what passes.
 *
 * <p>A camera drives nothing, so this is not a {@code Mechanism}. It runs from the scheduler's
 * periodic list instead, every loop and in every mode. In simulation it also runs one pretend
 * camera per real one.
 */
public class Vision {
  private final CommandSwerveDrivetrain drivetrain;
  private final List<Limelight> cameras = new ArrayList<>();
  private final List<LimelightSim> simCameras = new ArrayList<>();

  // Where the camera sits on the robot, for the simulator only: meters forward, left and up from
  // the center. On the robot, the camera's web interface holds this.
  private final Pose3d simCameraOnRobot = new Pose3d(0.3, 0.0, 0.25, Rotation3d.ZERO);

  /**
   * @param drivetrain the drivetrain whose pose estimate the cameras correct
   * @param cameraNames each camera's NetworkTables name, exactly as set in its web interface
   */
  public Vision(CommandSwerveDrivetrain drivetrain, String... cameraNames) {
    this.drivetrain = drivetrain;
    // The rules for every MegaTag2 sighting, starting from Limelight's defaults.
    PoseEstimateConfig trust =
        PoseEstimateConfig.defaultMT2()
            // Past 4 meters a tag is too small in the picture to trust.
            .withMaxAvgTagDistance(4.0)
            // How far off one tag one meter away might be, in meters. The library grows it with
            // distance and shrinks it with more tags. Bigger means calmer. If the pose jumps
            // around on your robot, raise it.
            .withStdDevXY(0.5);
    for (String name : cameraNames) {
      Limelight camera = new Limelight(name).withPoseEstimateConfigMT2(trust);
      cameras.add(camera);
      if (Utils.isSimulation()) {
        // A pretend Limelight 4 that answers to the same name.
        simCameras.add(
            new LimelightSim(camera, LimelightHardware.LIMELIGHT_4)
                .withCameraPose(simCameraOnRobot)
                .withFieldMap(FieldMap.fromDeployDirectory("field")));
      }
    }
    Scheduler.getDefault().addPeriodic(() -> update());
  }

  private void update() {
    Pose2d pose = drivetrain.getPose();
    // MegaTag2 needs the heading. One write reaches every camera.
    Limelight.setSharedRobotOrientation(pose.getRotation());

    // The simulator's robot is exactly where its wheels say, so the drivetrain's pose is the
    // truth. Take a picture from there. Never runs on the robot: the list is empty.
    for (LimelightSim simCamera : simCameras) {
      simCamera.update(pose);
      simCamera.logTelemetry();
    }

    for (Limelight camera : cameras) {
      // Every picture since the last loop that passed the rules, oldest first.
      PoseEstimate[] accepted = camera.readAcceptedPoseEstimates(PoseEstimateType.MT2_WPIBLUE);
      for (PoseEstimate estimate : accepted) {
        // The picture's own timestamp and the library's own standard deviations.
        drivetrain.addVisionMeasurement(estimate.pose, estimate.timestampSeconds, estimate.stdDevs);
      }
      // Accepted and rejected poses, and why, under limelight/<camera name>.
      camera.logTelemetry();
    }
  }
}`}
        />
      </LessonSection>

      <LessonSection id="start-it-in-robot" title="Start it in Robot">
        <p>
          Add one field to <code>Robot</code>, under the drivetrain. An OpMode
          is thrown away on every mode switch, and vision has to keep correcting
          in every mode.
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
          Start with the simulator. Run <strong>Simulate Robot Code</strong>,
          enable Teleop, and open AdvantageScope. Put{" "}
          <code>Drivetrain/Pose</code> and{" "}
          <code>limelight/limelight/MT2_WPIBLUE/accepted</code> on the 2D field,
          and watch{" "}
          <code>limelight/limelight/MT2_WPIBLUE/rejectionReasons</code>.
        </p>
        <ol className="ml-5 list-decimal space-y-3">
          <li>Drive to about two meters from a tag, facing it.</li>
          <li>Back away past four meters, then close in again.</li>
        </ol>
        <Box variant="alert-success" title="You should see">
          <p>
            Near the tag, an accepted pose on top of the drivetrain&apos;s and
            no reason logged. Past four meters the accepted pose disappears and
            the reason reads <code>TAG_DISTANCE</code>. Both come back when you
            close in. If nothing ever shows up, check that{" "}
            <code>field.fmap</code> is in <code>src/main/deploy</code>.
          </p>
        </Box>

        <p>
          Then the real robot. Deploy, put it on the floor with a tag in view,
          and repeat the same two steps with the same keys.
        </p>
        <Box variant="alert-success" title="You should see">
          <p>
            The same thing as in simulation. Then disable, and push the robot a
            meter by hand with the tag in view: <code>Drivetrain/Pose</code>{" "}
            follows the camera back to where the robot really is.
          </p>
        </Box>
      </LessonSection>

      <Quiz
        questions={[
          {
            id: 1,
            question:
              "Why does Vision.java ask every camera for MegaTag2, even with three tags in view?",
            options: [
              "MegaTag1 is only available in simulation",
              "MegaTag2 takes the gyro's heading as given and solves only position, and the gyro knows heading better than a picture",
              "MegaTag2 needs fewer standard deviations",
              "MegaTag1 cannot see more than one tag",
            ],
            correctAnswer: 1,
            explanation:
              "MegaTag1 solves heading from the tags, but the defaults ignore that heading anyway, because the gyro is better. MegaTag2 uses the gyro's heading and works with a single tag.",
          },
          {
            id: 2,
            question: "What does readAcceptedPoseEstimates hand back?",
            options: [
              "The newest picture only, even if it was already used",
              "Every picture since the last call, including the ones that broke a rule",
              "Every picture since the last call that passed the rules, oldest first",
              "One averaged pose for the whole loop",
            ],
            correctAnswer: 2,
            explanation:
              "Camera pictures and robot loops do not line up. Some loops see no new picture and some see two. The call hands you exactly what arrived, minus what the config threw out.",
          },
          {
            id: 3,
            question:
              "A picture of one tag 5 meters away arrives. What happens to it?",
            options: [
              "It is accepted with a large standard deviation",
              "withMaxAvgTagDistance(4.0) rejects it with TAG_DISTANCE, so it never reaches the drivetrain",
              "It is accepted, because MegaTag2 has no rules",
              "The camera switches to MegaTag1 for it",
            ],
            correctAnswer: 1,
            explanation:
              "The config's distance rule throws it out. logTelemetry() still records it under rejected, with TAG_DISTANCE as the reason, so you can see it happen.",
          },
          {
            id: 4,
            question:
              "Why does addVisionMeasurement take estimate.timestampSeconds instead of the current time?",
            options: [
              "The current time is not available inside a periodic method",
              "The estimator rejects any measurement stamped with the current time",
              "The timestamp tells the estimator which camera sent the picture",
              "The picture was taken before your code saw it, so the sighting belongs to that earlier moment",
            ],
            correctAnswer: 3,
            explanation:
              "A picture takes time to process and arrive, and the robot keeps moving. The estimator needs to know when it was taken to place the sighting correctly.",
          },
          {
            id: 5,
            question:
              "In the simulator, the accepted pose lines up with the drivetrain's but never pulls it anywhere. Why?",
            options: [
              "LimelightSim only sends rejected pictures",
              "addVisionMeasurement is skipped in simulation",
              "The simulated wheels never slip, so the drivetrain's pose is already the truth the pretend camera photographs from",
              "The field map is missing",
            ],
            correctAnswer: 2,
            explanation:
              "The pretend camera takes pictures from the drivetrain's own pose, and in simulation that pose is exact. There is no drift to fix. Checking the correction takes the real robot.",
          },
          {
            id: 6,
            question:
              "Why is Vision a field on Robot rather than something an OpMode creates?",
            options: [
              "OpMode constructors run before the drivetrain exists",
              "An OpMode is thrown away on a mode switch, and odometry has to keep being corrected in every mode",
              "Only Robot is allowed to construct a Limelight",
              "Vision only matters during autonomous, which Robot owns",
            ],
            correctAnswer: 1,
            explanation:
              "Each OpMode is built when its mode is picked and thrown away when the mode changes. Odometry drifts in every mode, so Vision lives on Robot, which lasts through all of them.",
          },
        ]}
      />
    </PageTemplate>
  );
}
