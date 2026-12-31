"use strict";
/* GameLoot BD - free games tracker + claim helper. No login automation, no passwords. */
const APP_VERSION = "1.2.0";

const STORES = [
  { id: "epic", name: "Epic Games", url: "https://store.epicgames.com/en-US/free-games",
    noteEn: "New free games usually every Thursday. Claim it, keep it forever.",
    noteBn: "সাধারণত প্রতি বৃহস্পতিবার নতুন free game আসে। Claim করলেই নিজের library-তে থেকে যায়।",
    rhythm: "weekly-thursday" },
  { id: "steam", name: "Steam", url: "https://store.steampowered.com/search/?maxprice=free&specials=1",
    noteEn: "Free-to-keep deals come and go. Always check the price shows 0 before adding.",
    noteBn: "Free-to-keep offer আসে আবার চলে যায়। Add করার আগে দাম 0 দেখাচ্ছে কিনা দেখে নাও।",
    rhythm: "check-often" },
  { id: "gog", name: "GOG", url: "https://www.gog.com/en/games?priceRange=0%2C0",
    noteEn: "DRM-free giveaways on the homepage during sales. Yours to download, no launcher lock-in.",
    noteBn: "Sale-এর সময় homepage-এ DRM-free giveaway থাকে। Download করে নিজের কাছেই রাখা যায়।",
    rhythm: "during-sales" },
  { id: "indiegala", name: "IndieGala", url: "https://www.indiegala.com/freebies",
    noteEn: "Freebies page plus the Wheel of Fortune. Small indie gems, mostly Steam keys.",
    noteBn: "Freebies page আর Wheel of Fortune। ছোট indie game, বেশিরভাগই Steam key।",
    rhythm: "check-often" },
  { id: "prime", name: "Prime Gaming", url: "https://gaming.amazon.com/home",
    noteEn: "Needs a paid Amazon Prime membership. No Prime? Skip it, nothing to pay here.",
    noteBn: "Paid Amazon Prime membership লাগে। Prime না থাকলে বাদ দাও, এখানে টাকা দেওয়ার কিছু নেই।",
    rhythm: "monthly", paid: true },
  { id: "legacy", name: "Legacy Games", url: "https://legacygames.com/my-account/",
    noteEn: "Free game with a new account, more with Hero Club (paid). Store closing announced - download your games.",
    noteBn: "নতুন account-এ free game, Hero Club-এ আরও (paid)। Store বন্ধের ঘোষণা আছে - game download করে রাখো।",
    rhythm: "monthly" },
];

const OFFICIAL_HOSTS = {
  "epicgames.com": "Epic Games", "store.epicgames.com": "Epic Games",
  "steampowered.com": "Steam", "store.steampowered.com": "Steam", "steamcommunity.com": "Steam",
  "gog.com": "GOG", "indiegala.com": "IndieGala",
  "amazon.com": "Amazon / Prime Gaming", "gaming.amazon.com": "Prime Gaming", "primegaming.com": "Prime Gaming",
  "legacygames.com": "Legacy Games", "humblebundle.com": "Humble Bundle", "fanatical.com": "Fanatical",
  "itch.io": "itch.io", "xbox.com": "Xbox", "playstation.com": "PlayStation", "nintendo.com": "Nintendo",
  "ea.com": "EA", "ubisoft.com": "Ubisoft", "garena.com": "Garena",
  // Real payment sites too, so the real bKash/Nagad never gets flagged.
  "bkash.com": "bKash", "nagad.com.bd": "Nagad",
};
// Subdomains here are user pages, so only the main domain counts as official.
const USER_PAGE_HOSTS = ["itch.io"];
const GAME_BRANDS = ["epic", "steam", "gog", "indiegala", "prime", "legacy", "fortnite", "gta", "roblox", "minecraft", "valorant", "pubg", "freefire"];
// BD payment brands: scammers love "bkash free game / prize" pages.
const PAY_BRANDS = ["bkash", "nagad", "rocket", "upay"];
// Long joined-up names, caught even in bkashfreegame.com style domains.
const STRONG_NAMES = ["epicgames", "steampowered", "steamcommunity", "indiegala", "primegaming", "legacygames", "bkash", "nagad", "freefire"];
const BAIT_WORDS = ["free", "claim", "giveaway", "bonus", "gift", "reward", "prize", "winner", "lottery", "cash", "taka", "generator", "hack", "crack", "keygen", "vbucks", "robux", "verify", "login", "password", "otp", "pin"];
const RISKY_TLDS = [".xyz", ".top", ".click", ".zip", ".mov", ".tk", ".ml", ".ga", ".cf", ".gq", ".icu", ".buzz", ".rest"];
const SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "goo.gl", "cutt.ly", "shorturl.at", "rb.gy", "is.gd"];

