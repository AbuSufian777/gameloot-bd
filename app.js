"use strict";
/* GameLoot BD - free games tracker + claim helper. No login automation, no passwords. */
const APP_VERSION = "1.1.0";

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
    score = Math.min(100, score);
    const level = score >= 60 ? "high" : score >= 30 ? "medium" : score > 0 ? "low" : "ok";
    return { score, level, reasons, official: hasUserinfo ? null : official };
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
  const mins = Math.floor(ms / 6e4);
  return { days, hours, mins };
}

/* Checklist: claimed this week per store, resets automatically each Monday. */
function weekKey(date) {
  const d = new Date(date || Date.now());
  const day = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - day);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function freshChecklist() { return { week: weekKey(), claimed: {}, history: [] }; }
function loadChecklist(raw) {
  try {
    const s = JSON.parse(raw);
    const claimed = s && s.claimed && typeof s.claimed === "object" && !Array.isArray(s.claimed) ? s.claimed : {};
    const history = s && Array.isArray(s.history) ? s.history.filter((h) => h && Array.isArray(h.stores)) : [];
    if (!s || s.week !== weekKey()) {
      const old = Object.keys(claimed).filter((k) => claimed[k] && STORES.some((x) => x.id === k));
      const f = freshChecklist();
      f.history = history.concat(old.length ? [{ week: s.week, stores: old }] : []).slice(-12);
      return f;
    }
    return { week: s.week, claimed, history };
  } catch (e) { return freshChecklist(); }
}
function toggleClaim(state, storeId) {
  if (!STORES.some((s) => s.id === storeId)) return state; // ignore junk ids
  if (!state.claimed) state.claimed = {};
  state.claimed[storeId] = !state.claimed[storeId];
  return state;
}
function reportText(state, lang) {
  const done = STORES.filter((s) => state.claimed && state.claimed[s.id]).map((s) => s.name);
  const left = STORES.filter((s) => !(state.claimed && state.claimed[s.id])).map((s) => s.name);
  if (lang === "bn") {
    return "🎮 GameLoot BD - এই সপ্তাহের claim report\n✅ Claim করা: " + (done.join(", ") || "এখনো কিছু না") +
      "\n⏳ বাকি: " + (left.join(", ") || "সব শেষ!") + "\nFree game শুধু official store থেকেই claim করো।";
  }
  return "🎮 GameLoot BD - this week's claim report\n✅ Claimed: " + (done.join(", ") || "nothing yet") +
    "\n⏳ Still to check: " + (left.join(", ") || "all done!") + "\nOnly claim free games from official stores.";
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { APP_VERSION, STORES, checkGameLink, escapeHtml, nextEpicDrop, countdownParts, weekKey, freshChecklist, loadChecklist, toggleClaim, reportText };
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
      levels: { ok: "🟢 Looks official / low risk", low: "🟡 Low risk, stay careful", medium: "🟠 Medium risk", high: "🔴 High risk - do not login there", empty: "Paste a link first" } },
    bn: { tag: "প্রতিদিন free game claim করো, নিরাপদভাবে।", stores: "Official free-game page গুলো", checklist: "এই সপ্তাহের claim checklist",
      epicNext: "পরের Epic drop (সাধারণত বৃহস্পতিবার)", checkOfficial: "সময় বদলাতে পারে - সবসময় official page দেখে নাও।",
      scam: "ভুয়া free-game link checker", scamHint: "সন্দেহজনক 'free game' link paste করো। তোমার device-এই check হয়, কিছু upload হয় না।",
      check: "Link check করো", share: "Report copy / share", claimed: "Claim করা", open: "Official page খোলো",
      paid: "Paid membership লাগবে", reset: "সপ্তাহ reset", done: "শেষ", linkLabel: "সন্দেহজনক link",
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
    $("langBtn").textContent = lang === "bn" ? "EN" : "বাংলা";

    $("storeGrid").innerHTML = STORES.map((s) =>
      '<article class="card store"><h3>' + s.name + (s.paid ? ' <span class="badge">' + t.paid + "</span>" : "") + "</h3><p>" +
      (lang === "bn" ? s.noteBn : s.noteEn) + '</p><a class="btn" href="' + s.url + '" target="_blank" rel="noopener noreferrer" aria-label="' + escapeHtml(t.open + ": " + s.name) + '">' + t.open + " ↗</a></article>"
    ).join("");

    $("checkList").innerHTML = STORES.map((s) =>
      '<label class="check' + (state.claimed[s.id] ? " on" : "") + '"><input type="checkbox" data-store="' + s.id + '"' +
      (state.claimed[s.id] ? " checked" : "") + "> <span>" + s.name + "</span><em>" + (state.claimed[s.id] ? "✅ " + t.claimed : "⏳") + "</em></label>"
    ).join("");
    document.querySelectorAll("[data-store]").forEach((el) =>
      el.addEventListener("change", () => {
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
    const drop = nextEpicDrop();
    const c = countdownParts(drop);
    $("countdown").textContent = c.days + "d " + c.hours + "h " + c.mins + "m";
    $("epicDate").textContent = drop.toLocaleString(lang === "bn" ? "bn-BD" : "en-GB",
      { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  }
  setInterval(tick, 30000);

  $("langBtn").addEventListener("click", () => {
    lang = lang === "bn" ? "en" : "bn"; store.set("gameloot-lang", lang); render();
    if ($("scamResult").innerHTML) runCheck(); // result label in the new language too
  });
  $("resetBtn").addEventListener("click", () => {
    if (!confirm(lang === "bn" ? "এই সপ্তাহের tick গুলো মুছে ফেলবে?" : "Clear this week's ticks?")) return;
    state = freshChecklist(); save(); render();
  });
  function runCheck() {
    const r = checkGameLink($("linkInput").value);
    const label = T[lang].levels[r.level];
    $("scamResult").innerHTML = "<strong>" + escapeHtml(label) + " (" + r.score + "/100)</strong><ul>" +
      r.reasons.map((x) => "<li>" + escapeHtml(x) + "</li>").join("") + "</ul>";
    $("scamResult").className = "result " + r.level;
  }
  $("checkForm").addEventListener("submit", (e) => { e.preventDefault(); runCheck(); });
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
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}
