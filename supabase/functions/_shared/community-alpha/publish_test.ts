import { assertEquals } from "jsr:@std/assert@1";
import { CA_CHANNELS } from "./config.ts";
import { incompleteChannels, publishDecision, unpublishedWeeks } from "./publish.ts";

const allOk = Object.fromEntries(CA_CHANNELS.map((c) => [c.name, { status: "ok" }]));
const scheduled = { trigger: "scheduled", is_manual: false };
const first = CA_CHANNELS[0].name;

Deno.test("publish: a scheduled week with every channel read goes to members", () => {
  assertEquals(publishDecision(scheduled, { channelStatus: allOk }, null), { publish: true });
  assertEquals(publishDecision(scheduled, { channelStatus: allOk }, { source: "job" }), { publish: true });
});

Deno.test("publish: a failed or missing channel holds the week and names it", () => {
  const failed = { ...allOk, [first]: { status: "failed" } };
  assertEquals(publishDecision(scheduled, { channelStatus: failed }, null), { publish: false, held: `${first} failed` });
  const missing = { ...allOk }; delete (missing as Record<string, unknown>)[first];
  assertEquals(incompleteChannels(missing), [first]);
  assertEquals(publishDecision(scheduled, { channelStatus: null }, null).publish, false);
});

Deno.test("publish: manual runs never publish on their own", () => {
  assertEquals(publishDecision({ trigger: "manual", is_manual: true }, { channelStatus: allOk }, null), { publish: false, held: "manual run" });
  assertEquals(publishDecision({ trigger: "scheduled", is_manual: true }, { channelStatus: allOk }, null).publish, false);
});

Deno.test("publish: archive weeks and skipped weeks are never overwritten", () => {
  assertEquals(publishDecision(scheduled, { channelStatus: allOk }, { source: "archive" }), { publish: false, held: "archive week, protected" });
  assertEquals(publishDecision(scheduled, { channelStatus: allOk, skipped: "archive week, protected" }, null).publish, false);
});

Deno.test("unpublished weeks: missing or re-run since publishing, newest first, archive excluded", () => {
  const staging = [
    { week_date: "2026-09-25", run_at: "2026-09-29T19:16:32Z" },
    { week_date: "2026-12-04", run_at: "2026-12-04T22:05:30Z" },
    { week_date: "2026-12-11", run_at: "2026-12-11T22:05:27Z" },
    { week_date: "2026-12-18", run_at: "2026-12-20T10:00:00Z" },
  ];
  const live = [
    { week_date: "2026-09-25", run_at: "2026-09-26T00:00:54Z", source: "archive" },
    { week_date: "2026-12-04", run_at: "2026-12-04T22:05:30+00:00", source: "job" },
    { week_date: "2026-12-18", run_at: "2026-12-18T22:05:25Z", source: "job" },
  ];
  assertEquals(unpublishedWeeks(staging, live), ["2026-12-18", "2026-12-11"]);
  assertEquals(unpublishedWeeks([], live), []);
});
