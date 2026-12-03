import PageTemplate from "@/components/PageTemplate";
import LessonSection from "@/components/lesson/LessonSection";
import CodeBlock from "@/components/CodeBlock";
import Box from "@/components/Box";
import Quiz from "@/components/Quiz";
import TagPoseExplainer from "@/components/TagPoseExplainer";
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
 * `Vision` logs every tag's own answer as `Vision/<camera>/PoseFromTag<id>` for
 * calibration day. `TagPose` makes its own `Limelight` for the camera and
 * reads `getLatestResults()`, which peeks (`getAtomic`) and does not drain the
 * queue `Vision` reads, so no frame list or `Optional` is needed. It takes
 * `getRobotPose_FieldSpace()` for its tag
 * (per-tag MegaTag1, `t6r_fs`, no gyro), only when `fielded` (an unplaced tag
 * reads as an all-zero pose) and ambiguity is under 0.7 (Limelight's
 * documented limit, and the vision lesson's). `TagPose` holds one value,
 * `goal`: where odometry says the spot is, set to
 * `getPose().plus(spot.minus(tagSays))` whenever the tag is seen. It hands
 * BLine `spot.plus(getPose().minus(goal))` as the pose, on a second
 * `FollowPath.Builder` with a fixed one-waypoint path to `spot` and no flip.
 * That equals tagSaid composed with the wheel motion since, so the tag
 * corrects the drive every loop in one smooth motion. Never seen: it reports
 * `spot` and nothing moves. The goal is relative, so Limelight's field origin
 * cancels. No BLine change: the builder already takes a pose supplier, and
 * BLine fixes the endpoint at start (`Follower.initialize`) while reading the
 * pose every loop. An endpoint supplier was considered and dropped: it would
 * mean re-preparing translation, rotation, flip and events each loop. The
 * earlier coroutine loop (drive, stop, look again) was dropped for
 * stop-and-go motion.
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
          <strong>Drive to Point</strong>. This lesson drives the same kind of
          path.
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
      time="14 minutes"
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
          it also says where the robot is, using that tag alone. Log that answer
          for every tag in <code>addFrame</code>, so you can read it when you
          record a spot.
        </p>

        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/mechanisms/Vision.java"
          highlightLines={[5, 6, 7, 8, 9]}
          code={`public class Vision {
  // ... everything up to addFrame, unchanged

  private void addFrame(Limelight camera, LimelightResults frame) {
    // Under the camera's name, so two cameras that see the same tag each keep their own answer.
    TelemetryTable cameraTable = Telemetry.getTable("Vision").getTable(camera.getName());
    for (FiducialTarget tag : frame.fiducialTargets) {
      cameraTable.log("PoseFromTag" + tag.fiducialId, tag.getRobotPose_FieldSpace().toPose2d());
    }

    // ... the rest of addFrame, unchanged
  }
}`}
        />

        <p>
          Each tag lands under the camera&apos;s name, as{" "}
          <code>Vision/limelight/PoseFromTag26</code> for tag 26. This is the
          only change to <code>Vision</code>.
        </p>
      </LessonSection>

      <LessonSection id="drive-to-the-spot" title="Drive to the spot">
        <p>
          BLine needs two things: where the robot is going, and where the robot
          is now. The spot you recorded never moves, so that is where it goes.
          For where the robot is now, we ask the tag.
        </p>
        <p>
          Make a new file, <code>TagPose.java</code>, next to{" "}
          <code>Vision</code>. It asks the camera for its newest picture and
          looks for one tag. Other tags are skipped, so they can never move the
          goal. It remembers one thing: where odometry says the spot is. Then it
          tells BLine the robot is as far from the spot as odometry says it is
          from that goal.
        </p>

        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/mechanisms/TagPose.java"
          code={`public class TagPose {
  private final Limelight camera;
  private final CommandSwerveDrivetrain drivetrain;
  private final int tagId;
  private final Pose2d spot;

  // Where odometry says the spot is. Empty until the camera has seen the tag.
  private Pose2d goal = null;

  public TagPose(String cameraName, CommandSwerveDrivetrain drivetrain, int tagId, Pose2d spot) {
    // A second reader for the same camera. It only peeks at the newest picture, so Vision still
    // gets every frame.
    this.camera = new Limelight(cameraName);
    this.drivetrain = drivetrain;
    this.tagId = tagId;
    this.spot = spot;
  }

  public Pose2d get() {
    Pose2d odometrySays = drivetrain.getPose();
    for (FiducialTarget tag : camera.getLatestResults().fiducialTargets) {
      // Only our tag. Skip it if Limelight could not place it (its pose is all zeros) or saw it at
      // an angle where its answer may be flipped. Above 0.7 ambiguity is not reliable.
      if (tag.fiducialId == tagId && tag.fielded && tag.ambiguity < 0.7) {
        Pose2d tagSays = tag.getRobotPose_FieldSpace().toPose2d();
        // How far the spot is from where the tag says we are.
        Transform2d robotToSpot = spot.minus(tagSays);
        // Go that same distance from where odometry says we are. That is the spot, by odometry.
        goal = odometrySays.plus(robotToSpot);
      }
    }
    if (goal == null) {
      // Never seen: say we are already on the spot, so nothing moves.
      return spot;
    }
    // How far we are from the goal, by odometry.
    Transform2d goalToRobot = odometrySays.minus(goal);
    // Go that same distance from the spot. That is where we are, by the tag.
    return spot.plus(goalToRobot);
  }
}`}
        />

        <p>
          While the camera sees the tag, the goal updates every picture. If the
          camera loses the tag, the goal stays where it was, and the wheels
          carry the robot the rest of the way. The 0.7 ambiguity limit is the
          same one LimelightLib uses by default for a lone tag.
        </p>
        <p>
          If the camera never sees the tag, the robot does not move. So get
          close first, with Drive to Point or a path, and stop where the camera
          faces the tag. Then hold the button. The closer the last sighting is
          to the spot, the less the wheels have to guess.
        </p>

        <TagPoseExplainer />
        <p>
          Now add <code>alignToTag</code> to{" "}
          <code>CommandSwerveDrivetrain</code>, under <code>driveToPoint</code>.
          It is the same kind of path as Drive to Point, but BLine reads the
          robot&apos;s pose from <code>TagPose</code>. The gains are the ones
          from{" "}
          <Link href="/bline#builder" className={linkStyle}>
            BLine Paths
          </Link>
          .
        </p>

        <CodeBlock
          language="java"
          filename="src/main/java/first/robot/mechanisms/CommandSwerveDrivetrain.java"
          highlightLines={[
            4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19,
          ]}
          code={`public class CommandSwerveDrivetrain extends TunerSwerveDrivetrain implements Mechanism {
  // ... everything up to driveToPoint, unchanged

  public FollowPath alignToTag(String cameraName, int tagId, Pose2d spot) {
    TagPose tagPose = new TagPose(cameraName, this, tagId, spot);
    return new FollowPath.Builder(
            DriveType.SWERVE,
            this,
            () -> tagPose.get(), // where the robot is, by the tag
            pose -> {}, // never reset odometry to a pose measured by one tag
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
            Read <code>Vision/limelight/PoseFromTag26</code> in AdvantageScope
            or Elastic: X, Y and the heading in degrees.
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
            robot.drivetrain.alignToTag("limelight", 26, new Pose2d(3.0, 4.0, Rotation2d.ZERO)));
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
            <code>Vision/limelight/PoseFromTag26</code>. Turn the robot a little
            to its left.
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
              The robot drive to the spot you pushed it to in one smooth move,
              and stop.
            </li>
            <li>
              The robot still finish close to the spot with the camera covered.
            </li>
          </ul>
        </Box>

        <p>
          If the heading shrinks as the robot turns left, Limelight is reporting
          the angles in a different order. Stop and fix that before the robot
          drives. Near 180 degrees the number jumps from 179 to -179 as it turns
          left. That jump is fine; only a steady shrink means the order is
          wrong.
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
              "Nothing. TagPose only reads tag 26",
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
              "The robot keeps driving on its wheels toward the last goal",
            ],
            correctAnswer: 3,
            explanation:
              "TagPose keeps the last goal it worked out. With no new picture, odometry carries the robot the rest of the way.",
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