function hostOf(input) {
  let s = String(input || "").trim();
  if (!s) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = "https://" + s;
  try { return new URL(s); } catch (e) { return null; }
}
function registrable(host) {
  const p = host.toLowerCase().replace(/\.$/, "").split(".");
  // nagad.com.bd / shop.co.uk style: the real name is three parts, not two.
  const twoPartEnd = ["com.bd", "net.bd", "org.bd", "co.uk", "org.uk", "com.au", "co.in", "com.br", "co.jp"];
  if (p.length >= 3 && twoPartEnd.includes(p.slice(-2).join("."))) return p.slice(-3).join(".");
  return p.length <= 2 ? p.join(".") : p.slice(-2).join(".");
}
// ep1c / ste4m style spelling, back to plain letters for the brand check.
function deleet(s) {
  return s.replace(/0/g, "o").replace(/[1!|]/g, "i").replace(/3/g, "e")
    .replace(/4/g, "a").replace(/5/g, "s").replace(/7/g, "t").replace(/\$/g, "s");
}
// Find a brand name in the domain itself, or only in the page path.
function findBrand(host, path, brands) {
  const labels = host.split(".");
  const core = labels.slice(0, labels.length - registrable(host).split(".").length + 1).join(".");
  const tokens = core.split(/[^a-z0-9]+/).filter(Boolean);
  const joined = deleet(core.replace(/[^a-z0-9]/g, ""));
  const baitJoin = ["free", "claim", "gift", "bonus", "prize", "game", "games", "reward", "giveaway"];
  for (const b of brands) {
    // steam -> steampowered, epic -> epicgames, prime -> primegaming...
    if (STRONG_NAMES.some((s) => s.startsWith(b) && joined.includes(s))) return { brand: b, where: "host" };
    if (tokens.includes(b)) return { brand: b, where: "host" };
    if (PAY_BRANDS.includes(b) && tokens.some((t) => t.startsWith(b) &&
      ["bd", "pay", "app", "online", "official"].includes(t.slice(b.length)))) return { brand: b, where: "host" };
    // joined-up trick: steamfree, freesteam, bkashprize...
    if (baitJoin.some((w) => joined.includes(b + w) || joined.includes(w + b))) return { brand: b, where: "host" };
  }
  const pathTokens = path.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  for (const b of brands) {
    if (pathTokens.some((t) => t === b || STRONG_NAMES.some((x) => x.startsWith(b) && t === x))) return { brand: b, where: "path" };
  }
  return null;
}
// One-letter lookalikes: epicgamez, steampowerrd, bkashh...
function nearMiss(host) {
  const core = host.split(".").slice(0, -1).join("").replace(/[^a-z0-9]/g, "");
  const plain = deleet(core);
  for (const name of STRONG_NAMES) {
    if (plain === name || plain.includes(name)) continue;
    if (Math.abs(plain.length - name.length) > 1) continue;
    let diff = 0, i = 0, j = 0;
    while (i < plain.length && j < name.length) {
      if (plain[i] === name[j]) { i++; j++; }
      else { diff++; if (plain.length > name.length) i++; else if (name.length > plain.length) j++; else { i++; j++; } }
      if (diff > 1) break;
    }
    if (diff + (plain.length - i) + (name.length - j) <= 1) return name;
  }
  return null;
}
function externalRedirect(u) {
  for (const key of ["url", "redirect", "redirect_url", "next", "return", "returnurl", "continue", "target", "dest", "destination"]) {
    const v = u.searchParams.get(key);
    if (!v || !/^(https?:)?\/\//i.test(v.trim())) continue; // relative paths stay on-site
    const t = hostOf(v);
    if (t && t.hostname && t.hostname.toLowerCase() !== u.hostname.toLowerCase()) return t.hostname.toLowerCase();
  }
  return null;
}
function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/* Simple honest scam check for "free game" links. Never says 100% safe. */
function checkGameLink(input) {
  const reasons = [];
  const raw = String(input || "").trim();
  if (!raw) return { score: 0, level: "empty", reasons: ["Paste a link first."] };
  if (/^(javascript|data|blob|file|vbscript):/i.test(raw)) {
    return { score: 95, level: "high", reasons: ["This is not a normal web link. Do not open it."] };
  }
  const u = hostOf(raw);
  if (!u) return { score: 60, level: "medium", reasons: ["This does not look like a valid link."] };
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  const reg = registrable(host);
  const official = OFFICIAL_HOSTS[host] || OFFICIAL_HOSTS[reg];
  let score = 0;
  // Userinfo trick: an '@' before the host. Browsers visit the host AFTER
  // the '@', so https://epicgames.com@evil.com/ goes to evil.com, and even
  // https://evil@store.epicgames.com/ is a disguised link. Real store links
  // never carry userinfo, so flag it high even on an official host. An '@'
  // later in the path/query/fragment is not userinfo and stays fine.
  const hasUserinfo = Boolean(u.username || u.password);
  const userinfoReason = "Has an '@' before the real site name (userinfo trick): everything before '@' is not the site you visit, and real store links never need it. Do not log in from this link - open the official site yourself.";
  // A subdomain of the real domain is run by the real owner (store.epicgames.com).
  // User-page hosts are the exception: anyone can make a page there.
  const officialHost = official && (!USER_PAGE_HOSTS.includes(reg) || host === reg || host === "www." + reg);
  if (officialHost) {
    if (hasUserinfo) { score += 60; reasons.push(userinfoReason); }
    reasons.push(hasUserinfo
      ? "The domain after '@' is the official " + official + " domain, but the disguised link is still not trusted."
      : "Official " + official + " domain.");
    if (u.protocol !== "https:") { score += 15; reasons.push("But it is not HTTPS. Use the official site yourself."); }
    if (u.port && u.port !== "443" && u.port !== "80") { score += 15; reasons.push("Unusual port number. Open the official site yourself instead."); }
    const away = externalRedirect(u);
    if (away) { score += 45; reasons.push("This link tries to send you on to " + away + ". Open the official site yourself instead of following it."); }
    score = Math.min(100, score);
    const level = score >= 60 ? "high" : score >= 30 ? "medium" : score > 0 ? "low" : "ok";
    return { score, level, reasons, official: (hasUserinfo || away) ? null : official };
  }
  let decoded = u.pathname + u.search;
  try { decoded = decodeURIComponent(decoded); } catch (e) { /* keep raw */ }
  let userinfo = u.username + " " + u.password;
  try { userinfo = decodeURIComponent(userinfo); } catch (e) { /* keep raw */ }
  const text = (host + decoded + " " + userinfo).toLowerCase();
  const hostTokens = host.split(/[^a-z0-9]+/).filter(Boolean);
  // "Rocket League" is a game, not the Rocket payment service.
  const payBrands = hostTokens.includes("league") ? PAY_BRANDS.filter((b) => b !== "rocket") : PAY_BRANDS;
  const pay = findBrand(host, decoded + " " + userinfo, payBrands);
  const game = findBrand(host, decoded + " " + userinfo, GAME_BRANDS);
  const brand = pay || game;
  let bait = 0;
  for (const w of BAIT_WORDS) if (text.includes(w)) bait++;
  const hasGameWord = /games?/.test(text);
  if (brand) {
    score += brand.where === "host" ? 35 : 20;
    reasons.push("Uses the name '" + brand.brand + "' but is not the official site.");
  }
  // The big one: payment brand + free game/prize bait is almost always a scam.
  // Real bKash/Nagad/Rocket never give free games from a random link.
  if (pay && pay.where === "host" && (bait > 0 || hasGameWord)) {
    score += 30;
    reasons.push("Payment name + free/prize bait. Real payment apps do not give free games like this - never enter PIN or OTP.");
  }
  // Store/game name mixed with free/claim words in the domain itself.
  const hostBait = hostTokens.some((t) => ["free", "claim", "gift", "bonus", "giveaway", "prize"].includes(t));
  if (game && game.where === "host" && hostBait) {
    score += 25;
    reasons.push("Store/game name mixed with free/claim words in the domain - classic fake claim page.");
  }
  // epicgames.com.evil.com trick: real name parked in front of a fake domain.
  for (const real of Object.keys(OFFICIAL_HOSTS)) {
    if (real.split(".").length === 2 && host !== real && (host.startsWith(real + ".") || host.includes("." + real + "."))) {
      score += 30;
      reasons.push("Looks like " + real + " but the real domain is " + reg + ".");
      break;
    }
  }
  if (bait) { score += Math.min(30, bait * 10); reasons.push("Bait words in the link (" + bait + " found)."); }
  if (RISKY_TLDS.some((t) => host.endsWith(t))) { score += 20; reasons.push("Risky domain ending, often used by scam pages."); }
  if (SHORTENERS.includes(reg)) {
    score += 25; reasons.push("Shortened link - the real destination is hidden.");
    if (bait) { score += 15; reasons.push("And it hides behind free/prize bait words."); }
  }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || /^\d+$/.test(host) || /^0x[0-9a-f]+$/.test(host)) {
    score += 40; reasons.push("Raw IP address instead of a real site name.");
  }
  if (host.includes("xn--")) {
    score += 25; reasons.push("Punycode domain - may imitate a real name.");
    if (bait) { score += 15; reasons.push("Look-alike letters plus free/prize bait."); }
  }
  if ((host.match(/-/g) || []).length >= 2) { score += 10; reasons.push("Many hyphens in the domain name."); }
  if (hasUserinfo) { score += 60; reasons.push(userinfoReason); }
  if (/\.(apk|exe|scr|bat|msi)(\?|\/|$)/i.test(u.pathname)) {
    score += 30; reasons.push("Direct app/program download - a classic fake-game trap.");
    if (bait || hasGameWord) { score += 20; reasons.push("A free game should never arrive as a random app file."); }
  }
  if (u.protocol !== "https:") { score += 10; reasons.push("Not HTTPS."); }
  if (host.includes(":")) { score += 40; reasons.push("Raw IP address (IPv6) instead of a real site name."); }
  const miss = nearMiss(host);
  if (miss && !brand) { score += 35; reasons.push("Domain is a one-letter lookalike of '" + miss + "'."); }
  if (brand && brand.where === "host" && hostTokens.some((t) => ["store", "shop", "support", "login", "account", "official", "free", "claim"].includes(t))) {
    score += 20; reasons.push("Brand name dressed up as an official store/support page on a different domain.");
  }
  const away2 = externalRedirect(u);
  if (away2) { score += 25; reasons.push("This link redirects on to " + away2 + " - the page you land on is not the one shown."); }
  if (host.split(".").length >= 5) { score += 15; reasons.push("Very deep subdomain chain, often used to bury the real domain."); }
  if (raw.length > 220) { score += 10; reasons.push("Unusually long link, which can hide the real destination."); }
  if (!reasons.length) reasons.push("No strong scam signs found, but that is not a guarantee. Prefer official store links above.");
  score = Math.min(100, score);
  const level = score >= 60 ? "high" : score >= 30 ? "medium" : score > 0 ? "low" : "ok";
  return { score, level, reasons, official: null };
}

