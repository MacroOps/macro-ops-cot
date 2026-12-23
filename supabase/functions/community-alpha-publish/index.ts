// Community Alpha: staff publish one staging week to the members' page.
// POST {week_date} -> copies the staging row into community_alpha_weeks. Team Plan only.
// Weeks imported from the old system (source = archive) are never overwritten.
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";
import { corsHeaders } from "../_shared/cors.ts";
import { claimsFromOutsetaJwt, isStaffPlanUid } from "../_shared/outseta-jwt.ts";

const Body = z.object({ week_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });
const COLS = "week_date, anchor_at, run_at, window_start, window_end, channels_scanned, ideas_count, team_excluded_count, tactical_excluded_count, ideas, channel_status, source";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const { planUid } = await claimsFromOutsetaJwt(req);
    if (!isStaffPlanUid(planUid)) return json({ error: "Publishing is staff-only" }, 403);
  } catch {
    return json({ error: "Sign in required" }, 401);
  }

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return json({ error: "week_date must be YYYY-MM-DD" }, 400);
  const week = parsed.data.week_date;

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: row, error } = await sb.from("community_alpha_weeks_staging").select(COLS).eq("week_date", week).maybeSingle();
  if (error) { console.error("community-alpha-publish", error.message); return json({ error: "Could not read the week" }, 500); }
  if (!row) return json({ error: "No staging digest for that week" }, 404);

  const { data: live, error: le } = await sb.from("community_alpha_weeks").select("source").eq("week_date", week).maybeSingle();
  if (le) { console.error("community-alpha-publish", le.message); return json({ error: "Could not read the week" }, 500); }
  if (live?.source === "archive") return json({ error: "That week was imported from the old system and is protected" }, 409);

  const up = await sb.from("community_alpha_weeks").upsert(row, { onConflict: "week_date" });
  if (up.error) { console.error("community-alpha-publish", up.error.message); return json({ error: "Could not publish the week" }, 500); }
  return json({ published: week });
});
