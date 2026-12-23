# supabase/functions

## Community Alpha

- Publishing to members: `ca-finalize` writes a run to the table for the run's stored `mode` (staging by default), then copies each week to `community_alpha_weeks` only when `publishDecision` (`_shared/community-alpha/publish.ts`) allows it; `community-alpha-publish` is the staff-only manual copy. Both refuse `source = archive` weeks — so the publish rule lives in one place and `CA_MODE` is not what makes a week visible.
