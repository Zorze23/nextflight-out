"use client";

import { useEffect } from "react";
import { refreshQuota, useQuota } from "@/lib/quota";
import { formatDate } from "@/lib/time";

/** "237 of 250 searches left. Resets Sat Jan 30." */
export function SearchesLeft({ className = "" }: { className?: string }) {
  const quota = useQuota();
  useEffect(() => { void refreshQuota(); }, []);
  if (!quota) return null;
  // Extra credits can push the count above the monthly amount, and then "of 250" would be wrong.
  const total = quota.monthly !== null && quota.left <= quota.monthly ? ` of ${quota.monthly}` : "";
  return (
    <p className={className} aria-live="polite">
      <b>{quota.left}{total} searches left.</b>{quota.renews && ` Resets ${formatDate(quota.renews)}.`}
    </p>
  );
}
