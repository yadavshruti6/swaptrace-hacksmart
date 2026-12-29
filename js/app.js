"use strict";
/* SwapTrace — hash-linked battery chain of custody.
   Pure logic (hashing, anomalies, integrity) is exported for Node tests;
   DOM code only runs in the browser. */

const STATIONS = [
  { id: "ST-DEL-01", name: "Connaught Place", x: 205, y: 105 },
  { id: "ST-DEL-02", name: "Karol Bagh", x: 120, y: 80 },
  { id: "ST-DEL-03", name: "Lajpat Nagar", x: 235, y: 185 },
  { id: "ST-NOI-01", name: "Noida Sec-62", x: 345, y: 150 },
  { id: "ST-GGN-01", name: "Gurugram Sec-29", x: 95, y: 205 },
  { id: "ST-GZB-01", name: "Ghaziabad Hub", x: 360, y: 55 },
];
const DRIVERS = ["Ramesh Kumar (DRV-1042)", "Sunita Devi (DRV-1187)", "Arjun Singh (DRV-0931)",
  "Priya Nair (DRV-1275)", "Mohd. Faizan (DRV-1108)", "Kavita Rao (DRV-1350)", "Deepak Yadav (DRV-0874)"];
const SERVICE = "Service Hub — Okhla";
const STATUS_LABEL = { "at-station": "At station", "with-driver": "With driver", "in-service": "In service", missing: "Missing", damaged: "Damaged" };
const STATUS_COLOR = { "at-station": "#00c853", "with-driver": "#40c4ff", "in-service": "#ffb300", missing: "#ff5252", damaged: "#ff9100" };

/* FNV-1a + xorshift expansion -> stable 32-hex demo hash.
   Production design (README) uses SHA-256 server-side; the chain rule is identical. */
