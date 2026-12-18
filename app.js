"use strict";
/* GameLoot BD - free games tracker + claim helper. No login automation, no passwords. */
const APP_VERSION = "1.0.0";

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
  "amazon.com": "Amazon / Prime Gaming", "gaming.amazon.com": "Prime Gaming",
  "legacygames.com": "Legacy Games",
};
const BRAND_WORDS = ["epic", "steam", "gog", "indiegala", "prime", "legacy", "fortnite", "gta", "roblox", "minecraft"];
const BAIT_WORDS = ["free", "claim", "giveaway", "bonus", "gift", "reward", "generator", "hack", "crack", "keygen", "vbucks", "robux", "verify", "login", "password", "otp", "pin"];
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
  return p.length <= 2 ? p.join(".") : p.slice(-2).join(".");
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
  const host = u.hostname.toLowerCase();
  const reg = registrable(host);
  const official = OFFICIAL_HOSTS[host] || OFFICIAL_HOSTS[reg];
  let score = 0;
  if (official && (host === reg || host === "www." + reg || OFFICIAL_HOSTS[host])) {
    reasons.push("Official " + official + " domain.");
    if (u.protocol !== "https:") { score += 20; reasons.push("But it is not HTTPS. Use the official site yourself."); }
    return { score: Math.min(score, 15), level: score > 0 ? "low" : "ok", reasons, official };
  }
  const text = (host + u.pathname + u.search).toLowerCase();
  for (const b of BRAND_WORDS) {
    if (text.includes(b)) { score += 35; reasons.push("Uses the name '" + b + "' but is not the official site."); break; }
  }
  let bait = 0;
  for (const w of BAIT_WORDS) if (text.includes(w)) bait++;
  if (bait) { score += Math.min(30, bait * 10); reasons.push("Bait words in the link (" + bait + " found)."); }
  if (RISKY_TLDS.some((t) => host.endsWith(t))) { score += 20; reasons.push("Risky domain ending, often used by scam pages."); }
  if (SHORTENERS.includes(reg)) { score += 25; reasons.push("Shortened link - the real destination is hidden."); }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) { score += 30; reasons.push("Raw IP address instead of a real site name."); }
  if (host.includes("xn--")) { score += 25; reasons.push("Punycode domain - may imitate a real name."); }
  if ((host.match(/-/g) || []).length >= 2) { score += 10; reasons.push("Many hyphens in the domain name."); }
  if (u.username) { score += 30; reasons.push("Has '@' trick hiding the real site."); }
  if (/\.(apk|exe|scr|bat|msi)(\?|$)/i.test(u.pathname)) { score += 30; reasons.push("Direct app/program download - a classic fake-game trap."); }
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
    if (!s || s.week !== weekKey()) {
      const old = s && s.claimed ? Object.keys(s.claimed).filter((k) => s.claimed[k]) : [];
      const f = freshChecklist();
      f.history = (s && Array.isArray(s.history) ? s.history : []).concat(old.length ? [{ week: s.week, stores: old }] : []).slice(-12);
      return f;
    }
    return s;
  } catch (e) { return freshChecklist(); }
}
function toggleClaim(state, storeId) {
  state.claimed[storeId] = !state.claimed[storeId];
  return state;
}
function reportText(state, lang) {
  const done = STORES.filter((s) => state.claimed[s.id]).map((s) => s.name);
  const left = STORES.filter((s) => !state.claimed[s.id]).map((s) => s.name);
  if (lang === "bn") {
    return "🎮 GameLoot BD - এই সপ্তাহের claim report\n✅ Claim করা: " + (done.join(", ") || "এখনো কিছু না") +
      "\n⏳ বাকি: " + (left.join(", ") || "সব শেষ!") + "\nFree game শুধু official store থেকেই claim করো।";
  }
  return "🎮 GameLoot BD - this week's claim report\n✅ Claimed: " + (done.join(", ") || "nothing yet") +
    "\n⏳ Still to check: " + (left.join(", ") || "all done!") + "\nOnly claim free games from official stores.";
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { APP_VERSION, STORES, checkGameLink, nextEpicDrop, countdownParts, weekKey, freshChecklist, loadChecklist, toggleClaim, reportText };
}

