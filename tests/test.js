"use strict";
const assert = require("assert");
const { STORES, checkGameLink, escapeHtml, nextEpicDrop, countdownParts, weekKey, loadChecklist, toggleClaim, reportText } = require("../app.js");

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
assert.deepStrictEqual(countdownParts(new Date(90061000), new Date(0)), { days: 1, hours: 1, mins: 1, secs: 1 });

// checklist week + toggle + reset with history
assert.strictEqual(weekKey(new Date("2026-12-18T10:00:00")), "2026-12-14"); // Friday -> Monday
let s = loadChecklist(null);
toggleClaim(s, "epic"); toggleClaim(s, "steam"); toggleClaim(s, "steam");
assert.strictEqual(s.claimed.epic, true);
assert.ok(!s.claimed.steam);
const old = JSON.stringify({ week: "2026-12-07", claimed: { epic: true, gog: true }, history: [] });
const rolled = loadChecklist(old);
assert.strictEqual(rolled.week, weekKey());
assert.deepStrictEqual(rolled.history[0].stores.sort(), ["epic", "gog"]);
assert.ok(reportText(s, "en").includes("Epic Games"));
assert.ok(reportText(s, "bn").includes("claim report"));

// --- payment-brand scams: bkash/nagad/rocket/upay + free game/prize = HIGH ---
for (const u of ["https://bkash-free-game.xyz", "https://bkash-free-game.xyz/claim",
  "https://nagad-free-prize.top", "https://rocket-bonus-gift.click/verify",
  "https://upay-free-taka.com", "https://bkashfreegame.com", "https://nagad-prize-winner.xyz/login",
  "https://free-bkash-gift.com", "http://rocket-free-game.top/otp"]) {
  const r = checkGameLink(u);
  assert.ok(r.level === "high" && r.score >= 60, u + " high, got " + JSON.stringify(r));
}
// real payment + genuine store domains stay low/ok
for (const u of ["https://www.bkash.com/offers", "https://nagad.com.bd", "https://primegaming.com/free",
  "https://www.humblebundle.com/games", "https://itch.io/games/free", "https://www.xbox.com/en-US/games"]) {
  const r = checkGameLink(u);
  assert.ok(r.score <= 15 && r.official, u + " official, got " + JSON.stringify(r));
}
// lookalike + joined-up + leet spellings
for (const u of ["https://epicgames.com.evil.com/free", "https://steampowered.com.evil.com",
  "https://epic-free-games.com", "https://prime-free-games.com", "https://steamfree-gift.com",
  "https://ep1c-free-games.xyz"]) {
  const r = checkGameLink(u);
  assert.ok(r.level === "high", u + " high, got " + JSON.stringify(r));
}
// not scams: Rocket League the game, plain page, user page on itch.io
assert.ok(checkGameLink("https://rocketleague.com").score < 30);
assert.ok(checkGameLink("https://rocket-league-free.com").score < 30);
assert.ok(checkGameLink("https://someone.itch.io/free-game").score < 30);
assert.strictEqual(checkGameLink("https://example.com").level, "ok");
assert.ok(checkGameLink("https://example.com/free-game").score < 30);
// user input escaping
assert.strictEqual(escapeHtml('<img src=x onerror="a">'), "&lt;img src=x onerror=&quot;a&quot;&gt;");
// tagline says daily everywhere, never the old weekly one
const fs = require("fs");
for (const f of ["index.html", "README.md", "manifest.webmanifest"]) {
  const text = fs.readFileSync(__dirname + "/../" + f, "utf8").toLowerCase();
  assert.ok(text.includes("claim free games daily"), f + " daily tagline");
  assert.ok(!text.includes("games weekly"), f + " no weekly tagline");
}
assert.ok(fs.readFileSync(__dirname + "/../README.md", "utf8").includes("প্রতিদিন free game claim"));
// broken saved data must not crash the checklist
assert.deepStrictEqual(loadChecklist('{"week":"' + weekKey() + '","claimed":"junk","history":"junk"}').claimed, {});
assert.deepStrictEqual(loadChecklist("not json").claimed, {});
const junk = loadChecklist(null); toggleClaim(junk, "not-a-store");
assert.deepStrictEqual(junk.claimed, {});

// cycle-3 tricks: suffix brands, encoded names, raw IPs, apk traps, @ trick
for (const u of ["https://rocketpay-free-game.com", "https://upaybd-free-prize.com",
  "https://bit.ly/bkash-free-game", "http://2130706433/free-game",
  "https://epicgames.com@evil.com/free", "https://example.com/free-game.apk",
  "https://xn--picgames-9we.com/free", "bkash-free-game.xyz"]) {
  const r = checkGameLink(u);
  assert.ok(r.level === "high", u + " high, got " + JSON.stringify(r));
}
assert.ok(checkGameLink("https://rocketship-free-game.com").score < 30);
assert.ok(checkGameLink("https://store.epicgames.com:8443/free-games").score <= 15);
assert.strictEqual(checkGameLink("https://store.epicgames.com/en-US/free-games").score, 0);

