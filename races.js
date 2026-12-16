/* ============================================================
   Live races: group stage, knockouts, admin winner buttons.
   Every open page refetches when the database pings "races-1".
   ============================================================ */
const RACES = { v: -1, d: null, seen: null, live: false, busy: false };
let DRAFT = null; // groups being set up by the admin

async function racesApi(action, data = {}) {
  let res;
  try {
    res = await fetch(CONFIG.api.replace(/api$/, "races"), {
      method: "POST", headers: { "Content-Type": "application/json", apikey: CONFIG.key },
      body: JSON.stringify({ action, token: action === "get" ? undefined : TOKEN, ...data }),
    });
  } catch { throw new Error("No connection. Check your internet and try again."); }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || "Something went wrong. Try again.");
  return j;
}
const isAdminOpen = () => !$("#admin").classList.contains("hidden");
const myRaceId = () => ME && !isAdminOpen() && RACES.d ? Object.keys(RACES.d.drivers).find((id) => RACES.d.drivers[id].username === ME.account.username) : null;

function applyRaces(r) {
  if (r.version <= RACES.v) return;
  const first = RACES.v < 0;
  RACES.v = r.version; RACES.d = r.races;
  const won = {};
  if (r.races) [...r.races.matches, ...r.races.ko].forEach((m) => { if (m.w && !m.bye) won[m.id] = m.w; });
  const fresh = Object.keys(won).filter((id) => RACES.seen?.[id] !== won[id]);
  RACES.seen = won;
  drawRaces(first ? [] : fresh);
  if (!first && fresh.length && ME && !isAdminOpen()) {
    const id = fresh[fresh.length - 1], d = r.races.drivers[won[id]];
    toast(id === "F" ? `@${d.roblox} wins Midnight Corsa 2.0` : `@${d.roblox} won ${raceName(id)}`);
  }
}
const raceName = (id) => { const k = RACES.d.ko.find((m) => m.id === id); return k ? k.name : `a Group ${id[0]} race`; };
async function syncRaces() { try { applyRaces(await racesApi("get")); } catch {} }