/* Next Thursday 15:00 UTC = Epic's usual weekly drop time (generic, check official page). */
function nextEpicDrop(now) {
  const d = new Date(now || Date.now());
  const drop = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 15, 0, 0));
  let add = (4 - d.getUTCDay() + 7) % 7; // Thursday = 4
  if (add === 0 && d >= drop) add = 7;
  drop.setUTCDate(drop.getUTCDate() + add);
  return drop;
}
function countdownParts(target, now) {
  let ms = Math.max(0, new Date(target) - new Date(now || Date.now()));
  const days = Math.floor(ms / 864e5); ms -= days * 864e5;
  const hours = Math.floor(ms / 36e5); ms -= hours * 36e5;
  const mins = Math.floor(ms / 6e4); ms -= mins * 6e4;
  const secs = Math.floor(ms / 1e3);
  return { days, hours, mins, secs };
}
/* Where we are in Epic's weekly cycle: "soon" (<24h to drop), "live"
   (first 24h after the usual Thursday drop - go claim), else "waiting". */
function epicStatus(now) {
  const at = new Date(now || Date.now());
  const next = nextEpicDrop(at);
  const last = new Date(next.getTime() - 7 * 864e5);
  const sinceLast = at - last, untilNext = next - at;
  const phase = sinceLast < 864e5 ? "live" : untilNext < 864e5 ? "soon" : "waiting";
  return { phase, lastDrop: last, nextDrop: next, msUntilNext: untilNext, msSinceLast: sinceLast };
}
/* Weekly calendar reminder (.ics) for the usual Thursday 15:00 UTC drop. */
function epicReminderIcs(now) {
  const d = nextEpicDrop(now);
  const stamp = (x) => x.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//GameLoot BD//Epic reminder//EN",
    "BEGIN:VEVENT", "UID:gameloot-epic-thursday@gameloot-bd", "DTSTAMP:" + stamp(new Date(now || Date.now())),
    "DTSTART:" + stamp(d), "DTEND:" + stamp(new Date(d.getTime() + 36e5)),
    "RRULE:FREQ=WEEKLY;BYDAY=TH", "SUMMARY:Claim this week's free Epic game",
    "DESCRIPTION:Open the official Epic free-games page yourself: https://store.epicgames.com/en-US/free-games (times can change).",
    "BEGIN:VALARM", "TRIGGER:-PT15M", "ACTION:DISPLAY", "DESCRIPTION:Epic free game drop soon", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].join("\r\n") + "\r\n";
}

