"use strict";
const assert = require("assert");
const { STORES, checkGameLink, nextEpicDrop, countdownParts, weekKey, loadChecklist, toggleClaim, reportText } = require("../app.js");

assert.strictEqual(STORES.length, 6);
for (const s of STORES) assert.ok(s.url.startsWith("https://"), s.id + " https");

// official links low risk
for (const u of ["https://store.epicgames.com/en-US/free-games", "https://store.steampowered.com/app/24010",
  "https://www.gog.com/en/games", "https://www.indiegala.com/freebies", "https://gaming.amazon.com/home",
  "https://legacygames.com/my-account/"]) {
  const r = checkGameLink(u);
  assert.ok(r.score <= 15 && r.official, u + " official, got " + JSON.stringify(r));
}
// fake free game links high risk
for (const u of ["https://free-epic-games-claim.xyz/login", "https://steam-free-gift.top/claim",
  "https://epicgames-free-bonus.click/verify", "http://203.0.113.9/free-gta.apk"]) {
  const r = checkGameLink(u);
  assert.ok(r.score >= 60, u + " high, got " + JSON.stringify(r));
}
assert.strictEqual(checkGameLink("javascript:alert(1)").level, "high");
assert.strictEqual(checkGameLink("").level, "empty");
assert.ok(checkGameLink("https://bit.ly/free-game").score >= 25);

// Epic drop is always a Thursday 15:00 UTC in the future
const drop = nextEpicDrop(new Date("2026-12-18T12:00:00Z")); // Friday
assert.strictEqual(drop.getUTCDay(), 4);
assert.strictEqual(drop.getUTCHours(), 15);
assert.ok(drop > new Date("2026-12-18T12:00:00Z"));
const sameDay = nextEpicDrop(new Date("2026-12-17T16:00:00Z")); // Thursday after drop
assert.strictEqual(sameDay.toISOString(), "2026-12-24T15:00:00.000Z");
assert.deepStrictEqual(countdownParts(new Date(Date.now() + 90061000)), { days: 1, hours: 1, mins: 1 });

// checklist week + toggle + reset with history
assert.strictEqual(weekKey(new Date("2026-12-18T10:00:00")), "2026-12-14"); // Friday -> Monday
let s = loadChecklist(null);
toggleClaim(s, "epic"); toggleClaim(s, "steam"); toggleClaim(s, "steam");
assert.strictEqual(s.claimed.epic, true);
assert.strictEqual(s.claimed.steam, false);
const old = JSON.stringify({ week: "2026-12-07", claimed: { epic: true, gog: true }, history: [] });
const rolled = loadChecklist(old);
assert.strictEqual(rolled.week, weekKey());
assert.deepStrictEqual(rolled.history[0].stores.sort(), ["epic", "gog"]);
assert.ok(reportText(s, "en").includes("Epic Games"));
assert.ok(reportText(s, "bn").includes("claim report"));

console.log("All GameLoot BD tests passed ✅");