/* ---------------- drawing ---------------- */
function racer(m, side, admin) {
  const id = m[side], d = id && RACES.d.drivers[id];
  if (!d) return `<div class="racer empty-slot"><div class="avatar">${icon("user")}</div><span>${m.bye ? "No opponent" : esc(m["l" + side] || "To be decided")}</span></div>`;
  const cls = m.w ? (m.w === id ? "won" : "lost") : "";
  const inner = `<div class="avatar">${avatarImg(d)}</div>
    <span class="racer-text"><strong>@${esc(d.roblox)}</strong><small>${esc(d.car)}</small></span>
    ${m.w === id ? `<em>${m.bye ? "Through" : "Won"}</em>` : admin && m.a && m.b && !m.w ? `<em class="pick">Won</em>` : ""}`;
  return admin && m.a && m.b
    ? `<button class="racer ${cls}" data-race="${m.id}" data-win="${id}">${inner}</button>`
    : `<div class="racer ${cls} ${id === myRaceId() ? "you" : ""}">${inner}</div>`;
}
function raceCard(m, admin, fresh) {
  const next = RACES.d.next === m.id;
  return `<div class="race ${next ? "next" : ""} ${fresh.includes(m.id) ? "fresh" : ""}">
    <div class="race-top"><span>${m.name || `Group ${m.g} · Round ${m.r}`}</span>${next ? "<b>Up next</b>" : m.w ? "<span>Finished</span>" : ""}</div>
    ${racer(m, "a", admin)}${racer(m, "b", admin)}</div>`;
}
function groupTable(g) {
  const d = RACES.d;
  return `<div class="card table-card group"><h3>Group ${g}</h3><table class="lb"><thead><tr><th>Pos</th><th>Driver</th><th>Raced</th><th>Won</th><th>Lost</th></tr></thead><tbody>
    ${d.standings[g].map((r, i) => { const p = d.drivers[r.id]; return `<tr class="${i < 3 ? "through" : ""} ${r.id === myRaceId() ? "mine" : ""}">
      <td class="rank">${i + 1}</td><td><div class="who"><div class="avatar">${avatarImg(p)}</div><div><strong>@${esc(p.roblox)}</strong><small>${esc(p.car)}</small></div></div></td>
      <td>${r.p}</td><td><b>${r.w}</b></td><td>${r.l}</td></tr>`; }).join("")}</tbody></table></div>`;
}
function racesHTML(admin, fresh) {
  const d = RACES.d;
  if (!d) return `<div class="card empty">${admin ? "" : "The races haven't been drawn yet. They'll appear here as soon as they are."}</div>`;
  const all = [...d.matches, ...d.ko], done = d.matches.filter((m) => m.w).length;
  const next = all.find((m) => m.id === d.next), champ = d.champion && d.drivers[d.champion];
  const ko = (id) => raceCard(d.ko.find((m) => m.id === id), admin, fresh);
  const bracket = `<section><h3 class="sec">Knockouts</h3><div class="bracket">
      <div class="col"><p class="label">Quarter-finals</p>${ko("QF1")}${ko("QF2")}</div>
      <div class="col"><p class="label">Semi-finals</p>${ko("SF1")}${ko("SF2")}</div>
      <div class="col"><p class="label">Finals</p>${ko("F")}${ko("P3")}</div></div></section>`;
  const groups = `<section><h3 class="sec">Group standings</h3><p class="muted sec-sub">Top 3 in each group go through. Group winners go straight to the semi-finals. Ties are split by the races between the tied drivers, then race number.</p>
      <div class="groups">${groupTable("A")}${groupTable("B")}</div></section>
    <section><h3 class="sec">Group races <span class="muted">${done} of ${d.matches.length} done</span></h3>
      <div class="race-grid">${[...d.matches].sort((a, b) => !!a.w - !!b.w).map((m) => raceCard(m, admin, fresh)).join("")}</div></section>`;
  return `${champ ? `<div class="card champion">${champ.photo ? `<img src="${esc(champ.photo)}" alt="">` : ""}<div><p class="label">Champion</p><h2>@${esc(champ.roblox)}</h2><p class="muted">${esc(champ.car)}${champ.team ? " · " + esc(champ.team) : ""}</p></div></div>` : ""}
    ${next ? `<section class="spot">${raceCard(next, admin, [])}</section>` : ""}
    ${d.groupsDone ? bracket + groups : groups + bracket}`;
}
function drawRaces(fresh = []) {
  $("#racesBody").innerHTML = racesHTML(false, fresh);
  const tools = $("#adminRaceTools"), body = $("#adminRacesBody");
  if (RACES.d) {
    DRAFT = null;
    tools.innerHTML = `<p class="muted">Tap the driver who won. Tap again to undo.</p><div>
      ${RACES.d.closed || !RACES.d.groupsDone ? `<button class="btn ghost sm" data-do="close">${RACES.d.closed ? "Reopen group stage" : "End group stage early"}</button>` : ""}
      <button class="btn ghost sm" data-do="reset">Delete races</button></div>`;
    body.innerHTML = racesHTML(true, fresh);
  } else if (DRAFT) drawDraft();
  else {
    tools.innerHTML = "";
    body.innerHTML = `<div class="card empty"><p>No races yet. Split the drivers into two groups to begin.</p><button class="btn primary" data-do="draft">${icon("flag")}Create races</button></div>`;
  }
}

