"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import {
  mergeAttributionTouch,
  readAttributionFromBrowser,
  writeAttributionToBrowser,
} from "@/lib/attribution/storage";

function AttributionTrackerInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();

  useEffect(() => {
    const current = readAttributionFromBrowser();
    const params = new URLSearchParams(query);
    const referrer = typeof document !== "undefined" ? document.referrer : "";
    const { state, changed } = mergeAttributionTouch(current, {
      path: pathname,
      searchParams: params,
      referrer,
    });
    if (changed) {
      writeAttributionToBrowser(state);
    }
  }, [pathname, query]);

  return null;
}

export function AttributionTracker() {
  return (
    <Suspense fallback={null}>
      <AttributionTrackerInner />
    </Suspense>
  );
}
