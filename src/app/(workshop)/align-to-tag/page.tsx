import PageTemplate from "@/components/PageTemplate";
import LessonSection from "@/components/lesson/LessonSection";
import CodeBlock from "@/components/CodeBlock";
import Box from "@/components/Box";
import Quiz from "@/components/Quiz";
import Link from "next/link";
import { lessonMetadata } from "@/lib/lessonMetadata";

export const metadata = lessonMetadata("/align-to-tag");

const linkStyle =
  "text-[var(--accent)] underline hover:no-underline font-medium";

/**
 * Written against Workshop-Code `swerve-align-to-tag`, one commit on
 * `swerve-vision`.
 *
 * December 2026, owner's design, replacing the November tag-frame version
 * (`Sighting` record, `samplePoseAt`, `CoordinateSystem` conversion of target
 * space). Owner's goals, in order: simple for a beginner; a spot recorded at
 * each tag on calibration day so a tag mounted off its drawing still works;
 * a separate recording per tag on both alliances, so no alliance flip.
 *
 * `Vision.rememberEachTag` loops over `frame.fiducialTargets` and keeps, per
 * tag ID, `FiducialTarget.getRobotPose_FieldSpace()` shifted by half the field
 * (Limelight field space is center origin; read off the alpha-7 jar, the
 * getter copies the raw array with no axis change) and the drivetrain's
 * `getPose()` at that moment. `poseFromTag(id)` is that answer plus the wheel
 * motion since, or `getPose()` if the tag was never seen. That is the owner's
 * "the tag when you see it, else the last value, else the global pose".
 *
 * The recorded spot and the drive both read the same per-tag pose, so a
 * mounting error, and even a wrong field-origin shift, cancels. Only the
 * never-seen fallback depends on the shift, which the page's first check
 * compares against `Drivetrain/Pose`. Known limits: `getPose()` is the fused
 * pose, so a multi-tag correction between pictures of the tag reads as wheel
 * motion, and the wheel pose is taken at processing time rather than with
 * `samplePoseAt`, which costs a few centimeters at speed. Accepted for
 * simplicity. Built and run through `RobotSimTest`; not run on a camera.
 */