/* ---------------- admin: create races ---------------- */
const draftDrivers = () => ADMIN.people.filter((p) => p.registration?.role === "driver");
function shuffleDraft() {
  const l = draftDrivers().map((p) => p.id);
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  const half = Math.ceil(l.length / 2);
  DRAFT = { A: l.slice(0, half), B: l.slice(half), out: [] };
}
function drawDraft() {
  const by = Object.fromEntries(draftDrivers().map((p) => [p.id, p]));
  for (const k of ["A", "B", "out"]) DRAFT[k] = DRAFT[k].filter((id) => by[id]);
  const n = (x) => (x.length * (x.length - 1)) / 2;
  const row = (id, k) => `<div class="draft-row"><div class="avatar">${avatarImg(by[id])}</div><span class="racer-text"><strong>@${esc(by[id].roblox)}</strong><small>${esc(by[id].registration.car)}</small></span>
    ${["A", "B", "out"].filter((t) => t !== k).map((t) => `<button class="btn ghost sm" data-move="${id}" data-to="${t}">${t === "out" ? "Leave out" : "Group " + t}</button>`).join("")}</div>`;
  $("#adminRaceTools").innerHTML = `<p class="muted">Everyone races everyone in their group: ${n(DRAFT.A) + n(DRAFT.B)} group races, then the knockouts.</p><div>
    <button class="btn ghost sm" data-do="cancel">Cancel</button><button class="btn ghost sm" data-do="shuffle">Shuffle</button>
    <button class="btn primary sm" data-do="create">Start races</button></div>`;
  $("#adminRacesBody").innerHTML = `<div class="groups">${["A", "B"].map((k) => `<div class="card"><p class="label">Group ${k} · ${DRAFT[k].length} drivers</p>${DRAFT[k].map((id) => row(id, k)).join("")}</div>`).join("")}</div>
    ${DRAFT.out.length ? `<div class="card" style="margin-top:16px"><p class="label">Left out</p>${DRAFT.out.map((id) => row(id, "out")).join("")}</div>` : ""}`;
}
async function raceChange(action, data) {
  if (RACES.busy) return;
  RACES.busy = true; $("#admin-races").classList.add("saving");
  try { applyRaces(await racesApi(action, data)); }
  catch (err) { toast(err.message); syncRaces(); }
  RACES.busy = false; $("#admin-races").classList.remove("saving");
}
$("#admin-races").addEventListener("click", async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const { race, win, move, to } = b.dataset;
  if (race) {
    const m = [...RACES.d.matches, ...RACES.d.ko].find((x) => x.id === race);
    if (m.w && !confirm(m.w === win ? "Undo this result?" : `Change the winner to @${RACES.d.drivers[win].roblox}?`)) return;
    return raceChange("win", { id: race, w: m.w === win ? null : win });
  }
  if (move) { for (const k of ["A", "B", "out"]) DRAFT[k] = DRAFT[k].filter((x) => x !== move); DRAFT[to].push(move); return drawDraft(); }
  const act = b.dataset.do;
  if (act === "draft") { await loadAdmin(); if (draftDrivers().length < 4) return toast("You need at least 4 registered drivers."); shuffleDraft(); drawDraft(); }
  if (act === "shuffle") { shuffleDraft(); drawDraft(); }
  if (act === "cancel") { DRAFT = null; drawRaces(); }
  if (act === "create") raceChange("create", { A: DRAFT.A, B: DRAFT.B });
  if (act === "close" && (RACES.d.closed || confirm("End the group stage now? The top 3 in each group go through as the standings are."))) raceChange("close", { closed: !RACES.d.closed });
  if (act === "reset" && confirm("Delete all races and results? This can't be undone.")) raceChange("reset");
});
$$("[data-admin-tab]").forEach((b) => b.addEventListener("click", () => {
  $$("[data-admin-tab]").forEach((x) => x.classList.toggle("active", x === b));
  $("#admin-people").classList.toggle("hidden", b.dataset.adminTab !== "people");
  $("#admin-races").classList.toggle("hidden", b.dataset.adminTab !== "races");
  if (!DRAFT) drawRaces();
}));

/* ---------------- live connection ---------------- */
function setLive(on) { RACES.live = on; $$(".live-dot").forEach((x) => x.classList.toggle("on", on)); }
import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm").then(({ createClient }) => {
  createClient(CONFIG.api.replace("/functions/v1/api", ""), CONFIG.key, { auth: { persistSession: false } })
    .channel("races-1").on("broadcast", { event: "update" }, syncRaces)
    .subscribe((s) => { setLive(s === "SUBSCRIBED"); if (s === "SUBSCRIBED") syncRaces(); });
}).catch(() => {});
// Backup if the live connection drops: check every 4s, otherwise a slow safety check
let raceTick = 0;
setInterval(() => { raceTick++; if (!document.hidden && (!RACES.live || raceTick % 8 === 0)) syncRaces(); }, 4000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) syncRaces(); });
drawRaces(); syncRaces();
// redraw on open so your own races are highlighted once you're logged in
document.querySelector('[data-view="races"]').addEventListener("click", () => drawRaces());
