import { useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/** 2026-12-11 -> 12/11/2026 */
export function formatWeek(iso: string): string {
  const [y, m, d] = iso.split("-");
  return y && m && d ? `${m}/${d}/${y}` : iso;
}

interface Props {
  /** Week dates (YYYY-MM-DD) that are in Staging but not on the members' page. */
  weeks: string[];
  onPublish: (weekDate: string) => Promise<void>;
}

/** Staff-only: weeks the job held back, each with a confirmed "Publish to members". */
export function UnpublishedWeeks({ weeks, onPublish }: Props) {
  const [pending, setPending] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!weeks.length) return null;

  const publish = async (week: string) => {
    setPending(null);
    setBusy(week);
    setError(null);
    try { await onPublish(week); }
    catch (e) { setError(`Could not publish ${formatWeek(week)}: ${e instanceof Error ? e.message : "try again"}`); }
    finally { setBusy(null); }
  };

  return (
    <section aria-label="Not published to members" className="mx-4 mt-3 shrink-0 border border-border bg-card px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="font-semibold uppercase tracking-wider text-muted-foreground">Not on the members' page</span>
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {weeks.map((w) => (
            <li key={w} className="flex items-center gap-2">
              <span className="tabular-nums text-foreground">Week ending {formatWeek(w)}</span>
              <Button type="button" size="sm" variant="outline" className="h-6 px-2 text-xs" disabled={busy !== null} onClick={() => setPending(w)}>
                {busy === w ? "Publishing…" : "Publish to members"}
              </Button>
            </li>
          ))}
        </ul>
      </div>
      {error && <p role="alert" className="mt-2 text-destructive">{error}</p>}
      <AlertDialog open={pending !== null} onOpenChange={(open) => { if (!open) setPending(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Publish week ending {pending ? formatWeek(pending) : ""}?</AlertDialogTitle>
            <AlertDialogDescription>
              Collective members will see this digest right away, exactly as it appears in Staging.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => pending && publish(pending)}>Publish</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