/* ---------- Browser UI ---------- */
if (typeof document !== "undefined") {
  const $ = (id) => document.getElementById(id);
  let lang = localStorage.getItem("gameloot-lang") || "en";
  let state = loadChecklist(localStorage.getItem("gameloot-checklist"));
  const save = () => localStorage.setItem("gameloot-checklist", JSON.stringify(state));

  const T = {
    en: { tag: "Free games, claimed the safe way.", stores: "Official free-game pages", checklist: "This week's claim checklist",
      epicNext: "Next Epic drop (usually Thursday)", checkOfficial: "Times can change - always check the official page.",
      scam: "Fake free-game link checker", scamHint: "Paste a suspicious 'free game' link. We check it on your device, nothing is uploaded.",
      check: "Check link", share: "Copy / share report", claimed: "Claimed", open: "Open official page",
      paid: "Paid membership needed", reset: "Reset week", done: "done" },
    bn: { tag: "Free game, নিরাপদভাবে claim করো।", stores: "Official free-game page গুলো", checklist: "এই সপ্তাহের claim checklist",
      epicNext: "পরের Epic drop (সাধারণত বৃহস্পতিবার)", checkOfficial: "সময় বদলাতে পারে - সবসময় official page দেখে নাও।",
      scam: "ভুয়া free-game link checker", scamHint: "সন্দেহজনক 'free game' link paste করো। তোমার device-এই check হয়, কিছু upload হয় না।",
      check: "Link check করো", share: "Report copy / share", claimed: "Claim করা", open: "Official page খোলো",
      paid: "Paid membership লাগবে", reset: "সপ্তাহ reset", done: "শেষ" },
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
    $("shareBtn").textContent = t.share;
    $("resetBtn").textContent = t.reset;
    $("langBtn").textContent = lang === "bn" ? "EN" : "বাংলা";

    $("storeGrid").innerHTML = STORES.map((s) =>
      '<article class="card store"><h3>' + s.name + (s.paid ? ' <span class="badge">' + t.paid + "</span>" : "") + "</h3><p>" +
      (lang === "bn" ? s.noteBn : s.noteEn) + '</p><a class="btn" href="' + s.url + '" target="_blank" rel="noopener noreferrer">' + t.open + " ↗</a></article>"
    ).join("");

    $("checkList").innerHTML = STORES.map((s) =>
      '<label class="check' + (state.claimed[s.id] ? " on" : "") + '"><input type="checkbox" data-store="' + s.id + '"' +
      (state.claimed[s.id] ? " checked" : "") + "> <span>" + s.name + "</span><em>" + (state.claimed[s.id] ? "✅ " + t.claimed : "⏳") + "</em></label>"
    ).join("");
    document.querySelectorAll("[data-store]").forEach((el) =>
      el.addEventListener("change", () => { toggleClaim(state, el.dataset.store); save(); render(); }));

    const done = STORES.filter((s) => state.claimed[s.id]).length;
    $("progress").textContent = done + " / " + STORES.length + " " + t.done;
    $("progressBar").style.width = (done / STORES.length * 100) + "%";
    tick();
  }
  function tick() {
    const c = countdownParts(nextEpicDrop());
    $("countdown").textContent = c.days + "d " + c.hours + "h " + c.mins + "m";
  }
  setInterval(tick, 30000);

  $("langBtn").addEventListener("click", () => { lang = lang === "bn" ? "en" : "bn"; localStorage.setItem("gameloot-lang", lang); render(); });
  $("resetBtn").addEventListener("click", () => { state = freshChecklist(); save(); render(); });
  $("checkBtn").addEventListener("click", () => {
    const r = checkGameLink($("linkInput").value);
    const label = { ok: "🟢 Looks official / low risk", low: "🟡 Low risk, stay careful", medium: "🟠 Medium risk", high: "🔴 High risk - do not login there", empty: "Paste a link first" }[r.level];
    $("scamResult").innerHTML = "<strong>" + label + " (" + r.score + "/100)</strong><ul>" +
      r.reasons.map((x) => "<li>" + x.replace(/</g, "&lt;") + "</li>").join("") + "</ul>";
    $("scamResult").className = "result " + r.level;
  });
  $("shareBtn").addEventListener("click", async () => {
    const text = reportText(state, lang);
    try {
      if (navigator.share) await navigator.share({ title: "GameLoot BD", text });
      else { await navigator.clipboard.writeText(text); $("shareBtn").textContent = "✅ Copied"; setTimeout(render, 1500); }
    } catch (e) { /* user cancelled */ }
  });

  render();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}
