# ⚡ SwapTrace — Who Has the Battery?

**HackSmart 2.0 · Problem Statement 2: “Who Has the Battery?”**
Solo project by **Shruti Yadav** (B.Tech ECE, IIIT Kota ’27)

> Every handover traced. Every missing battery found.

![SwapTrace dashboard](docs/screenshot-dashboard.png)

## The problem

In a battery-swapping network, a battery passes through many hands — drivers, swap
stations, service hubs. When a pack goes **missing** or arrives **damaged**, ops teams
often cannot answer the simplest question: *who had it last, and what proof do we have?*
Disputes drag, batteries leak out of the fleet, and honest drivers get blamed.

## The solution

SwapTrace gives every battery a **hash-linked chain of custody**:

1. **Scan & hand over** — driver and station confirm the swap; state of charge (SoC)
   and condition are recorded.
2. **Hash-linked event** — each custody event embeds the previous event's hash, so
   history cannot be quietly edited. Tampering is detected instantly.
3. **Anomaly engine** — transparent rules flag overdue custody (>18h with a driver),
   SoC cliffs (>45-point drops), repeat damage, custodian gaps and hash mismatches.
4. **Case queue** — missing/damaged batteries open a case with the last verified
   custodian, station, evidence checklist and a one-click resolution flow that
   writes the recovery back into the chain.

## Live demo

- **App:** https://swaptrace-hacksmart.vercel.app *(see SUBMISSION.md if the URL differs)*
- Seeded with a realistic 12-battery, 6-station Delhi NCR fleet. Record handovers,
  open a battery's chain, resolve cases — changes persist in your browser.
- **Audit export:** one click downloads the full custody ledger as CSV.

## Features

- 📊 Ops dashboard — fleet KPIs, status donut, 7-day handover chart, station network map
- 🔗 Per-battery chain-of-custody timeline with hash + previous-hash proof
- ✅ Chain verification (hash mismatch / broken link / custodian gap detection)
- 🚨 Anomaly engine with explainable rules — no black box
- 🗂️ Missing & damaged case queue with evidence checklist and resolution notes
- 🔍 Registry search + status/station filters, custody-age tracking
- ⬇ CSV audit export · ↺ demo reset · ♿ keyboard accessible, responsive, print-friendly

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | HTML5, modern CSS, vanilla JS (ES2020) | Zero-build, instant load, works anywhere |
| Charts / map | Canvas + inline SVG | No heavy dependencies |
| Persistence (demo) | localStorage | Full workflow without a backend |
| Tests | Node.js built-in test runner | 7 tests over the pure custody logic |
| Hosting | Vercel | Static, global CDN |

The custody logic (`hashString`, `verifyChain`, `detectAnomalies`, `statusOf`) is pure
and framework-free, so it ports directly to a server.

## Run locally

```bash
git clone https://github.com/yadavshruti6/swaptrace-hacksmart.git
cd swaptrace-hacksmart
python3 -m http.server 8000   # or: npx serve .
# open http://localhost:8000
npm test                      # node --test tests/app.test.js
```

## Production architecture (roadmap)

```
Driver app / station kiosk (QR scan)
        │  signed handover (both parties confirm)
        ▼
API (Node.js + Express) ──► PostgreSQL (append-only custody_events)
        │                        │ hash = SHA-256(event ‖ prev_hash)
        ├──► Anomaly worker (rules + scheduled overdue scans)
        ├──► Case service (missing/damaged workflow, notifications)
        └──► Ops dashboard (this UI, live data)
```

- **SHA-256** server-side hashing with per-station signing keys; the demo uses a
  fast stable hash with the identical chain rule.
- **QR/NFC battery tags** + photo evidence at damaged handovers.
- **Idempotent handover API** (`POST /handovers`, `GET /batteries/:id/chain`,
  `POST /cases/:id/resolve`) with role-based access for drivers, stations and ops.
- **Alerts** via SMS/WhatsApp to the last custodian when custody goes overdue.

## Project structure

```
index.html          Dashboard UI
css/styles.css      Design system (dark, green, responsive)
js/app.js           Custody logic (pure, tested) + browser UI
tests/app.test.js   7 Node tests: chains, tamper detection, anomalies, cases
docs/               Screenshot
presentation/       Pitch deck (PPTX + PDF)
SUBMISSION.md       Ready-to-paste HackSmart Spaces submission fields
```

## Author

**Shruti Yadav** — Full-stack developer (React, Next.js, Node.js, Python/Flask),
IIIT Kota ’27 · [GitHub](https://github.com/yadavshruti6) ·
[LinkedIn](https://www.linkedin.com/in/shruti-yadav-57108a2a3/) ·
[Portfolio](https://yadavshruti6.github.io/shruti-yadav-portfolio-site/)