/* Checklist: claimed this week per store, resets automatically each Monday. */
function weekKey(date) {
  const d = new Date(date || Date.now());
  const day = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - day);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function freshChecklist(history, log) {
  return { week: weekKey(), claimed: {}, claimedAt: {}, history: history || [], log: log || [] };
}
function cleanClaimed(claimed) {
  const out = {};
  if (claimed && typeof claimed === "object" && !Array.isArray(claimed))
    for (const st of STORES) if (claimed[st.id]) out[st.id] = true;
  return out;
}
function cleanTimes(times, claimed) {
  const out = {};
  if (times && typeof times === "object" && !Array.isArray(times))
    for (const st of STORES) {
      const t = times[st.id];
      if (claimed[st.id] && typeof t === "string" && !isNaN(Date.parse(t))) out[st.id] = new Date(t).toISOString();
    }
  return out;
}
function cleanLog(log) {
  if (!Array.isArray(log)) return [];
  return log.filter((e) => e && STORES.some((x) => x.id === e.store) &&
    typeof e.at === "string" && !isNaN(Date.parse(e.at)))
    .map((e) => ({ store: e.store, at: new Date(e.at).toISOString() })).slice(-60);
}
function loadChecklist(raw) {
  try {
    const s = JSON.parse(raw);
    if (!s || typeof s !== "object") return freshChecklist();
    const claimed = cleanClaimed(s.claimed);
    const history = Array.isArray(s.history)
      ? s.history.filter((h) => h && typeof h.week === "string" && Array.isArray(h.stores))
          .map((h) => ({ week: h.week, stores: h.stores.filter((id) => STORES.some((x) => x.id === id)) }))
          .filter((h) => h.stores.length).slice(-12)
      : [];
    const log = cleanLog(s.log);
    if (s.week !== weekKey()) {
      const old = Object.keys(claimed);
      const f = freshChecklist(
        history.concat(old.length && typeof s.week === "string" && !history.some((h) => h.week === s.week)
          ? [{ week: s.week, stores: old }] : []).slice(-12), log);
      return f;
    }
    return { week: s.week, claimed, claimedAt: cleanTimes(s.claimedAt, claimed), history, log };
  } catch (e) { return freshChecklist(); }
}
/* Toggle one store. Returns info so the UI can warn before un-marking a
   store that was already claimed (duplicate-claim guard). */