// '@' userinfo trick: high even when the host after '@' is official, and
// high when a brand is parked as userinfo in front of an evil host
// (no free/claim bait in the link needed).
for (const u of ["https://evil@store.epicgames.com/",
  "https://evil@store.epicgames.com/en-US/free-games",
  "https://user:pass@store.steampowered.com/",
  "https://:pass@store.epicgames.com/", // password-only userinfo
  "https://epicgames.com@evil.com/",
  "https://store.epicgames.com@evil.com/",
  "epicgames.com@evil.com"]) { // scheme-less, same trick
  const r = checkGameLink(u);
  assert.ok(r.level === "high" && r.score >= 60 && !r.official, u + " high, got " + JSON.stringify(r));
  assert.ok(r.reasons.some((x) => x.includes("'@'") && x.includes("userinfo")), u + " explains @ trick, got " + JSON.stringify(r));
}
// Genuine official links without userinfo stay OK, and an '@' in the
// path/query is not userinfo, so profile-style links stay OK too.
for (const u of ["https://store.epicgames.com/en-US/free-games",
  "https://store.epicgames.com/@someuser",
  "https://store.steampowered.com/id/@someuser",
  "https://example.com/@someuser",
  "https://example.com/users/@someuser?next=/@home"]) {
  const r = checkGameLink(u);
  assert.strictEqual(r.level, "ok", u + " ok, got " + JSON.stringify(r));
  assert.strictEqual(r.score, 0, u + " score 0, got " + JSON.stringify(r));
}

console.log("All GameLoot BD tests passed ✅");

// --- v1.2.0 ---
const { epicStatus, epicReminderIcs, nextUnchecked, freshChecklist } = require("../app.js");
assert.deepStrictEqual(countdownParts(new Date("2026-12-31T00:01:01Z"), new Date("2026-12-30T23:00:00Z")),
  { days: 0, hours: 1, mins: 1, secs: 1 });
// Thursday 2026-12-31 16:00 UTC = 1h after drop -> live; Wed -> soon; Monday -> waiting
assert.strictEqual(epicStatus(new Date("2026-12-31T16:00:00Z")).phase, "live");
assert.strictEqual(epicStatus(new Date("2026-12-30T16:00:00Z")).phase, "soon");
assert.strictEqual(epicStatus(new Date("2026-12-28T16:00:00Z")).phase, "waiting");
const ics = epicReminderIcs(new Date("2026-12-28T00:00:00Z"));
assert.ok(ics.includes("RRULE:FREQ=WEEKLY;BYDAY=TH") && ics.includes("DTSTART:20261231T150000Z"));
// claimed-at, log, duplicate info, next unchecked, reset keeps history
const st = loadChecklist(null);
const r1 = toggleClaim(st, "epic", new Date("2026-12-31T10:00:00Z"));
assert.deepStrictEqual([r1.changed, r1.wasClaimed, r1.claimed], [true, false, true]);
assert.strictEqual(st.claimedAt.epic, "2026-12-31T10:00:00.000Z");
assert.strictEqual(st.log.length, 1);
assert.strictEqual(nextUnchecked(st).id, "steam");
const r2 = toggleClaim(st, "epic");
assert.strictEqual(r2.wasClaimed, true);
assert.strictEqual(st.claimedAt.epic, undefined);
assert.strictEqual(st.log.length, 1); // history log survives un-mark
const kept = freshChecklist([{ week: "2026-12-21", stores: ["gog"] }], st.log);
assert.strictEqual(kept.history.length, 1);
assert.strictEqual(kept.log.length, 1);
// junk claimedAt/log sanitised, old-format migration
const mig = loadChecklist(JSON.stringify({ week: weekKey(), claimed: { epic: true, junk: true },
  claimedAt: { epic: "not-a-date", steam: "2026-12-31T10:00:00Z" },
  log: [{ store: "epic", at: "2026-12-31T10:00:00Z" }, { store: "junk", at: "2026-12-31T10:00:00Z" }, "junk"] }));
assert.deepStrictEqual(mig.claimed, { epic: true });
assert.deepStrictEqual(mig.claimedAt, {});
assert.strictEqual(mig.log.length, 1);
// stronger checker, no false positives on genuine pages
for (const u of ["https://[2001:db8::1]/free-game", "https://steampowerrd.com/login",
  "https://epicgames-store.com/claim", "https://epicgamesfree.com",
  "https://store.epicgames.com/redirect?url=https://evil.example/login"]) {
  const r = checkGameLink(u);
  assert.ok(r.score >= 45 && !r.official, u + " flagged, got " + JSON.stringify(r));
}
for (const u of ["https://store.epicgames.com/en-US/free-games", "https://rocketleague.com",
  "https://someone.itch.io/free-game", "https://example.com/free-game"]) {
  assert.ok(checkGameLink(u).score < 30, u + " stays low");
}
console.log("v1.2.0 tests passed ✅");
