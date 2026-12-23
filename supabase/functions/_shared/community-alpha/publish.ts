// When a finished week goes to the members' page (community_alpha_weeks).
// One rule for the Friday job; staff can still publish a held week by hand.
import { CA_CHANNELS } from "./config.ts";
import type { WeekSource } from "./merge.ts";

export type ChannelStatus = Record<string, { status?: string } | undefined>;

/** Channels without a successful read in the week's saved status (missing counts as failed). */
export function incompleteChannels(status: ChannelStatus | null | undefined): string[] {
  return CA_CHANNELS.map((c) => c.name).filter((n) => status?.[n]?.status !== "ok");
}

export interface PublishDecision { publish: boolean; held?: string }

export function publishDecision(
  run: { trigger?: string | null; is_manual?: boolean | null },
  week: { channelStatus: ChannelStatus | null | undefined; skipped?: string },
  liveExisting: { source: WeekSource } | null | undefined,
): PublishDecision {
  if (run.is_manual || run.trigger !== "scheduled") return { publish: false, held: "manual run" };
  if (week.skipped) return { publish: false, held: week.skipped };
  if (liveExisting?.source === "archive") return { publish: false, held: "archive week, protected" };
  const missing = incompleteChannels(week.channelStatus);
  if (missing.length) return { publish: false, held: `${missing.join(", ")} failed` };
  return { publish: true };
}

type WeekStamp = { week_date: string; run_at?: string | null };

/**
 * Staging weeks that members do not have yet: no live row, or a live row older than the
 * staging one (re-run after publishing). Archive weeks are protected and never listed.
 */
export function unpublishedWeeks(
  staging: WeekStamp[],
  live: (WeekStamp & { source?: string | null })[],
): string[] {
  const byDate = new Map(live.map((l) => [l.week_date, l]));
  return staging.filter((s) => {
    const l = byDate.get(s.week_date);
    if (!l) return true;
    if (l.source === "archive") return false;
    return Date.parse(l.run_at ?? "") !== Date.parse(s.run_at ?? "");
  }).map((s) => s.week_date).sort().reverse();
}
