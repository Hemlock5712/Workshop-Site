"use client";

import { AlertTriangle } from "lucide-react";
import { usePathname } from "next/navigation";
import { isApiChanging } from "@/data/lessons";

/**
 * Notice under the breadcrumb bar, in one of two states.
 *
 * The standing state is a hairline strip: the content tracks an in-progress
 * alpha, which is true of the whole site and always will be until the season
 * opens. It scrolls away on purpose. A permanent coloured bar trains people to
 * stop seeing coloured bars, including the ones that matter.
 *
 * The second state is the one that matters. A lesson or workshop carrying
 * `apiChanging` in `lessons.ts` uses field poses, and the WPILib 2027 beta moves
 * the field origin from the blue corner to field center, with red on the
 * left. A student cannot tell that by looking at the code.
 * Those pages get the strip in `--err`, which is exactly the "second hue earns
 * its keep" case globals.css describes. It is keyed off `lessons.ts` rather
 * than a per-page prop so that clearing it is one edit there.
 *
 * This is why the banner is a client component: it needs the route to know
 * which workshop it is sitting in.
 */
export default function AlphaBanner() {
  const pathname = usePathname();
  const apiChanging = isApiChanging(pathname);

  return (
    <div
      className="flex items-center justify-center gap-2.5 px-6 py-2 text-center lg:px-10"
      role="status"
      style={{
        background: "var(--bg2)",
        borderBottom: apiChanging
          ? "1px solid var(--err)"
          : "1px solid var(--rule-soft)",
      }}
    >
      <AlertTriangle
        className="h-3.5 w-3.5 shrink-0"
        aria-hidden="true"
        style={{ color: apiChanging ? "var(--err)" : "var(--accent)" }}
      />
      <span
        className="mono"
        style={{
          fontSize: "var(--text-micro)",
          letterSpacing: "0.08em",
          color: apiChanging ? "var(--err)" : "var(--tx3)",
        }}
      >
        {apiChanging
          ? "Alpha to Beta change: the 2027 beta puts 0,0 at field center with red on the left, so these poses will change."
          : "WPILib 2027 is still in alpha: these pages change as the APIs settle."}
      </span>
    </div>
  );
}
