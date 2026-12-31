# 🎮 GameLoot BD

Claim free games daily, the safe way.

I kept missing Epic's Thursday free game, and half the "free game" links floating around Facebook are fake login pages. So I made one small page for myself: official free-game links for the stores I use, a weekly checklist so I remember what I already claimed, and a quick checker for suspicious links. English and Bangla, works offline after the first load.

**Live:** https://abusufian777.github.io/gameloot-bd/

## What it does

- **Official store pages** — Epic, Steam, GOG, IndieGala, Prime Gaming and Legacy Games, each with a short honest note (Prime needs paid Prime, Legacy is closing, that kind of thing).
- **Epic countdown + reminders** — live countdown to the usual Thursday drop, a "drop should be live" state for the first 24 hours, a downloadable weekly calendar reminder (.ics), and an optional on-device browser notification (works while the page/PWA is open). Times can change, so always check the official page.
- **Weekly claim checklist + history** — tick off each store as you claim; the claim time is saved, un-marking an already-claimed store asks first (duplicate guard), recent claims stay listed, and "Open next unchecked store" jumps straight to the next official page. Saved on your device only, resets itself every Monday (history is kept), and you can copy/share a small report.
- **Fake free-game link checker** — paste a suspicious link and get a risk score with plain reasons. Catches fake store pages, one-letter lookalike domains, '@' userinfo tricks, redirect-away links, raw IP links and the classic "bKash/Nagad/Rocket free game / prize" scams. Checks as you type/paste. Runs fully on your device, nothing is uploaded.
- **EN ⇄ বাংলা toggle**, installable PWA, no account, no tracking.

## What it does not do

- It does **not** log in for you and does **not** auto-claim. Claiming stays your click, on the official site. That is on purpose — a page asking for your store password is exactly the scam this tool warns about.
- The link checker is a simple rule list. It catches common tricks (fake brand names, bait words, risky domains, `.apk` downloads, shorteners), but a brand-new clean-looking scam domain can still slip through. "Low risk" never means "100% safe".
- Prices and giveaways change fast. The official store page is always the final word — if a game shows a price there, it is not free, whatever any list says.

## Run it

Just open `index.html`, or serve the folder:

```bash
python3 -m http.server 8000
```

Tests (Node, no dependencies):

```bash
node tests/test.js
```

## বাংলা

প্রতিদিন free game claim করো, নিরাপদভাবে। Epic, Steam, GOG-তে free game আসে, আবার Facebook-এ ভুয়া free game link-ও ঘোরে। GameLoot BD এক পেজে official link, সাপ্তাহিক claim checklist আর ভুয়া link checker দেয়। কোনো login automation নেই, password চায় না, সবকিছু তোমার device-এই থাকে।

## License

MIT — see [LICENSE](LICENSE).

Made by [Abu Sufian](https://github.com/AbuSufian777) in Dhaka, Bangladesh.

## Changelog

- **v1.2.0** — Epic live/soon state, seconds countdown, weekly .ics reminder, optional on-device notification, claimed-at times, recent-claims history, duplicate un-mark guard, next-unchecked-store button, instant link checking with paste/clear, stronger checker (lookalikes, redirects, IPv6), faster offline cache.
- **v1.1.0** — '@' userinfo-trick detection, payment-brand scam rules, history across weeks.