function hashString(str) {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  let out = "";
  let a = h1, b = h2;
  for (let i = 0; i < 4; i++) {
    a = (Math.imul(a ^ (a >>> 13), 0xc2b2ae35) >>> 0);
    b = (Math.imul(b ^ (b >>> 11), 0x27d4eb2f) >>> 0);
    out += a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
  }
  return out.slice(0, 32);
}
function eventHash(ev) {
  return hashString([ev.batteryId, ev.from, ev.to, ev.station, ev.soc, ev.condition, ev.at, ev.prevHash].join("|"));
}
function makeEvent(batteryId, from, to, station, soc, condition, at, note, prevHash) {
  const ev = { batteryId, from, to, station, soc, condition, at, note: note || "", prevHash: prevHash || "GENESIS" };
  ev.hash = eventHash(ev);
  return ev;
}
function verifyChain(events) {
  for (let i = 0; i < events.length; i++) {
    if (events[i].hash !== eventHash(events[i])) return { ok: false, index: i, reason: "hash-mismatch" };
    if (i > 0 && events[i].prevHash !== events[i - 1].hash) return { ok: false, index: i, reason: "broken-link" };
    if (i > 0 && events[i].from !== events[i - 1].to) return { ok: false, index: i, reason: "custodian-gap" };
  }
  return { ok: true };
}
function statusOf(battery) {
  const last = battery.events[battery.events.length - 1];
  if (!last) return "at-station";
  if (last.condition === "missing") return "missing";
  if (last.condition === "damaged") return "damaged";
  if (last.to === SERVICE) return "in-service";
  if (STATIONS.some(s => last.to.startsWith(s.name))) return "at-station";
  return "with-driver";
}
function detectAnomalies(batteries, now) {
  const out = [];
  for (const b of batteries) {
    const evs = b.events, last = evs[evs.length - 1];
    if (!last) continue;
    const ageH = (now - new Date(last.at).getTime()) / 36e5;
    if (statusOf(b) === "with-driver" && ageH > 18)
      out.push({ batteryId: b.id, type: "Overdue custody", severity: "high",
        detail: `${last.to} has held ${b.id} for ${Math.round(ageH)}h without a swap (limit 18h).` });
    for (let i = 1; i < evs.length; i++) {
      if (evs[i - 1].soc - evs[i].soc > 45)
        out.push({ batteryId: b.id, type: "SoC cliff", severity: "medium",
          detail: `${b.id} charge fell ${evs[i - 1].soc}% → ${evs[i].soc}% between handovers — possible deep discharge or swapped pack.` });
    }
    const dmg = evs.filter(e => e.condition === "damaged").length;
    if (dmg >= 2)
      out.push({ batteryId: b.id, type: "Repeat damage", severity: "medium",
        detail: `${b.id} has ${dmg} damage reports in its history — route to service hub for inspection.` });
    const v = verifyChain(evs);
    if (!v.ok)
      out.push({ batteryId: b.id, type: "Broken chain", severity: "critical",
        detail: `${b.id} custody chain fails verification at event ${v.index + 1} (${v.reason}).` });
  }
  const rank = { critical: 0, high: 1, medium: 2 };
  return out.sort((x, y) => rank[x.severity] - rank[y.severity]);
}
function integrityScore(batteries) {
  if (!batteries.length) return 100;
  const ok = batteries.filter(b => verifyChain(b.events).ok).length;
  return Math.round((ok / batteries.length) * 100);
}
function seedData(now) {
  const H = 36e5, D = 24 * H;
  const t = (msAgo) => new Date(now - msAgo).toISOString();
  const specs = [
    // [id, health, [[from,to,stationIdx,soc,condition,msAgo,note],...]]
    ["BAT-1001", 94, [["Connaught Place (ST-DEL-01)", DRIVERS[0], 0, 96, "good", 3 * D, "Swap confirmed"], [DRIVERS[0], "Karol Bagh (ST-DEL-02)", 1, 38, "good", 2.6 * D, "Returned"], ["Karol Bagh (ST-DEL-02)", DRIVERS[3], 1, 97, "good", 5 * H, "Swap confirmed"]]],
    ["BAT-1002", 91, [["Lajpat Nagar (ST-DEL-03)", DRIVERS[1], 2, 95, "good", 2 * D, ""], [DRIVERS[1], "Connaught Place (ST-DEL-01)", 0, 41, "good", 1.7 * D, ""], ["Connaught Place (ST-DEL-01)", "Connaught Place (ST-DEL-01)", 0, 98, "good", 2 * H, "Charging complete"]]],
    ["BAT-1003", 88, [["Noida Sec-62 (ST-NOI-01)", DRIVERS[2], 3, 93, "good", 4 * D, ""], [DRIVERS[2], "Noida Sec-62 (ST-NOI-01)", 3, 35, "good", 3.5 * D, ""], ["Noida Sec-62 (ST-NOI-01)", DRIVERS[4], 3, 96, "good", 30 * H, "Swap confirmed — no return yet"]]],
    ["BAT-1004", 79, [["Gurugram Sec-29 (ST-GGN-01)", DRIVERS[5], 4, 94, "good", 5 * D, ""], [DRIVERS[5], "Gurugram Sec-29 (ST-GGN-01)", 4, 22, "damaged", 4.6 * D, "Cracked connector housing"], ["Gurugram Sec-29 (ST-GGN-01)", SERVICE, 4, 22, "good", 4 * D, "Sent for repair — cracked connector"]]],
    ["BAT-1005", 96, [["Ghaziabad Hub (ST-GZB-01)", DRIVERS[6], 5, 97, "good", 1 * D, ""], [DRIVERS[6], "Noida Sec-62 (ST-NOI-01)", 3, 44, "good", 20 * H, ""], ["Noida Sec-62 (ST-NOI-01)", "Noida Sec-62 (ST-NOI-01)", 3, 99, "good", 1 * H, "Ready"]]],
    ["BAT-1006", 85, [["Karol Bagh (ST-DEL-02)", DRIVERS[0], 1, 92, "good", 6 * D, ""], [DRIVERS[0], "Karol Bagh (ST-DEL-02)", 1, 30, "damaged", 5.5 * D, "Bent terminal pin"], ["Karol Bagh (ST-DEL-02)", DRIVERS[1], 1, 90, "good", 3 * D, "Reissued after check"], [DRIVERS[1], "Lajpat Nagar (ST-DEL-03)", 2, 28, "damaged", 2.5 * D, "Terminal pin bent again"]]],
    ["BAT-1007", 93, [["Connaught Place (ST-DEL-01)", DRIVERS[3], 0, 95, "good", 2.2 * D, ""], [DRIVERS[3], "Connaught Place (ST-DEL-01)", 0, 39, "good", 1.9 * D, ""], ["Connaught Place (ST-DEL-01)", DRIVERS[2], 0, 94, "good", 8 * H, ""]]],
    ["BAT-1008", 90, [["Lajpat Nagar (ST-DEL-03)", DRIVERS[4], 2, 96, "good", 3.2 * D, ""], [DRIVERS[4], "Lajpat Nagar (ST-DEL-03)", 2, 12, "good", 2.9 * D, "Deep discharge on return"], ["Lajpat Nagar (ST-DEL-03)", "Lajpat Nagar (ST-DEL-03)", 2, 97, "good", 6 * H, "Recharged, health check passed"]]],
    ["BAT-1009", 87, [["Noida Sec-62 (ST-NOI-01)", DRIVERS[5], 3, 94, "good", 7 * D, ""], [DRIVERS[5], "Ghaziabad Hub (ST-GZB-01)", 5, 36, "good", 6.5 * D, ""], ["Ghaziabad Hub (ST-GZB-01)", DRIVERS[6], 5, 95, "good", 52 * H, "No swap since — overdue"]]],
    ["BAT-1010", 98, [["Gurugram Sec-29 (ST-GGN-01)", "Gurugram Sec-29 (ST-GGN-01)", 4, 100, "good", 40 * 6e4, "Ready"]]],
    ["BAT-1011", 82, [["Connaught Place (ST-DEL-01)", DRIVERS[1], 0, 91, "good", 4.4 * D, ""], [DRIVERS[1], "Karol Bagh (ST-DEL-02)", 1, 33, "good", 4 * D, ""], ["Karol Bagh (ST-DEL-02)", DRIVERS[0], 1, 93, "missing", 26 * H, "Driver reports pack not in vehicle"]]],
    ["BAT-1012", 95, [["Ghaziabad Hub (ST-GZB-01)", DRIVERS[2], 5, 96, "good", 1.4 * D, ""], [DRIVERS[2], "Ghaziabad Hub (ST-GZB-01)", 5, 42, "good", 1 * D, ""], ["Ghaziabad Hub (ST-GZB-01)", DRIVERS[3], 5, 97, "good", 4 * H, ""]]],
  ];
  return specs.map(([id, health, evs]) => {
    const events = [];
    for (const [from, to, si, soc, cond, ago, note] of evs) {
      const prev = events.length ? events[events.length - 1].hash : "GENESIS";
      events.push(makeEvent(id, from, to, STATIONS[si].name, soc, cond, t(ago), note, prev));
    }
    return { id, health, events };
  });
}
function seedCases(batteries) {
  const cases = [];
  for (const b of batteries) {
    const st = statusOf(b), last = b.events[b.events.length - 1];
    if (st === "missing" || st === "damaged") {
      cases.push({ id: "CASE-" + b.id.slice(4), batteryId: b.id, kind: st, status: "open",
        openedAt: last.at, lastCustodian: last.from, station: last.station,
        summary: last.note || (st === "missing" ? "Battery not returned" : "Damage reported at handover"),
        checklist: ["Verify chain of custody", "Contact last custodian", "Check station CCTV / swap log", "Record resolution note"] });
    }
  }
  return cases;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { STATIONS, DRIVERS, SERVICE, hashString, makeEvent, verifyChain, statusOf, detectAnomalies, integrityScore, seedData, seedCases };
}

