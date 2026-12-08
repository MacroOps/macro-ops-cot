# Dual Trend job: two extra daily checks (14:00 and 16:00 UTC)

## What I confirmed

- The job is woken twice a day today, at 10:00 and 12:00 UTC, by two scheduled entries (`dual-trend-returns-10utc`, `dual-trend-returns-12utc`). Both send the same "tick" request.
- A tick already decides by itself what to do:
  - newest close fully done, and no older day left unfinished: does nothing (`already_done`)
  - a run is actively working (recent heartbeat): does nothing (`in_progress`)
  - a run has stalled, or a day is still in the interim "signals" state: resumes it
  - a new close with no run yet: starts it
- So the "do nothing if the day is already complete" rule is already in the job. No change to the job's code is needed.

## Change

Add two scheduled entries, identical to the existing two except for the time:

- `dual-trend-returns-14utc` at 14:00 UTC, every day
- `dual-trend-returns-16utc` at 16:00 UTC, every day

Result: four checks a day (10:00, 12:00, 14:00, 16:00 UTC). A run that stalls in the morning gets picked up at the next check instead of waiting until the following day. On a normal day the two new checks read the run status and stop; they make no price lookups and write nothing.

Nothing else changes: the 10:00 and 12:00 checks, the job itself, the pages, and the saved data stay as they are.

## Checks after building

- List the scheduled entries and confirm all four exist and are active.
- Add a small test that a tick on a fully complete day returns "nothing to do", if the existing tests do not already cover that exact case.
- After the first 14:00 and 16:00 UTC runs, look at the job's log to confirm they answered "already done" (or resumed a stalled run). This can only be confirmed once those times have passed.

## Technical details

- Two `cron.schedule` calls with schedules `0 14 * * *` and `0 16 * * *`, each running the same `net.http_post` to `dual-trend-returns-job` with body `{"action":"tick"}`, the `x-dt-token` header read from the vault secret `dt_internal_token`, and `timeout_milliseconds := 120000`, copied from job 9/10.
- Applied with the SQL tool, as the existing two were (they are not in a migration file).
- Update the `AGENTS.md` Dual Trend rule and the header comment of `supabase/functions/dual-trend-returns-job/index.ts` to mention the four check times.
- Cost note: two extra short function calls per day; the database is already awake at those hours because of the 15-minute alerts job.
