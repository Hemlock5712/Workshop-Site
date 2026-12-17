import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lesson order, prev/next, the drawer and the syllabus are all derived from
  // one hand-maintained list in src/data/lessons.ts, and every entry there is
  // a route string. Nothing checked those strings against the routes that
  // actually exist, so a renamed folder or a typo'd slug shipped as a 404 that
  // only a reader would find. Stable since 15.5; this makes it a build error.
  typedRoutes: true,
  // Stable in Next 16. Matters here because the three playgrounds carry
  // dozens of hand-written useMemo / useCallback / memo calls, written by hand
  // precisely because those components re-render on every slider drag.
  //
  // `react-compiler-healthcheck` reported 121 of 121 components compiling with
  // no bailouts when this was turned on, including the playgrounds that mutate SVG through refs at
  // 60 Hz — which was the thing most likely to defeat it.
  //
  // Verifying this is harder than it should be. React 19 has useMemoCache
  // built in, so the emitted calls minify into a property access and grepping
  // the bundle for `_c(` or `compiler-runtime` finds nothing whether it ran or
  // not. The check that actually works is building both ways: client JS is
  // 15,061,017 bytes on versus 14,970,029 off, and the chunk digests differ.
  // The ~91 KB is the memoization bookkeeping.
  //
  // The compiler's diagnostics ship as eslint-plugin-react-hooks rules, so
  // `pnpm lint` is what says when an edit makes a component un-compilable.
  // `pnpm dlx react-compiler-healthcheck` is the standalone check.
  reactCompiler: true,
  experimental: {
    // TypeScript 7 is the Go port and does not ship the programmatic compiler
    // API Next reaches for by default; without this the build stops with
    // "TypeScript 7.0.2 does not provide the compiler API required by
    // Next.js". This makes Next shell out to the project's own tsc instead —
    // the same check, run a different way.
    useTypeScriptCli: true,
  },
  // cacheComponents (Next 16's merge of Dynamic IO, `use cache` and PPR) is
  // NOT on yet, and turning it on is a two-line change that needs one thing
  // first.
  //
  // Every lesson page renders a dozen `<CodeBlock>`s, and CodeBlock is now an
  // async Server Component that highlights with Shiki. Under cacheComponents
  // that reads as uncached data outside a Suspense boundary, and the build
  // fails on every code-bearing route — which is nearly all of them. The fix
  // is `"use cache"` inside CodeBlock so the highlighted markup is produced
  // once at build rather than treated as dynamic; Shiki output is a pure
  // function of (code, language, theme), so it is about as cacheable as
  // anything gets.
  //
  // Worth knowing before spending time on it: the site already prerenders
  // every route as static, so PPR has no dynamic holes to fill here. The gain is
  // the stricter correctness checking, not speed. It already earned its keep
  // once — it is what caught `new Date()` being called during the prerender of
  // the footer copyright, which would have frozen the year into static HTML.
  //
  //   cacheComponents: true,
  // Dev-only. Next blocks /_next/* requests whose Origin isn't localhost,
  // which silently breaks the HMR socket and the client chunks behind it when
  // you open the dev server from another device on the LAN (phone, second
  // laptop) — or from this machine's own LAN address. Ignored in production.
  //
  // A subnet wildcard rather than the single address this used to hold. The
  // literal `192.168.1.118` was correct when it was written and rotted the
  // next time the router handed out a lease: the machine came back as .119,
  // every /_next request from that origin started answering 403, and the
  // failure is invisible in a way that costs an hour. Nothing appears in the
  // dev-server output the browser is pointed at, there is no page error, and
  // the SSR'd HTML is perfect — so the page renders, and then simply doesn't
  // hydrate. What you see is a MENU button that does nothing and a home page
  // whose mechanism photos never fade in, because `MechanismStrip` holds them
  // at `opacity: 0` until an IntersectionObserver that never runs says
  // otherwise. Neither symptom points anywhere near this line.
  //
  // Next matches these per DNS label, so `*` fills exactly one octet
  // (`matchWildcardDomain` in next/dist/server/app-render/csrf-protection).
  // Both common private ranges are covered so this survives a move between
  // networks as well as a new lease.
  // `127.0.0.1` is in the list because Next's built-in allowance is the string
  // "localhost" and nothing else — the loopback IP is a different origin to
  // the browser and fails the same silent way.
  allowedDevOrigins: ["127.0.0.1", "192.168.*.*", "10.*.*.*"],
  images: {
    // Modern formats first — Next will pick the best one the browser accepts.
    // AVIF is ~30 % smaller than WebP on photos but slower to encode; WebP
    // covers the long tail. Browsers that support neither fall back to the
    // original.
    formats: ["image/avif", "image/webp"],
    // Next.js 15+ silently drops any <Image quality={…}> value that isn't on
    // this allowlist (and falls back to 75). The Gray Matter logo and the
    // sponsor logos request 95 so they read sharp on retina; keep 75 for the
    // mechanism photos so default callers don't change behaviour.
    qualities: [75, 90, 95, 100],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
      },
      // YouTube video stills. `VideoEmbed` renders maxresdefault.jpg as the
      // poster so the frame is 1280x720 rather than the 480x360 YouTube
      // picks for its own player.
      {
        protocol: "https",
        hostname: "i.ytimg.com",
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/events/static/:path*",
        destination: "https://us-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/events/:path*",
        destination: "https://us.i.posthog.com/:path*",
      },
    ];
  },
  // The two "options" survey pages were folded into the lessons that follow
  // them: the parts worth keeping (the AprilTag primer, camera mounting, the
  // logging-tool vocabulary) now live on the implementation pages. Both slugs
  // are printed on old slides, so they redirect rather than
  // 404. `skipTrailingSlashRedirect` below only suppresses Next's automatic
  // trailing-slash normalisation; it does not affect these.
  async redirects() {
    return [
      // Project Structure and Git and Pull Requests were cut in the owner's
      // November 2026 review: neither was needed before the first mechanism.
      {
        source: "/project-structure",
        destination: "/project-setup",
        permanent: true,
      },
      {
        source: "/git-workflow",
        destination: "/project-setup",
        permanent: true,
      },
      // PathPlanner was replaced by BLine in November 2026.
      {
        source: "/pathplanner",
        destination: "/bline",
        permanent: true,
      },
      // Pathfinding was retired in November 2026, with PathPlanner. A target
      // chosen at runtime is a field pose handed to Drive to Point.
      {
        source: "/dynamic-path-planning",
        destination: "/drive-to-point",
        permanent: true,
      },
      // Profiled Drive to Point was retired in November 2026: Drive to Point is
      // a BLine path now, and BLine profiles every path itself.
      {
        source: "/advanced-drive-to-point",
        destination: "/drive-to-point",
        permanent: true,
      },
      // Drive to Tag was retired in November 2026. Its successor, Align to
      // Tag, drives a BLine path in the tag's frame instead of a camera-space
      // loop of its own.
      {
        source: "/drive-to-tag-inline",
        destination: "/align-to-tag",
        permanent: true,
      },
      {
        source: "/logging-options",
        destination: "/conditions-and-logging",
        permanent: true,
      },
      // `/vision-options` was the hardware-and-comparison half of the old
      // two-page vision material, so it points at its successor rather than
      // at the code page.
      {
        source: "/vision-options",
        destination: "/vision-hardware",
        permanent: true,
      },
      // The Gemini-backed workshop chat was retired: a RAG index of these
      // pages went stale faster than the pages did. Its successor,
      // /ai-coding-assistant, taught an assistant to write robot code, and
      // was retired in December 2026 for the Extras & AI lessons, where the
      // assistant reads logs and never writes code. Both old slugs go
      // straight to the first of those lessons, so neither chains through
      // the other.
      {
        source: "/ai-assistant",
        destination: "/ai-log-review",
        permanent: true,
      },
      {
        source: "/ai-coding-assistant",
        destination: "/ai-log-review",
        permanent: true,
      },
      // The glossary page was a second copy of every definition, kept in sync
      // by hand, and not worth the upkeep. The definitions themselves survive
      // as the hover/focus tooltips in `GlossaryTerm.tsx`, so there is no
      // reference page to land on — old links go to the course opening, which
      // is the closest thing to "start here".
      // Robot.java was a lesson of its own until August 2026. The scheduler
      // call and the constructor were already taught on `/command-framework`,
      // so what actually remained was two `public final` fields, and those now
      // sit in the last section of Mechanisms alongside the classes they own.
      {
        source: "/robot-class",
        destination: "/mechanisms",
        permanent: true,
      },
      // Commands v3 calls a subsystem a Mechanism, and the lesson has been
      // titled "Mechanisms" for a while. The slug was the last thing still
      // saying "subsystem", and it is printed on old slides.
      {
        source: "/building-subsystems",
        destination: "/mechanisms",
        permanent: true,
      },
      // "Finish lines" was a metaphor and the lesson was titled "Finish
      // Conditions" anyway. Same reasoning as above: the old slug is on
      // printed slides.
      {
        source: "/finish-lines",
        destination: "/conditions-and-logging",
        permanent: true,
      },
      {
        // State Machines was retired in September 2026. `StateMachine` shipped
        // in alpha-6 and the lesson was written against it, but there is no
        // documentation worth pointing a student at and no Workshop-Code
        // branch behind the page. Coroutines is the nearest thing that answers
        // what the lesson was for: a routine that remembers where it is.
        source: "/state-based",
        destination: "/coroutines",
        permanent: true,
      },
      {
        // Command Composition was cut in the owner's November 2026 review.
        // Commands v3 composes with coroutines, and no Workshop-Code branch
        // used `Command.sequence`, `Command.race` or `.withTimeout`.
        source: "/chaining-commands",
        destination: "/coroutines",
        permanent: true,
      },
      {
        // Testing was cut in the owner's November 2026 review: no entry-level
        // team will write JUnit tests. It followed Logging, which now lives
        // in Conditions and Logging.
        source: "/testing",
        destination: "/conditions-and-logging",
        permanent: true,
      },
      {
        // Finish Conditions and Logging merged in the owner's November 2026
        // review: the getters are logged as soon as they are written.
        source: "/finish-conditions",
        destination: "/conditions-and-logging",
        permanent: true,
      },
      {
        source: "/logging-implementation",
        destination: "/conditions-and-logging",
        permanent: true,
      },
      {
        // Owner's review, November 2026: How Swerve Works became Swerve
        // Basics, and Swerve Calibration folded into Swerve Drive Tuning.
        source: "/swerve-prerequisites",
        destination: "/swerve-basics",
        permanent: true,
      },
      {
        source: "/swerve-calibration",
        destination: "/swerve-drive-tuning",
        permanent: true,
      },
      {
        source: "/glossary",
        destination: "/introduction",
        permanent: true,
      },
    ];
  },
  // This is required to support PostHog trailing slash API requests
  skipTrailingSlashRedirect: true,
};

export default nextConfig;