export default function AlignToTag() {
  return (
    <PageTemplate
      title="Align to Tag"
      lede="Hold a button and the robot drives to a spot you recorded at one AprilTag."
      needs={[
        <>
          <strong>Drive to Point</strong>. This lesson is the same path with a
          different pose.
        </>,
        <>
          <strong>Vision</strong>, working on the real robot. There is no camera
          in the simulator.
        </>,
        <>
          A printed tag 26 on a wall, and room to drive two meters out from it.
        </>,
      ]}
      branch="swerve-align-to-tag"
      time="12 minutes"
    >
      <p>
        Drive to Point drives on the field pose. That pose mixes every tag the
        camera sees with the wheels. It is good, but tags on a real field are
        often mounted a little off. The red side is never off in the same way as
        the blue side.
      </p>
      <p>
        So we do two things. On calibration day, we park the robot where it
        scores and record the spot, one tag at a time. Then, to drive back, we
        listen to that one tag only. If the tag is 3 cm off, it is 3 cm off on
        both days, and the robot still ends up on the spot.
      </p>

      <LessonSection id="ask-one-tag" title="Ask one tag">
        <p>
          Each picture from the Limelight lists every tag it saw. For each one,
          it also says where the robot is, using that tag alone. A for loop in{" "}
          <code>Vision</code> saves that answer for every tag, along with where
          the wheels said the robot was at the same moment.
        </p>

        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/mechanisms/Vision.java"
          highlightLines={[
            4, 5, 6, 7, 9, 10, 14, 15, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29,
            30, 31, 32, 33, 35, 36, 37, 38, 39, 40, 41, 42,
          ]}
          code={`public class Vision {
  // ... drivetrain and cameras, unchanged

  // For Align to Tag, by tag ID: where that one tag last said the robot was, and where the wheels
  // said the robot was at the same moment.
  private final Map<Integer, Pose2d> poseFromTag = new HashMap<>();
  private final Map<Integer, Pose2d> wheelPoseAtTag = new HashMap<>();

  // This season's field, for its size.
  private static final Field FIELD = Field.loadField(Fields.DEFAULT_FIELD);

  private void addFrame(Limelight camera, LimelightResults frame) {
    PoseEstimate estimate = camera.getPoseEstimate(frame, PoseEstimateType.MT1_WPIBLUE);
    // Before the trust checks below, so Align to Tag hears from every tag the camera sees.
    rememberEachTag(frame);

    // ... the rest of addFrame, unchanged
  }

  private void rememberEachTag(LimelightResults frame) {
    for (FiducialTarget tag : frame.fiducialTargets) {
      // Limelight measures from the center of the field. WPILib measures from the blue corner.
      Pose2d fromCenter = tag.getRobotPose_FieldSpace().toPose2d();
      Pose2d pose =
          new Pose2d(
              fromCenter.getX() + FIELD.getFieldLength() / 2,
              fromCenter.getY() + FIELD.getFieldWidth() / 2,
              fromCenter.getRotation());
      poseFromTag.put(tag.fiducialId, pose);
      wheelPoseAtTag.put(tag.fiducialId, drivetrain.getPose());
      Telemetry.getTable("Vision").log("PoseFromTag" + tag.fiducialId, pose);
    }
  }

  public Pose2d poseFromTag(int tagId) {
    Pose2d lastSeen = poseFromTag.get(tagId);
    if (lastSeen == null) {
      return drivetrain.getPose();
    }
    Transform2d movedSince = drivetrain.getPose().minus(wheelPoseAtTag.get(tagId));
    return lastSeen.plus(movedSince);
  }
}`}
        />

        <p>
          <code>poseFromTag</code> answers in three steps. If the camera sees
          the tag, the answer is what the tag says. If the camera lost it, the
          answer is the last thing the tag said, plus how far the wheels have
          moved since. If the camera never saw it, the answer is the normal
          field pose.
        </p>
      </LessonSection>

      <LessonSection id="drive-on-the-tag" title="Drive on the tag">
        <p>
          Add <code>alignToTag</code> to <code>CommandSwerveDrivetrain</code>,
          under <code>driveToPoint</code>. It is the same one-waypoint path, but
          BLine reads the robot&apos;s pose from <code>poseFromTag</code>{" "}
          instead of from odometry. The gains are the ones from{" "}
          <Link href="/bline#builder" className={linkStyle}>
            BLine Paths
          </Link>
          .
        </p>

        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/mechanisms/CommandSwerveDrivetrain.java"
          highlightLines={[
            4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18,
          ]}
          code={`public class CommandSwerveDrivetrain extends TunerSwerveDrivetrain implements Mechanism {
  // ... everything up to driveToPoint, unchanged

  public FollowPath alignToTag(Vision vision, int tagId, Pose2d spot) {
    return new FollowPath.Builder(
            DriveType.SWERVE,
            this,
            () -> vision.poseFromTag(tagId), // where this one tag says the robot is
            pose -> {}, // never reset the drivetrain's pose to one tag's answer
            () -> getRobotVelocity(),
            velocities -> driveRobotRelative(velocities),
            new PIDController(2.0, 0.0, 0.0),
            new PIDController(3.0, 0.0, 0.0),
            new PIDController(0.2, 0.0, 0.0))
        // The spot was recorded at this exact tag, so it is already right on either alliance.
        .withShouldFlip(() -> false)
        .build(new Path(new Path.Waypoint(spot)));
  }

  // ... the rest, unchanged
}`}
        />

        <Box variant="alert-info" title="No alliance flip">
          <p>
            Paths and Drive to Point are drawn for blue and turned around on
            red. Align to Tag is not. Every spot is recorded at its own tag, so
            a red tag gets its own red spot.
          </p>
        </Box>
      </LessonSection>

      <LessonSection id="record-your-spots" title="Record your spots">
        <p>
          Do this on calibration day, for every tag you will line up on, on both
          alliances.
        </p>
        <ol className="ml-5 list-decimal space-y-3">
          <li>
            Disable the robot. Push it by hand to exactly where it should score
            or pick up, with the camera on the tag.
          </li>
          <li>
            Read <code>Vision/PoseFromTag26</code> in AdvantageScope or Elastic:
            X, Y and the heading in degrees.
          </li>
          <li>
            Type them into a binding in <code>TeleopOpMode</code>. Use{" "}
            <code>Rotation2d.fromDegrees(...)</code> for the heading.
          </li>
        </ol>
        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/opmode/TeleopOpMode.java"
          highlightLines={[6, 7, 8, 9, 10, 11, 12, 13]}
          code={`  public TeleopOpMode(Robot robot) {
    // ... everything up to the Drive to Point bindings, unchanged
    robot.driver.a().whileTrue(robot.drivetrain.driveToPoint(Pose2d.ZERO));
    robot.driver.b().whileTrue(robot.drivetrain.driveToPoint(new Pose2d(3, 2, Rotation2d.PI)));

    // Hold X to drive to the spot recorded at tag 26 on the blue hub. Record your own spots on
    // calibration day, one per tag, on both alliances.
    robot
        .driver
        .x()
        .whileTrue(
            robot.drivetrain.alignToTag(robot.vision, 26, new Pose2d(3.0, 4.0, Rotation2d.ZERO)));
  }`}
        />
        <p>
          The numbers in the example are a starting point, about 1 m out from
          tag 26. Replace them with yours. Record again at each event before the
          first match, because every field is built a little differently.
        </p>
      </LessonSection>

      <LessonSection id="check-your-work" title="Check your work">
        <ol className="ml-5 list-decimal space-y-3">
          <li>
            Tape a printed tag 26 to a wall at the height the field drawing
            gives. Point the robot straight at it and turn the robot on.
          </li>
          <li>
            Push the robot about 1.5 m out, square to the tag. Compare{" "}
            <code>Vision/PoseFromTag26</code> with <code>Drivetrain/Pose</code>.
          </li>
          <li>
            Record your spot as above and deploy. Park 2 to 3 m away at an
            angle, enable Teleop and hold <strong>X</strong>.
          </li>
          <li>
            Back up, hold <strong>X</strong> again, and cover the camera halfway
            in.
          </li>
        </ol>

        <Box variant="alert-success" title="You should see">
          <ul className="ml-5 list-disc space-y-2">
            <li>
              The two poses within a few centimeters of each other, near X =
              2.5, Y = 4.0, heading 0°.
            </li>
            <li>
              The robot drive to the spot you pushed it to, and stop on its own.
            </li>
            <li>
              The robot finish the drive with the camera covered, close to the
              same spot.
            </li>
          </ul>
        </Box>

        <p>
          If <code>PoseFromTag26</code> is about half a field away from{" "}
          <code>Drivetrain/Pose</code>, the shift in{" "}
          <code>rememberEachTag</code> is wrong. Recorded spots still work, but
          a tag the camera never saw sends the robot the wrong way. Fix it
          before you go on.
        </p>
      </LessonSection>

      <Quiz
        questions={[
          {
            id: 1,
            question:
              "Tag 26 is mounted 3 cm left of where the field drawing puts it. Where does the robot stop?",
            options: [
              "3 cm left of the spot",
              "3 cm right of the spot",
              "On the spot you recorded",
              "Nowhere. The command ends because the tag is off",
            ],
            correctAnswer: 2,
            explanation:
              "The spot was recorded with the same tag, so it already includes the 3 cm. Recording and driving are off in the same way, and the error cancels.",
          },
          {
            id: 2,
            question:
              "The camera loses the tag 40 cm from the spot and does not get it back. What happens?",
            options: [
              "The robot finishes on its wheels, from the last thing the tag said",
              "The robot stops where it is and waits for the tag",
              "The robot drives on toward the field origin",
              "The command ends with an error",
            ],
            correctAnswer: 0,
            explanation:
              "poseFromTag is the last answer from that tag plus how far the wheels have moved since. With no new picture, it keeps going from the last one.",
          },
          {
            id: 3,
            question: "Why does alignToTag turn the alliance flip off?",
            options: [
              "BLine cannot flip a path built in code",
              "The flip only works on paths drawn in the editor",
              "The red tags are always mounted better than the blue tags",
              "Each spot is recorded at its own tag, so a red tag already has its own red spot",
            ],
            correctAnswer: 3,
            explanation:
              "Flipping a blue spot onto the red side would use the blue tag's calibration for a red tag. Recording both sides gives each tag its own spot.",
          },
          {
            id: 4,
            question: "Where do the numbers for a spot come from?",
            options: [
              "A tape measure from the tag, converted to meters",
              "Vision/PoseFromTag for that tag, read with the robot parked on the spot",
              "The field drawing's tag layout",
              "Drivetrain/Pose after driving there with Drive to Point",
            ],
            correctAnswer: 1,
            explanation:
              "The robot drives on what that one tag says. Recording what the same tag says, with the robot parked on the spot, makes the two match.",
          },
        ]}
      />
    </PageTemplate>
  );
}
