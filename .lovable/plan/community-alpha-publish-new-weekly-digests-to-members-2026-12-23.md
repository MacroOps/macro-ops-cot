# Community Alpha: publish new weekly digests to members

## What I found

- The weekly job is healthy. It has run every Friday at 2:05 PM PT and produced a digest for each of the 12 weeks from 10/02 through 12/18.
- Every one of those digests was saved to the Staging copy, which only staff can open. The members' copy stops at 09/25, the last week imported from the old system.
- Cause: the job publishes to members only when a setting named `CA_MODE` is `live`. That setting does not exist in this project, so the job falls back to Staging every week. Nothing is stuck or failing; there is simply no step that moves a finished week to members.
- Turning that setting on would not work as it stands:
  - The job would stop with "live Slack channel not configured" every week, because member-mode Slack messages were never set up.
  - It would rebuild all 12 weeks from scratch (new AI cost, and results that differ from what staff already reviewed in Staging), because the members' progress marker is still at 09/25.
- Two of the 12 staged weeks are incomplete: 10/23 is missing #ideas-fx and 12/11 is missing #general (that channel failed during the run).

## Proposed behaviour

1. The Friday job keeps writing to Staging first, exactly as today.
2. When a scheduled run finishes with every channel read successfully, that week is copied to the members' page straight away. No one has to do anything.
3. When a channel failed, the week is held in Staging. The Slack message staff already get says "held, not published" and names the channel.
4. Staff get a "Publish to members" button on the Staging tab for any week that is not yet on the members' page (held weeks, or a week re-run by hand). Members never see this.
5. Manual test runs never publish on their own.
6. Weeks imported from the old system (09/25 and earlier) are never overwritten.
7. Slack stays as it is: the summary goes to the same two staff, not to a member channel.

## Backlog (the 12 weeks already in Staging)

- Copy the 10 complete weeks to members as they are. No re-run, no AI cost.
- For 10/23 and 12/11: re-read only the one failed channel, then publish. If the re-read fails again, leave them held for staff to publish with the button.
- 10/02 is copied as it stands and is not re-run or tuned.

## Decisions I assumed (say if you want otherwise)

- Publishing is automatic for complete weeks, with staff approval only for incomplete ones. The alternative is staff approval for every week.
- The recall comparison against Mike's digests is still open in my notes. This plan publishes the job's digests to members before that comparison is finished. If you want to wait, the button-only alternative lets staff release each week after checking it.
- No Slack announcement to members. If you want one, I need the channel.

## Technical details

- `supabase/functions/ca-finalize/index.ts`: after the staging upsert, for runs with `trigger = "scheduled"` and `is_manual = false`, upsert the same row into `community_alpha_weeks` when every task for that week is `done` and the week was not skipped; keep the `canReprocessWeek` archive guard on the live table. Add `published` / `held` to the run summary and the DM text. Use the run's stored `mode` for the destination and progress row instead of re-reading `CA_MODE` (known mismatch between worker and finalizer). `CA_MODE` stays unset; the "live Slack channel not configured" path is no longer reachable from a scheduled run.
- The publish rule lives in one pure function in `_shared/community-alpha/` (complete week, scheduled, not archive) with Deno tests: complete week publishes, failed channel holds, manual run holds, archive week protected.
- New function `community-alpha-publish`: verifies the Outseta JWT, Team Plan only, takes `week_date`, copies the staging row to `community_alpha_weeks`, refuses archive weeks. `community-alpha-read` in staging mode also returns which week dates are missing from live.
- `src/pages/CommunityAlpha.tsx`: staff-only strip on the Staging tab listing unpublished weeks with a "Publish to members" button, in HUD tokens; `communityAlphaDashboard.ts` stays untouched. Test: strip shown for staff with unpublished weeks, absent for members and when nothing is pending.
- No schema change. The backlog copy is a one-off data insert from `community_alpha_weeks_staging` into `community_alpha_weeks` for week dates after 2026-09-25; the two partial weeks use the existing `start` action with `only` for the failed channel.
- Checks: Deno and app tests, `design:check`, then read the members' view and confirm 12/18 is the newest week and 09/25 and earlier are unchanged. The next real proof is the Friday 12/25 run.
- Not published until you say so (the page change needs publishing; the job change takes effect when deployed).