/* ---------------- Browser UI ---------------- */
if (typeof document !== "undefined") {
  const KEY = "swaptrace-v1";
  let state;
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { state = JSON.parse(raw); return; }
    } catch (e) { /* fresh seed below */ }
    const batteries = seedData(Date.now());
    state = { batteries, cases: seedCases(batteries) };
    save();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtDate = (iso) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  function ageText(iso) {
    const h = (Date.now() - new Date(iso).getTime()) / 36e5;
    if (h < 1) return Math.max(1, Math.round(h * 60)) + "m";
    if (h < 48) return Math.round(h) + "h";
    return (h / 24).toFixed(1) + "d";
  }
  function toast(msg) {
    const el = $("#toast"); el.textContent = msg; el.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { el.hidden = true; }, 4200);
  }
  const lastEv = (b) => b.events[b.events.length - 1];

  function render() {
    const now = Date.now();
    const counts = {};
    state.batteries.forEach(b => { const s = statusOf(b); counts[s] = (counts[s] || 0) + 1; });
    const openCases = state.cases.filter(c => c.status === "open");
    const anomalies = detectAnomalies(state.batteries, now);
    const integrity = integrityScore(state.batteries);
    $("#integrityPill").textContent = `Chain integrity ${integrity}%`;
    $("#heroCaseCount").textContent = openCases.length;
    $("#casePill").textContent = openCases.length + " open";
    const avgAge = state.batteries.length
      ? Math.round(state.batteries.reduce((a, b) => a + (now - new Date(lastEv(b).at).getTime()) / 36e5, 0) / state.batteries.length) : 0;
    $("#kpis").innerHTML = [
      ["Total batteries", state.batteries.length, ""],
      ["At stations", counts["at-station"] || 0, "good"],
      ["With drivers", counts["with-driver"] || 0, ""],
      ["Missing", counts.missing || 0, counts.missing ? "alert" : "good"],
      ["Damaged / service", (counts.damaged || 0) + (counts["in-service"] || 0), counts.damaged ? "warn" : ""],
      ["Avg custody age", avgAge + "h", avgAge > 18 ? "warn" : "good"],
    ].map(([label, val, cls]) => `<div class="kpi ${cls}"><b>${val}</b><span>${label}</span></div>`).join("");
    renderNetwork(counts); renderDonut(counts); renderBars(); renderTable(); renderCases(openCases); renderAnomalies(anomalies);
  }

  function renderNetwork() {
    const badStations = new Set(state.cases.filter(c => c.status === "open").map(c => c.station));
    const links = [[0,1],[0,2],[0,3],[1,4],[2,4],[3,5],[0,5],[2,3]];
    let svg = links.map(([a,b]) => `<line x1="${STATIONS[a].x}" y1="${STATIONS[a].y}" x2="${STATIONS[b].x}" y2="${STATIONS[b].y}" stroke="#1d4530" stroke-width="2" stroke-dasharray="5 5"/>`).join("");
    svg += STATIONS.map(s => {
      const here = state.batteries.filter(b => lastEv(b).station === s.name).length;
      const color = badStations.has(s.name) ? "#ff5252" : here >= 3 ? "#ffb300" : "#00c853";
      return `<g><circle cx="${s.x}" cy="${s.y}" r="17" fill="#0a2114" stroke="${color}" stroke-width="3"/>
        <text x="${s.x}" y="${s.y + 5}" text-anchor="middle" fill="#eafff2" font-size="13" font-weight="700">${here}</text>
        <text x="${s.x}" y="${s.y + 34}" text-anchor="middle" fill="#9fd3b4" font-size="11">${esc(s.name)}</text></g>`;
    }).join("");
    $("#networkSvg").innerHTML = svg;
  }
  function renderDonut(counts) {
    const cv = $("#donut"), ctx = cv.getContext("2d");
    const entries = Object.keys(STATUS_LABEL).filter(k => counts[k]);
    const total = entries.reduce((a, k) => a + counts[k], 0) || 1;
    ctx.clearRect(0, 0, 220, 220);
    let start = -Math.PI / 2;
    for (const k of entries) {
      const sweep = (counts[k] / total) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(110, 110);
      ctx.arc(110, 110, 92, start, start + sweep); ctx.closePath();
      ctx.fillStyle = STATUS_COLOR[k]; ctx.fill();
      start += sweep;
    }
    ctx.beginPath(); ctx.arc(110, 110, 56, 0, Math.PI * 2); ctx.fillStyle = "#0d2618"; ctx.fill();
    ctx.fillStyle = "#eafff2"; ctx.font = "800 30px system-ui"; ctx.textAlign = "center";
    ctx.fillText(String(total), 110, 112);
    ctx.font = "12px system-ui"; ctx.fillStyle = "#9fd3b4"; ctx.fillText("batteries", 110, 132);
    $("#donutLegend").innerHTML = entries.map(k =>
      `<li><i style="background:${STATUS_COLOR[k]}"></i>${STATUS_LABEL[k]} — <strong>${counts[k]}</strong></li>`).join("");
  }
  function renderBars() {
    const cv = $("#bars"), ctx = cv.getContext("2d");
    const days = [], labels = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate() - i);
      labels.push(d.toLocaleDateString("en-IN", { weekday: "short" }));
      days.push(state.batteries.reduce((a, b) => a + b.events.filter(e => {
        const ed = new Date(e.at); ed.setHours(0,0,0,0); return ed.getTime() === d.getTime();
      }).length, 0));
    }
    const max = Math.max(...days, 1);
    ctx.clearRect(0, 0, 520, 220);
    days.forEach((v, i) => {
      const x = 34 + i * 70, h = (v / max) * 150, y = 180 - h;
      ctx.fillStyle = i === 6 ? "#69f0ae" : "#00c853";
      ctx.beginPath(); ctx.roundRect(x, y, 42, h, 7); ctx.fill();
      ctx.fillStyle = "#eafff2"; ctx.font = "700 14px system-ui"; ctx.textAlign = "center";
      ctx.fillText(String(v), x + 21, y - 8);
      ctx.fillStyle = "#9fd3b4"; ctx.font = "12px system-ui";
      ctx.fillText(labels[i], x + 21, 202);
    });
  }
  function renderTable() {
    const q = $("#search").value.trim().toLowerCase();
    const sf = $("#statusFilter").value, stf = $("#stationFilter").value;
    const rows = state.batteries.filter(b => {
      const last = lastEv(b), st = statusOf(b);
      if (sf && st !== sf) return false;
      if (stf && last.station !== stf) return false;
      if (q && !(b.id + " " + last.to + " " + last.station).toLowerCase().includes(q)) return false;
      return true;
    });
    $("#batteryRows").innerHTML = rows.map(b => {
      const last = lastEv(b), st = statusOf(b);
      return `<tr data-id="${b.id}" tabindex="0" aria-label="View ${b.id} custody chain">
        <td><strong>${b.id}</strong></td>
        <td><span class="badge ${st}">${STATUS_LABEL[st]}</span></td>
        <td>${esc(last.to)}</td><td>${esc(last.station)}</td>
        <td><span class="meter"><i style="width:${last.soc}%"></i></span>${last.soc}%</td>
        <td>${b.health}%</td><td>${fmtDate(last.at)}</td><td>${ageText(last.at)}</td>
        <td aria-hidden="true">›</td></tr>`;
    }).join("");
    $("#emptyState").hidden = rows.length > 0;
    document.querySelectorAll("#batteryRows tr").forEach(tr => {
      const open = () => openDrawer(tr.dataset.id);
      tr.addEventListener("click", open);
      tr.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    });
  }
  function renderCases(openCases) {
    $("#caseList").innerHTML = openCases.length ? openCases.map(c => `
      <div class="case ${c.kind}">
        <h4>${c.id} · ${c.batteryId} — ${c.kind === "missing" ? "Missing" : "Damaged"}</h4>
        <p>${esc(c.summary)}</p>
        <p>Last custodian: <strong>${esc(c.lastCustodian)}</strong> · ${esc(c.station)} · opened ${fmtDate(c.openedAt)} (${ageText(c.openedAt)} ago)</p>
        <ul class="checklist">${c.checklist.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
        <div class="actions">
          <button class="btn small" data-view="${c.batteryId}" type="button">View chain</button>
          <button class="btn small primary" data-resolve="${c.id}" type="button">Resolve case ✓</button>
        </div>
      </div>`).join("")
      : `<p class="muted">🎉 No open cases. Every battery is accounted for.</p>`;
    document.querySelectorAll("[data-view]").forEach(b => b.addEventListener("click", () => openDrawer(b.dataset.view)));
    document.querySelectorAll("[data-resolve]").forEach(b => b.addEventListener("click", () => resolveCase(b.dataset.resolve)));
  }
  function renderAnomalies(anomalies) {
    $("#anomalyList").innerHTML = anomalies.length ? anomalies.map(a => `
      <div class="anomaly"><h4>${esc(a.type)} · ${a.batteryId} <span class="muted">(${a.severity})</span></h4>
      <p>${esc(a.detail)}</p></div>`).join("")
      : `<p class="muted">No anomalies detected. Custody looks clean.</p>`;
  }
  function openDrawer(id) {
    const b = state.batteries.find(x => x.id === id);
    if (!b) return;
    const last = lastEv(b), st = statusOf(b), v = verifyChain(b.events);
    $("#drawerBody").innerHTML = `
      <h3 id="drawerTitle" style="font-size:24px;margin:0">${b.id} <span class="badge ${st}">${STATUS_LABEL[st]}</span></h3>
      <p class="muted">Chain verification: ${v.ok ? "✅ intact — every hash and custodian link checks out" : "❌ failed at event " + (v.index + 1) + " (" + v.reason + ")"}</p>
      <div class="kv">
        <div><span>Current custodian</span><strong>${esc(last.to)}</strong></div>
        <div><span>Last station</span><strong>${esc(last.station)}</strong></div>
        <div><span>State of charge</span><strong>${last.soc}%</strong></div>
        <div><span>Battery health</span><strong>${b.health}%</strong></div>
      </div>
      <h4>Chain of custody (${b.events.length} events)</h4>
      <ol class="timeline">
        ${[...b.events].reverse().map(e => `
          <li class="${e.condition !== "good" ? "bad" : ""}">
            <div class="when">${fmtDate(e.at)} · ${esc(e.station)} · SoC ${e.soc}% · ${esc(e.condition)}</div>
            <div><strong>${esc(e.from)}</strong> → <strong>${esc(e.to)}</strong></div>
            ${e.note ? `<div class="muted">${esc(e.note)}</div>` : ""}
            <div class="hash">hash ${e.hash.slice(0, 16)}… · prev ${String(e.prevHash).slice(0, 16)}…</div>
          </li>`).join("")}
      </ol>
      <button class="btn primary" id="drawerHandover" type="button">Record handover for ${b.id}</button>`;
    $("#drawerOverlay").hidden = false;
    $("#drawerHandover").addEventListener("click", () => { closeDrawer(); openHandover(b.id); });
    $("#closeDrawer").focus();
  }
  function closeDrawer() { $("#drawerOverlay").hidden = true; }
  function resolveCase(caseId) {
    const c = state.cases.find(x => x.id === caseId);
    if (!c) return;
    const note = window.prompt(`Resolve ${caseId} (${c.batteryId}). Resolution note:`,
      c.kind === "missing" ? "Battery recovered and returned to station" : "Battery inspected at service hub");
    if (note === null) return;
    c.status = "resolved"; c.resolution = note; c.resolvedAt = new Date().toISOString();
    const b = state.batteries.find(x => x.id === c.batteryId);
    if (b) {
      const last = lastEv(b);
      const station = STATIONS.find(s => s.name === c.station) || STATIONS[0];
      b.events.push(makeEvent(b.id, last.to, `${station.name} (${station.id})`, station.name,
        Math.max(last.soc, 20), "good", new Date().toISOString(), "Case " + caseId + " resolved: " + note, last.hash));
    }
    save(); render();
    toast(`✅ ${caseId} resolved — ${c.batteryId} is back in the chain.`);
  }
  function fillHandoverSelects(selectedId) {
    $("#hBattery").innerHTML = state.batteries.map(b => `<option value="${b.id}">${b.id} — ${STATUS_LABEL[statusOf(b)]}</option>`).join("");
    if (selectedId) $("#hBattery").value = selectedId;
    const custodians = [...STATIONS.map(s => `${s.name} (${s.id})`), ...DRIVERS, SERVICE];
    $("#hTo").innerHTML = custodians.map(c => `<option>${esc(c)}</option>`).join("");
    $("#hStation").innerHTML = STATIONS.map(s => `<option>${esc(s.name)}</option>`).join("");
    syncHandoverFrom();
  }
  function syncHandoverFrom() {
    const b = state.batteries.find(x => x.id === $("#hBattery").value);
    if (b) { $("#hFrom").value = lastEv(b).to; $("#hStation").value = lastEv(b).station; }
  }
  function openHandover(selectedId) {
    fillHandoverSelects(selectedId);
    $("#handoverError").hidden = true;
    $("#handoverOverlay").hidden = false;
    $("#hTo").focus();
  }
  function closeHandover() { $("#handoverOverlay").hidden = true; }
  function submitHandover(ev) {
    ev.preventDefault();
    const b = state.batteries.find(x => x.id === $("#hBattery").value);
    const to = $("#hTo").value, station = $("#hStation").value;
    const soc = Number($("#hSoc").value), condition = $("#hCondition").value, note = $("#hNote").value.trim();
    const err = $("#handoverError");
    const fail = (m) => { err.textContent = m; err.hidden = false; };
    if (!b) return fail("Please choose a battery.");
    if (!to) return fail("Please choose the new custodian.");
    if (to === lastEv(b).to && condition === "good") return fail("New custodian is the same as current — choose who receives the battery.");
    if (!Number.isFinite(soc) || soc < 0 || soc > 100) return fail("State of charge must be between 0 and 100%.");
    const last = lastEv(b);
    b.events.push(makeEvent(b.id, last.to, to, station, soc, condition, new Date().toISOString(), note, last.hash));
    if (condition !== "good") {
      state.cases.push({ id: "CASE-" + b.id.slice(4) + "-" + state.cases.length, batteryId: b.id, kind: condition,
        status: "open", openedAt: new Date().toISOString(), lastCustodian: last.to, station,
        summary: note || (condition === "missing" ? "Battery not returned" : "Damage reported at handover"),
        checklist: ["Verify chain of custody", "Contact last custodian", "Check station CCTV / swap log", "Record resolution note"] });
    }
    save(); closeHandover(); render();
    toast(condition === "good"
      ? `✅ Handover recorded — ${b.id} is now with ${to}.`
      : `⚠️ ${b.id} marked ${condition} — case opened for ops.`);
  }
  function exportCsv() {
    const rows = [["battery_id","event_at","from","to","station","soc_pct","condition","note","hash","prev_hash"]];
    state.batteries.forEach(b => b.events.forEach(e =>
      rows.push([b.id, e.at, e.from, e.to, e.station, e.soc, e.condition, e.note, e.hash, e.prevHash])));
    const csv = rows.map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "swaptrace-custody-audit.csv"; a.click();
    URL.revokeObjectURL(a.href);
    toast("⬇ Custody audit CSV downloaded.");
  }

  document.addEventListener("DOMContentLoaded", () => {
    load();
    $("#stationFilter").innerHTML = `<option value="">All stations</option>` +
      STATIONS.map(s => `<option>${esc(s.name)}</option>`).join("");
    render();
    ["search", "statusFilter", "stationFilter"].forEach(id =>
      $("#" + id).addEventListener("input", renderTable));
    $("#clearFilters").addEventListener("click", () => {
      $("#search").value = ""; $("#statusFilter").value = ""; $("#stationFilter").value = ""; renderTable();
    });
    $("#openHandoverBtn").addEventListener("click", () => openHandover());
    $("#heroHandoverBtn").addEventListener("click", () => openHandover());
    $("#heroCasesBtn").addEventListener("click", () => $("#cases").scrollIntoView({ behavior: "smooth" }));
    $("#closeHandover").addEventListener("click", closeHandover);
    $("#cancelHandover").addEventListener("click", closeHandover);
    $("#handoverForm").addEventListener("submit", submitHandover);
    $("#hBattery").addEventListener("change", syncHandoverFrom);
    $("#closeDrawer").addEventListener("click", closeDrawer);
    $("#drawerOverlay").addEventListener("click", e => { if (e.target.id === "drawerOverlay") closeDrawer(); });
    $("#handoverOverlay").addEventListener("click", e => { if (e.target.id === "handoverOverlay") closeHandover(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") { closeDrawer(); closeHandover(); } });
    $("#exportBtn").addEventListener("click", exportCsv);
    $("#resetBtn").addEventListener("click", () => {
      if (!window.confirm("Reset demo data to the original seeded fleet?")) return;
      localStorage.removeItem(KEY); load(); render(); toast("↺ Demo data reset.");
    });
  });
}