function toggleClaim(state, storeId, now) {
  if (!STORES.some((s) => s.id === storeId)) return { changed: false };
  if (!state.claimed) state.claimed = {};
  if (!state.claimedAt) state.claimedAt = {};
  if (!state.log) state.log = [];
  const wasClaimed = Boolean(state.claimed[storeId]);
  const at = new Date(now || Date.now()).toISOString();
  if (wasClaimed) {
    delete state.claimed[storeId];
    delete state.claimedAt[storeId];
  } else {
    state.claimed[storeId] = true;
    state.claimedAt[storeId] = at;
    state.log = state.log.concat([{ store: storeId, at }]).slice(-60);
  }
  return { changed: true, wasClaimed, claimed: !wasClaimed, at: wasClaimed ? null : at };
}
function nextUnchecked(state) {
  const s = STORES.find((x) => !(state.claimed && state.claimed[x.id]));
  return s || null;
}
function reportText(state, lang) {
  const done = STORES.filter((s) => state.claimed && state.claimed[s.id]).map((s) => s.name);
  const left = STORES.filter((s) => !(state.claimed && state.claimed[s.id])).map((s) => s.name);
  if (lang === "bn") {
    return "🎮 GameLoot BD - এই সপ্তাহের claim report\n✅ Claim করা: " + (done.join(", ") || "এখনো কিছু না") +
      "\n⏳ বাকি: " + (left.join(", ") || "সব শেষ!") + "\nFree game শুধু official store থেকেই claim করো।";
  }
  return "🎮 GameLoot BD - this week's claim report\n✅ Claimed: " + (done.join(", ") || "nothing yet") +
    "\n⏳ Still to check: " + (left.join(", ") || "all done!") +
    "\n🏆 Total claims logged on this device: " + ((state.log || []).length) +
    "\nOnly claim free games from official stores.";
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { APP_VERSION, STORES, checkGameLink, escapeHtml, nextEpicDrop, countdownParts, epicStatus, epicReminderIcs, weekKey, freshChecklist, loadChecklist, toggleClaim, nextUnchecked, reportText };
}

