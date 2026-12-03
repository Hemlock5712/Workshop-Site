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
 * (`Sighting` record, `samplePoseAt`, `CoordinateSystem` conversion). Goals,
 * in order: simple for a beginner; one chosen tag is the source of truth, so
 * noise from other tags cannot move the goal; a spot recorded at each tag on
 * calibration day, both alliances, so no alliance flip.
 *
 * `Vision` keeps the newest frame of the loop. `whereTagSays(id)` loops over
 * its `fiducialTargets` and returns `getRobotPose_FieldSpace()` for that tag
 * (per-tag MegaTag1, `t6r_fs`, no gyro), only when `fielded` (an unplaced tag
 * reads as an all-zero pose) and ambiguity is under 0.7 (Limelight's
 * documented limit, and the vision lesson's). `alignToTag` is a coroutine:
 * wait for the tag, goal = `getPose().plus(spot.minus(tagSays))`, await
 * `driveToPoint(goal).withShouldFlip(() -> false)`, yield, repeat. The goal
 * is relative, so Limelight's field origin cancels and no shift is needed.
 * BLine cannot move a waypoint mid-drive (`Path.Waypoint` is a record and the
 * path is prepared on start), so the goal is refreshed between drives. The
 * yield matters: `waitUntil` and `await` can both return without yielding.
 *
 * Research, December 2026: LimelightLib 2 alpha-7 javadoc says
 * `robotPoseFieldSpace` is "MegaTag1, this tag only" in right-handed NWU with
 * CCW yaw in degrees; the JSON spec lists the per-fiducial order as
 * (x, y, z, pitch, yaw, roll) while the library reads index 5 as yaw. The
 * page's first check turns the robot to settle that on hardware. Built and
 * run through `RobotSimTest`; not run on a camera.
 */
export default function AlignToTag() {
  return (
    <PageTemplate
      title="Align to Tag"
      lede="Hold a button and the robot drives to a spot you recorded at one AprilTag."
      needs={[
        <>
          <strong>Drive to Point</strong> and <strong>Coroutines</strong>. This
          lesson uses both.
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
      time="10 minutes"
    >
      <p>
        Drive to Point drives on the field pose, which mixes every tag the
        camera sees. Tags on a real field are often mounted a little off. The
        red side is never off in the same way as the blue side.
      </p>
      <p>
        So we pick one tag and make it the boss. On calibration day, we park the
        robot where it scores and write down what that tag says. To drive back,
        we ask the same tag again. If the tag is 3 cm off, it is 3 cm off both
        times, and the robot still ends up on the spot.
      </p>

      <LessonSection id="ask-one-tag" title="Ask one tag">
        <p>
          Each picture from the Limelight lists every tag it saw. For each tag,
          it also says where the robot is, using that tag alone.{" "}
          <code>Vision</code> keeps the newest picture, and{" "}
          <code>whereTagSays</code> looks through it for one tag.
        </p>

        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/mechanisms/Vision.java"
          highlightLines={[
            4, 5, 8, 13, 14, 15, 16, 17, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31,
            32, 33, 34,
          ]}
          code={`public class Vision {
  // ... drivetrain and cameras, unchanged

  // The newest picture from this loop, for Align to Tag. Empty when no picture came in.
  private LimelightResults newestFrame = null;

  private void update() {
    newestFrame = null;
    // ... the rest of update, unchanged
  }

  private void addFrame(Limelight camera, LimelightResults frame) {
    newestFrame = frame;
    for (FiducialTarget tag : frame.fiducialTargets) {
      Telemetry.getTable("Vision")
          .log("PoseFromTag" + tag.fiducialId, tag.getRobotPose_FieldSpace().toPose2d());
    }

    // ... the rest of addFrame, unchanged
  }

  public Optional<Pose2d> whereTagSays(int tagId) {
    if (newestFrame == null) {
      return Optional.empty();
    }
    for (FiducialTarget tag : newestFrame.fiducialTargets) {
      // Skip a tag Limelight could not place (its pose is all zeros) or one seen at an angle where
      // its answer may be flipped. Above 0.7 ambiguity is not reliable.
      if (tag.fiducialId == tagId && tag.fielded && tag.ambiguity < 0.7) {
        return Optional.of(tag.getRobotPose_FieldSpace().toPose2d());
      }
    }
    return Optional.empty();
  }
}`}
        />

        <p>
          Other tags in the picture are skipped, so they can never move the
          goal. The 0.7 ambiguity limit is the same one LimelightLib uses by
          default for a lone tag. The for loop in <code>addFrame</code> also
          logs every tag as <code>Vision/PoseFromTag</code> plus its number. You
          will read that when you record a spot.
        </p>
      </LessonSection>

      <LessonSection id="drive-to-the-spot" title="Drive to the spot">
        <p>
          Add <code>alignToTag</code> to <code>CommandSwerveDrivetrain</code>,
          under <code>driveToPoint</code>. It is a coroutine that repeats four
          steps:
        </p>
        <ol className="ml-5 list-decimal space-y-2">
          <li>Wait until the camera sees the tag.</li>
          <li>Ask the tag how far the robot is from the spot.</li>
          <li>
            Add that to where odometry says the robot is. That is the goal.
          </li>
          <li>Drive there with Drive to Point, then look again.</li>
        </ol>

        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/mechanisms/CommandSwerveDrivetrain.java"
          highlightLines={[
            4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18,
          ]}
          code={`public class CommandSwerveDrivetrain extends TunerSwerveDrivetrain implements Mechanism {
  // ... everything up to driveToPoint, unchanged

  public Command alignToTag(Vision vision, int tagId, Pose2d spot) {
    return run(coroutine -> {
          while (true) {
            coroutine.waitUntil(() -> vision.whereTagSays(tagId).isPresent());
            Pose2d tagSays = vision.whereTagSays(tagId).get();
            // How far the tag says we are from the spot, added to where odometry says we are.
            Pose2d goal = getPose().plus(spot.minus(tagSays));
            // The goal is already a real spot in odometry, so never turn it around for red.
            coroutine.await(driveToPoint(goal).withShouldFlip(() -> false));
            // Already on the spot, the drive ends at once. Wait one loop before looking again.
            coroutine.yield();
          }
        })
        .named("alignToTag");
  }

  // ... the rest, unchanged
}`}
        />

        <p>
          <code>spot.minus(tagSays)</code> is the distance still to go, as the
          tag sees it. Each drive gets the robot closer, and each new look fixes
          what is left. If the camera loses the tag partway, that drive finishes
          on the wheels. If the camera cannot see the tag, the robot waits. The
          path gains are the ones from{" "}
          <Link href="/bline#builder" className={linkStyle}>
            BLine Paths
          </Link>
          .
        </p>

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
          The numbers in the example are a placeholder. Replace them with yours.
          They may look nothing like <code>Drivetrain/Pose</code>, because
          Limelight measures from the center of the field. That is fine, since
          only the difference between two readings is used. Record again at each
          event, because every field is built a little differently.
        </p>
      </LessonSection>

      <LessonSection id="check-your-work" title="Check your work">
        <ol className="ml-5 list-decimal space-y-3">
          <li>
            Tape a printed tag 26 to a wall at the height the field drawing
            gives. Disabled, push the robot about 1.5 m out and watch{" "}
            <code>Vision/PoseFromTag26</code>. Turn the robot a little to its
            left.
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
            <li>The heading grow as the robot turns left.</li>
            <li>
              The robot drive to the spot you pushed it to, maybe in two or
              three short moves, and stop.
            </li>
            <li>
              The robot finish its move with the camera covered, then finish the
              job once you uncover it.
            </li>
          </ul>
        </Box>

        <p>
          If the heading shrinks as the robot turns left, Limelight is reporting
          the angles in a different order. Stop and fix that before the robot
          drives.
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
              "Nowhere. The command waits because the tag is off",
            ],
            correctAnswer: 2,
            explanation:
              "The spot was recorded with the same tag, so it already includes the 3 cm. Both readings are off the same way, and the error cancels.",
          },
          {
            id: 2,
            question:
              "Tag 25 is also in the picture and reads 10 cm off. What does it do to the goal?",
            options: [
              "Nothing. whereTagSays only returns tag 26",
              "It moves the goal 10 cm",
              "It moves the goal 5 cm, the average of the two",
              "It stops the drive",
            ],
            correctAnswer: 0,
            explanation:
              "The for loop skips every tag except the one asked for. Only tag 26 sets the goal.",
          },
          {
            id: 3,
            question:
              "The camera loses the tag halfway through a drive. What happens?",
            options: [
              "The robot stops at once and waits",
              "The robot drives toward the field origin",
              "The command ends with an error",
              "That drive finishes on the wheels, then the robot waits to see the tag again",
            ],
            correctAnswer: 3,
            explanation:
              "The goal was set when the drive started, so the wheels carry it there. The next loop waits until the tag is back before driving again.",
          },
          {
            id: 4,
            question: "Why does alignToTag turn the alliance flip off?",
            options: [
              "BLine cannot flip a path built in code",
              "Each spot is recorded at its own tag, so a red tag already has its own red spot",
              "The flip only works in autonomous",
              "The red tags are always mounted better",
            ],
            correctAnswer: 1,
            explanation:
              "Flipping a blue spot onto the red side would use the blue tag's calibration for a red tag. Recording both sides gives each tag its own spot.",
          },
        ]}
      />
    </PageTemplate>
  );
}
