# HackSmart 2.0 — Spaces submission (ready to paste)

Submit at: https://spaces.geekroom.co.in/hackathons/hacksmart-2
Deadline: **31 January 2027, 11:59 PM IST** · One submission per team · Editable until deadline

## Problem statement
Who Has the Battery?: trace every handover and resolve missing or damaged cases

## Project title
SwapTrace — Who Has the Battery?

## Project description
SwapTrace gives every battery in a swapping network a hash-linked chain of custody.
Each handover between drivers, swap stations and service hubs records who gave the
battery to whom, where, at what state of charge and in what condition — and embeds the
previous event's hash, so custody history cannot be quietly edited. A transparent
anomaly engine flags overdue custody (driver holding a pack >18 hours), sudden SoC
cliffs, repeat damage and broken custody chains. Missing or damaged batteries open a
case automatically with the last verified custodian, station, an evidence checklist and
a resolution flow that writes the recovery back into the chain. The ops dashboard shows
fleet KPIs, a station network map, status and handover charts, a searchable battery
registry, per-battery custody timelines with hash proof, and one-click CSV audit export.
Built solo with HTML/CSS/vanilla JS, zero-build and fully responsive, with 7 automated
tests covering chain verification, tamper detection, anomalies and case handling.
Production roadmap: Node.js API + PostgreSQL append-only custody ledger with SHA-256
and station signing keys, QR/NFC battery tags, photo evidence and overdue alerts.

## Public GitHub repository
https://github.com/yadavshruti6/swaptrace-hacksmart
<!-- Repo must be created once in the GitHub web UI (the Muse GitHub App cannot create
     repositories — 403). After creation, push this folder; see parent handoff steps. -->

## Team name
SwapTrace (Solo)

## Team size
1

## Member
- Full name: Shruti Yadav
- Email: shrutiyadav7861@gmail.com
- Phone: +91 9555579927

## Live demo (optional field)
<!-- Permanent: Vercel/GitHub Pages URL after repo creation + deploy.
     Interim single-file demo link expires 31 Dec 2026 — replace before submitting. -->
https://swaptrace-hacksmart.vercel.app

## Presentation (optional field)
presentation/SwapTrace_HackSmart2_Pitch.pdf (also .pptx in repo)

## Tech stack
HTML5, CSS, Vanilla JavaScript, Canvas/SVG charts, localStorage, Node.js test runner, Vercel