/* ---------- Browser UI ---------- */
if (typeof document !== "undefined") {
  const $ = (id) => document.getElementById(id);
  // localStorage can throw (private mode, blocked cookies) - never crash for it.
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* page still works */ } },
  };
  let lang = store.get("gameloot-lang") === "bn" ? "bn" : "en";
  let state = loadChecklist(store.get("gameloot-checklist"));
  const save = () => store.set("gameloot-checklist", JSON.stringify(state));

  const T = {
    en: { tag: "Claim free games daily, the safe way.", stores: "Official free-game pages", checklist: "This week's claim checklist",
      epicNext: "Next Epic drop (usually Thursday)", checkOfficial: "Times can change - always check the official page.",
      scam: "Fake free-game link checker", scamHint: "Paste a suspicious 'free game' link. We check it on your device, nothing is uploaded.",
      check: "Check link", share: "Copy / share report", claimed: "Claimed", open: "Open official page",
      paid: "Paid membership needed", reset: "Reset week", done: "done", linkLabel: "Suspicious link",
      live: "🟢 Drop should be live now - claim it before next Thursday!", soon: "🟡 Drop within 24 hours - get ready.",
      waiting: "⏳ Waiting for the next Thursday drop.", ics: "📅 Weekly calendar reminder", notify: "🔔 Notify me on this device",
      notifyOn: "🔔 Notifications on (this page open)", notifyDenied: "Notifications blocked in browser settings",
      nextStore: "▶ Open next unchecked store", allDone: "✅ All stores checked this week", logTitle: "Recent claims on this device",
      paste: "Paste from clipboard", clear: "Clear", claimedAt: "claimed",
      dupWarn: " was already marked claimed. Un-mark it? (Only do this if you ticked it by mistake - claiming twice is not needed.)",
      levels: { ok: "🟢 Looks official / low risk", low: "🟡 Low risk, stay careful", medium: "🟠 Medium risk", high: "🔴 High risk - do not login there", empty: "Paste a link first" } },
    bn: { tag: "প্রতিদিন free game claim করো, নিরাপদভাবে।", stores: "Official free-game page গুলো", checklist: "এই সপ্তাহের claim checklist",
      epicNext: "পরের Epic drop (সাধারণত বৃহস্পতিবার)", checkOfficial: "সময় বদলাতে পারে - সবসময় official page দেখে নাও।",
      scam: "ভুয়া free-game link checker", scamHint: "সন্দেহজনক 'free game' link paste করো। তোমার device-এই check হয়, কিছু upload হয় না।",
      check: "Link check করো", share: "Report copy / share", claimed: "Claim করা", open: "Official page খোলো",
      paid: "Paid membership লাগবে", reset: "সপ্তাহ reset", done: "শেষ", linkLabel: "সন্দেহজনক link",
      live: "🟢 Drop এখন live থাকার কথা - পরের বৃহস্পতিবারের আগে claim করো!", soon: "🟡 ২৪ ঘণ্টার মধ্যে drop - তৈরি থাকো।",
      waiting: "⏳ পরের বৃহস্পতিবারের drop-এর অপেক্ষা।", ics: "📅 সাপ্তাহিক calendar reminder", notify: "🔔 এই device-এ notify করো",
      notifyOn: "🔔 Notification চালু (page খোলা থাকলে)", notifyDenied: "Browser settings-এ notification বন্ধ আছে",
      nextStore: "▶ পরের unchecked store খোলো", allDone: "✅ এই সপ্তাহে সব store check শেষ", logTitle: "এই device-এ সাম্প্রতিক claim",
      paste: "Clipboard থেকে paste", clear: "মুছে ফেলো", claimedAt: "claim করা",
      dupWarn: " আগেই claimed mark করা ছিল। Un-mark করবে? (ভুলে tick দিয়ে থাকলেই শুধু করো - দুইবার claim লাগে না।)",
      levels: { ok: "🟢 Official মনে হচ্ছে / ঝুঁকি কম", low: "🟡 ঝুঁকি কম, তবু সাবধান", medium: "🟠 মাঝারি ঝুঁকি", high: "🔴 বেশি ঝুঁকি - ওখানে login করো না", empty: "আগে একটা link paste করো" } },
  };

  function render() {
    const t = T[lang];
    document.documentElement.lang = lang === "bn" ? "bn" : "en";
    $("tagline").textContent = t.tag;
    $("storesTitle").textContent = t.stores;
    $("checkTitle").textContent = t.checklist;
    $("epicTitle").textContent = t.epicNext;
    $("epicNote").textContent = t.checkOfficial;
    $("scamTitle").textContent = t.scam;
    $("scamHint").textContent = t.scamHint;
    $("checkBtn").textContent = t.check;
    $("linkLabel").textContent = t.linkLabel;
    $("shareBtn").textContent = t.share;
    $("resetBtn").textContent = t.reset;
    $("icsBtn").textContent = t.ics;
    $("pasteBtn").textContent = t.paste;
    $("clearBtn").textContent = t.clear;
    $("logTitle").textContent = t.logTitle;
    const nxt = nextUnchecked(state);
    $("nextBtn").textContent = nxt ? t.nextStore + ": " + nxt.name : t.allDone;
    $("nextBtn").disabled = !nxt;
    updateNotifyBtn();
    $("langBtn").textContent = lang === "bn" ? "EN" : "বাংলা";

    $("storeGrid").innerHTML = STORES.map((s) =>
      '<article class="card store' + (state.claimed[s.id] ? " done" : "") + '"><h3>' + s.name +
      (state.claimed[s.id] ? ' <span class="badge">✅ ' + t.claimed + "</span>" : "") +
      (s.paid ? ' <span class="badge">' + t.paid + "</span>" : "") + "</h3><p>" +
      (lang === "bn" ? s.noteBn : s.noteEn) + '</p><a class="btn" href="' + s.url + '" target="_blank" rel="noopener noreferrer" aria-label="' + escapeHtml(t.open + ": " + s.name) + '">' + t.open + " ↗</a></article>"
    ).join("");

    const fmtWhen = (iso) => new Date(iso).toLocaleString(lang === "bn" ? "bn-BD" : "en-GB",
      { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
    $("checkList").innerHTML = STORES.map((s) =>
      '<label class="check' + (state.claimed[s.id] ? " on" : "") + '"><input type="checkbox" data-store="' + s.id + '"' +
      (state.claimed[s.id] ? " checked" : "") + "> <span>" + s.name +
      (state.claimed[s.id] && state.claimedAt[s.id] ? "<small>" + t.claimedAt + " " + escapeHtml(fmtWhen(state.claimedAt[s.id])) + "</small>" : "") +
      "</span><em>" + (state.claimed[s.id] ? "✅ " + t.claimed : "⏳") + "</em></label>"
    ).join("");
    $("logList").innerHTML = (state.log || []).slice(-8).reverse().map((e) => {
      const st = STORES.find((x) => x.id === e.store);
      return "<li>✅ " + escapeHtml(st ? st.name : e.store) + " — " + escapeHtml(fmtWhen(e.at)) + "</li>";
    }).join("");
    document.querySelectorAll("[data-store]").forEach((el) =>
      el.addEventListener("change", () => {
        const st = STORES.find((x) => x.id === el.dataset.store);
        if (state.claimed[el.dataset.store] &&
            !confirm((st ? st.name : el.dataset.store) + T[lang].dupWarn)) { render(); return; }
        toggleClaim(state, el.dataset.store); save(); render();
        const again = document.querySelector('[data-store="' + el.dataset.store + '"]');
        if (again) again.focus(); // re-render must not throw keyboard users back to the top
      }));

    const done = STORES.filter((s) => state.claimed[s.id]).length;
    $("progress").textContent = done + " / " + STORES.length + " " + t.done;
    $("progressBar").style.width = (done / STORES.length * 100) + "%";
    $("progressBarWrap").setAttribute("aria-valuenow", done);
    $("progressBarWrap").setAttribute("aria-valuemax", STORES.length);
    const past = (state.history || []).slice(-3).map((h) => h.week + ": " +
      h.stores.map((id) => (STORES.find((x) => x.id === id) || {}).name || id).join(", "));
    $("historyLine").textContent = past.length
      ? (lang === "bn" ? "আগের সপ্তাহ: " : "Past weeks: ") + past.join(" · ") : "";
    tick();
  }
  function tick() {
    const st = epicStatus();
    const c = countdownParts(st.nextDrop);
    $("countdown").textContent = c.days + "d " + c.hours + "h " + c.mins + "m " + c.secs + "s";
    $("epicDate").textContent = st.nextDrop.toLocaleString(lang === "bn" ? "bn-BD" : "en-GB",
      { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
    if ($("epicPhase").textContent !== T[lang][st.phase]) $("epicPhase").textContent = T[lang][st.phase];
    maybeNotify(st);
  }
  let tickTimer = null;
  function startTick() {
    stopTick();
    tick();
    tickTimer = setInterval(tick, 1000);
  }
  function stopTick() { if (tickTimer) { clearInterval(tickTimer); tickTimer = null; } }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopTick(); else startTick(); // no wasted cycles in background
  });
  function updateNotifyBtn() {
    const b = $("notifyBtn");
    if (!("Notification" in window)) { b.textContent = T[lang].notifyDenied; b.disabled = true; return; }
    b.disabled = false;
    b.textContent = Notification.permission === "granted" && store.get("gameloot-notify") === "1"
      ? T[lang].notifyOn : Notification.permission === "denied" ? T[lang].notifyDenied : T[lang].notify;
  }
  function maybeNotify(st) {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    if (store.get("gameloot-notify") !== "1" || st.phase !== "live") return;
    const key = st.lastDrop.toISOString();
    if (store.get("gameloot-notified") === key) return; // once per drop
    store.set("gameloot-notified", key);
    try { new Notification("GameLoot BD", { body: T[lang].live, icon: "icons/icon-192.png" }); } catch (e) { /* ignore */ }
  }
  $("notifyBtn").addEventListener("click", async () => {
    if (!("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    if (perm === "granted") { store.set("gameloot-notify", "1"); tick(); }
    updateNotifyBtn();
  });
  $("icsBtn").addEventListener("click", () => {
    const blob = new Blob([epicReminderIcs()], { type: "text/calendar" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "gameloot-epic-weekly-reminder.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  $("nextBtn").addEventListener("click", () => {
    const nxt = nextUnchecked(state);
    if (nxt) window.open(nxt.url, "_blank", "noopener,noreferrer");
  });

  $("langBtn").addEventListener("click", () => {
    lang = lang === "bn" ? "en" : "bn"; store.set("gameloot-lang", lang); render();
    if ($("scamResult").innerHTML) runCheck(); // result label in the new language too
  });
  $("resetBtn").addEventListener("click", () => {
    if (!confirm(lang === "bn" ? "এই সপ্তাহের tick গুলো মুছে ফেলবে?" : "Clear this week's ticks?")) return;
    state = freshChecklist(state.history, state.log); save(); render();
  });
  let lastChecked = null;
  function runCheck() {
    const value = $("linkInput").value;
    const cacheKey = lang + "|" + value;
    if (cacheKey === lastChecked && $("scamResult").innerHTML) return; // faster: no repeat work
    lastChecked = cacheKey;
    const r = checkGameLink(value);
    const label = T[lang].levels[r.level];
    $("scamResult").innerHTML = "<strong>" + escapeHtml(label) + " (" + r.score + "/100)</strong><ul>" +
      r.reasons.map((x) => "<li>" + escapeHtml(x) + "</li>").join("") + "</ul>";
    $("scamResult").className = "result " + r.level;
  }
  $("checkForm").addEventListener("submit", (e) => { e.preventDefault(); runCheck(); });
  let checkTimer = null;
  $("linkInput").addEventListener("input", () => {
    clearTimeout(checkTimer);
    if (!$("linkInput").value.trim()) { $("scamResult").innerHTML = ""; $("scamResult").className = "result"; lastChecked = null; return; }
    checkTimer = setTimeout(runCheck, 250); // instant feel, no work per keystroke
  });
  $("clearBtn").addEventListener("click", () => {
    $("linkInput").value = ""; $("scamResult").innerHTML = ""; $("scamResult").className = "result";
    lastChecked = null; $("linkInput").focus();
  });
  $("pasteBtn").addEventListener("click", async () => {
    try {
      $("linkInput").value = await navigator.clipboard.readText();
      runCheck();
    } catch (e) { $("linkInput").focus(); } // permission denied: user can paste manually
  });
  $("shareBtn").addEventListener("click", async () => {
    const text = reportText(state, lang);
    try {
      if (navigator.share) await navigator.share({ title: "GameLoot BD", text });
      else { await navigator.clipboard.writeText(text); $("shareBtn").textContent = "✅ Copied"; setTimeout(render, 1500); }
    } catch (e) {
      if (e && e.name === "AbortError") return; // user cancelled the share sheet
      $("shareBtn").textContent = lang === "bn" ? "Copy হয়নি, আবার চেষ্টা করো" : "Copy failed, try again";
      setTimeout(render, 1800);
    }
  });

  render();
  startTick();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}
