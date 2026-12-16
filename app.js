/* ============================================================
   Roblox Car Meets Kenya — Midnight Corsa 2.0
   Everything is stored in Supabase (project: roblox-car-meets).
   ============================================================ */

const CONFIG = {
  // Wednesday 16 Dec 2026, 8:00 PM Kenya time (EAT, UTC+3)
  eventStart: "2026-12-16T20:00:00+03:00",
  api: "https://ffjuqnrxjkmbnffiacdd.supabase.co/functions/v1/api",
  key: "sb_publishable_b5EVOc7CuaQ8grjLA7Fj0w_1GSU7Xrs",
};

/* ---------------- helpers ---------------- */
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const icon = (id) => `<svg class="icon"><use href="#i-${id}"/></svg>`;
const fmtET = (v) => (v == null ? '<span class="muted">—</span>' : Number(v).toFixed(3) + "s");
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 2600);
}

let TOKEN = localStorage.getItem("rcm_token");
async function api(action, data = {}) {
  let res;
  try {
    res = await fetch(CONFIG.api, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: CONFIG.key },
      body: JSON.stringify({ action, token: TOKEN, ...data }),
    });
  } catch { throw new Error("No connection. Check your internet and try again."); }
  const j = await res.json().catch(() => ({}));
  if (res.status === 401 && TOKEN) { signOut(); }
  if (!res.ok) throw new Error(j.error || "Something went wrong. Try again.");
  return j;
}

function avatarImg(person, kind = "head") {
  const src = kind === "body" ? person?.avatar_body || person?.avatar_head : person?.avatar_head;
  return src ? `<img src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : icon("user");
}
function busy(btn, on, text) {
  if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.textContent = text; }
  else { btn.disabled = false; btn.innerHTML = btn.dataset.label; }
}

/* ---------------- screens ---------------- */
function show(id) {
  ["loading", "auth", "app", "admin"].forEach((s) => $("#" + s).classList.toggle("hidden", s !== id));
  window.scrollTo(0, 0);
}

/* ---------------- auth ---------------- */
function showAuth(which) {
  $("#signupForm").classList.toggle("hidden", which !== "signup");
  $("#loginForm").classList.toggle("hidden", which !== "login");
  $("#signupError").textContent = $("#loginError").textContent = "";
}
$$("[data-go]").forEach((b) => b.addEventListener("click", () => showAuth(b.dataset.go)));

$("#signupForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector("button[type=submit]");
  const f = Object.fromEntries(new FormData(e.target));
  $("#signupError").textContent = "";
  busy(btn, true, "Finding your Roblox avatar…");
  try {
    const r = await api("signup", f);
    TOKEN = r.token; localStorage.setItem("rcm_token", TOKEN);
    e.target.reset();
    await start(true);
  } catch (err) { $("#signupError").textContent = err.message; }
  busy(btn, false);
});

$("#loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector("button[type=submit]");
  const f = Object.fromEntries(new FormData(e.target));
  $("#loginError").textContent = "";
  busy(btn, true, "Logging in…");
  try {
    const r = await api("login", f);
    TOKEN = r.token; localStorage.setItem("rcm_token", TOKEN);
    e.target.reset();
    await start();
  } catch (err) { $("#loginError").textContent = err.message; }
  busy(btn, false);
});

function signOut() {
  if (TOKEN) api("logout").catch(() => {});
  TOKEN = null; localStorage.removeItem("rcm_token");
  clearInterval(adminTimer);
  show("auth"); showAuth("login");
}
$$(".logout").forEach((b) => b.addEventListener("click", signOut));

/* ---------------- start ---------------- */
let ME = null;
async function start(isNew) {
  if (!TOKEN) { show("auth"); showAuth("signup"); return; }
  show("loading");
  let r;
  try { r = await api("me"); }
  catch (err) { if (TOKEN) { show("auth"); showAuth("login"); $("#loginError").textContent = err.message; } return; }
  if (r.admin) return startAdmin();

  ME = r;
  const a = r.account;
  $("#meName").textContent = a.name;
  $("#meRoblox").textContent = "@" + a.roblox;
  $("#meAvatar").innerHTML = avatarImg(a);
  $("#profileAvatar").innerHTML = avatarImg(a, "body");
  $("#profileName").textContent = a.name;
  $("#profileRoblox").textContent = "@" + a.roblox + (a.roblox_display && a.roblox_display !== a.roblox ? " · " + a.roblox_display : "");
  show("app");
  showView("home");
  if (isNew) welcomeModal(a);
}

function welcomeModal(a) {
  openModal(`
    <div style="text-align:center">
      <div class="welcome-avatar">${avatarImg(a, "body")}</div>
      <h3>You're in, ${esc(a.name.split(" ")[0])}</h3>
      <p class="sub">Your Roblox avatar is now your profile picture. Pick how you're joining Midnight Corsa 2.0.</p>
      <button class="btn primary" style="width:100%" id="welcomeOk">Continue</button>
    </div>`);
  $("#welcomeOk").addEventListener("click", closeModal);
}

/* ---------------- navigation ---------------- */
$$(".nav-btn[data-view]").forEach((b) => b.addEventListener("click", () => showView(b.dataset.view)));
function showView(v) {
  $$(".nav-btn[data-view]").forEach((b) => b.classList.toggle("active", b.dataset.view === v));
  $("#view-home").classList.toggle("hidden", v !== "home");
  $("#view-leaderboard").classList.toggle("hidden", v !== "leaderboard");
  $("#view-races").classList.toggle("hidden", v !== "races");
  if (v === "leaderboard") renderLeaderboard();
  if (v === "home") renderHome();
  window.scrollTo(0, 0);
}

/* ---------------- countdown ---------------- */
const eventTime = new Date(CONFIG.eventStart).getTime();
$("#eventWhen").textContent = new Date(eventTime).toLocaleString("en-GB", {
  weekday: "long", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Africa/Nairobi",
}) + " EAT";
function tick() {
  const diff = eventTime - Date.now();
  const cd = $("#countdown");
  if (diff <= 0) { cd.classList.add("live"); cd.innerHTML = "<div>Live now</div>"; return; }
  const s = Math.floor(diff / 1000);
  $("#cdD").textContent = Math.floor(s / 86400);
  $("#cdH").textContent = String(Math.floor((s % 86400) / 3600)).padStart(2, "0");
  $("#cdM").textContent = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  $("#cdS").textContent = String(s % 60).padStart(2, "0");
}
tick(); setInterval(tick, 1000);

/* ---------------- event page ---------------- */
const ROLE = {
  driver: { label: "Driver", icon: "flag", note: "Your car is entered." },
  marshal: { label: "Marshal", icon: "shield", note: "Thanks for helping run the event." },
  spectator: { label: "Spectator", icon: "eye", note: "You're on the spectator list." },
};

function renderHome() {
  if (!ME) return;
  const c = ME.stats || {};
  $("#countDrivers").textContent = c.driver || 0;
  $("#countMarshals").textContent = c.marshal || 0;
  $("#countSpectators").textContent = c.spectator || 0;

  const mine = ME.registration;
  const st = $("#myStatus");
  if (!mine) { st.classList.add("hidden"); return; }
  st.classList.remove("hidden");
  const R = ROLE[mine.role];
  st.innerHTML = `
    ${mine.role === "driver" && mine.car_photo ? `<img class="thumb" src="${esc(mine.car_photo)}" alt="">` : `<div class="thumb">${icon(R.icon)}</div>`}
    <div>
      <span class="tag">${R.label}${mine.number ? " #" + String(mine.number).padStart(2, "0") : ""}</span>
      <strong>${mine.role === "driver" ? esc(mine.car) : "@" + esc(ME.account.roblox)}</strong>
      <small class="muted">${mine.role === "driver" ? (mine.team_name ? "Team " + esc(mine.team_name) : "Driving solo") : R.note}</small>
    </div>
    <button class="btn ghost sm" id="cancelReg">Cancel</button>`;
  $("#cancelReg").addEventListener("click", async () => {
    if (!confirm("Cancel your registration?")) return;
    try { const r = await api("cancel"); ME.registration = null; ME.stats = r.stats; ME.teams = r.teams; renderHome(); toast("Registration cancelled"); }
    catch (err) { toast(err.message); }
  });
}

/* ---------------- registration ---------------- */
$$(".role-btn").forEach((b) => b.addEventListener("click", () => openRole(b.dataset.role)));

function openRole(role) {
  const existing = ME.registration;
  if (existing && existing.role !== role &&
      !confirm(`You're registered as a ${ROLE[existing.role].label.toLowerCase()}. Switch to ${ROLE[role].label.toLowerCase()}?`)) return;
  if (role === "driver") {
    // get the latest teams so people see ones created a moment ago
    api("teams").then((r) => { ME.teams = r.teams; }).catch(() => {})
      .finally(() => driverForm(existing?.role === "driver" ? existing : null));
    return;
  }
  simpleForm(role);
}

const robloxRow = () => `<label>Roblox username
  <div class="readonly"><div class="avatar">${avatarImg(ME.account)}</div><strong>@${esc(ME.account.roblox)}</strong></div></label>`;

async function submitReg(btn, errEl, payload, done) {
  errEl.textContent = "";
  busy(btn, true, "Saving…");
  try {
    const r = await api("register", payload);
    ME.registration = r.registration; ME.stats = r.stats; ME.teams = r.teams;
    closeModal(); renderHome(); toast(done);
  } catch (err) { errEl.textContent = err.message; }
  busy(btn, false);
}

function simpleForm(role) {
  const copy = {
    marshal: ["Register as marshal", "Marshals line up cars, start races and keep the meet running."],
    spectator: ["Join as spectator", "Get a spot to watch Midnight Corsa 2.0."],
  }[role];
  openModal(`
    <h3>${copy[0]}</h3><p class="sub">${copy[1]}</p>
    <form id="roleForm" class="form">${robloxRow()}
      <p class="error" id="roleError"></p>
      <button class="btn primary" type="submit">Register</button></form>`);
  $("#roleForm").addEventListener("submit", (e) => {
    e.preventDefault();
    submitReg(e.target.querySelector("button"), $("#roleError"), { role }, `Registered as ${ROLE[role].label.toLowerCase()}`);
  });
}

function driverForm(existing) {
  let photo = null;
  const teams = ME.teams || [];
  let teamMode = existing?.team_id && teams.some((t) => t.id === existing.team_id) ? "join" : "solo";
  const dropInner = () => photo || existing?.car_photo
    ? `<img src="${esc(photo || existing.car_photo)}" alt=""><span class="hint">Tap to change</span>`
    : `${icon("upload")}<span>Upload a picture or screenshot of your car</span>`;
  openModal(`
    <h3>Register as driver</h3>
    <p class="sub">Tell us which car you're bringing.</p>
    <form id="roleForm" class="form">${robloxRow()}
      <label>Car (in Roblox)
        <input name="car" required maxlength="40" placeholder="e.g. McLaren P1" value="${esc(existing?.car || "")}">
      </label>
      <div class="field">
        <span class="field-label">Car photo</span>
        <label class="drop" id="drop" for="carFile">${dropInner()}</label>
        <input type="file" id="carFile" accept="image/*" class="visually-hidden">
      </div>
      <div class="team-block">
        <span class="team-title">Team</span>
        <div class="seg" id="teamSeg">
          <button type="button" data-mode="solo">${icon("user")}Drive solo</button>
          <button type="button" data-mode="join" ${teams.length ? "" : "disabled"}>${icon("users")}Join a team</button>
          <button type="button" data-mode="create">${icon("plus")}Create a team</button>
        </div>
        <div id="teamJoin" class="team-pane hidden">
          ${teams.length ? `<div class="team-list">${teams.map((t) => `
            <label class="team-opt"><input type="radio" name="teamId" value="${t.id}" ${existing?.team_id === t.id ? "checked" : ""}>
              <span class="team-name">${esc(t.name)}</span><span class="muted">${t.members} driver${t.members === 1 ? "" : "s"}</span></label>`).join("")}</div>`
            : `<p class="muted">No teams yet. Create one.</p>`}
        </div>
        <div id="teamCreate" class="team-pane hidden">
          <input id="teamName" maxlength="30" placeholder="Team name">
        </div>
      </div>
      <p class="error" id="roleError"></p>
      <button class="btn primary" type="submit">${existing ? "Update registration" : "Register car"}</button>
    </form>`);
  const setMode = (m) => {
    teamMode = m;
    $$("#teamSeg button").forEach((b) => b.classList.toggle("active", b.dataset.mode === m));
    $("#teamJoin").classList.toggle("hidden", m !== "join");
    $("#teamCreate").classList.toggle("hidden", m !== "create");
    if (m === "create") $("#teamName").focus();
  };
  $$("#teamSeg button").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
  setMode(teamMode);

  $("#carFile").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = ""; // lets the same photo be picked again
    if (!file) return;
    const err = $("#roleError");
    err.textContent = "";
    $("#drop").innerHTML = `<div class="spinner small"></div><span>Loading photo…</span>`;
    try {
      photo = await shrinkImage(file, 1280, 0.82);
    } catch {
      // phone couldn't convert it (e.g. some HEIC photos): send the original if it's a normal image
      if (/^image\/(jpeg|png|webp)$/.test(file.type) && file.size < 2.5 * 1024 * 1024) {
        photo = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(null); r.readAsDataURL(file); });
      }
      if (!photo) { $("#drop").innerHTML = dropInner(); err.textContent = "That photo format didn't work. Take a screenshot of it and upload the screenshot."; return; }
    }
    $("#drop").innerHTML = dropInner();
  });
  $("#roleForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!photo && !existing?.car_photo) return ($("#roleError").textContent = "Add a picture or screenshot of your car.");
    const fd = new FormData(e.target);
    const car = fd.get("car").trim();
    let team = { mode: "solo" };
    if (teamMode === "join") {
      const id = fd.get("teamId");
      if (!id) return ($("#roleError").textContent = "Pick a team to join, or choose Drive solo.");
      team = { mode: "join", id };
    } else if (teamMode === "create") {
      const name = $("#teamName").value.trim();
      if (name.length < 2) return ($("#roleError").textContent = "Enter a name for your team.");
      team = { mode: "create", name };
    }
    submitReg(e.target.querySelector("button[type=submit]"), $("#roleError"),
      { role: "driver", car, team, photo: photo || undefined }, existing ? "Registration updated" : "Car registered");
  });
}

function shrinkImage(file, max, q) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth, h = img.naturalHeight;
        if (!w || !h) throw new Error("empty");
        const s = Math.min(1, max / Math.max(w, h));
        const c = document.createElement("canvas");
        c.width = Math.round(w * s); c.height = Math.round(h * s);
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const out = c.toDataURL("image/jpeg", q);
        if (!out.startsWith("data:image/jpeg")) throw new Error("encode");
        res(out);
      } catch (e) { rej(e); }
      finally { URL.revokeObjectURL(url); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("decode")); };
    img.src = url;
  });
}

/* ---------------- leaderboard ---------------- */
function sortDrivers(list) {
  return list.sort((a, b) => {
    const ea = a.et ?? Infinity, eb = b.et ?? Infinity;
    if (ea !== eb) return ea - eb;
    if ((b.wins || 0) !== (a.wins || 0)) return (b.wins || 0) - (a.wins || 0);
    return Date.parse(a.registered_at) - Date.parse(b.registered_at);
  });
}

async function renderLeaderboard() {
  let list;
  try { list = sortDrivers((await api("leaderboard")).drivers); }
  catch (err) { toast(err.message); return; }
  $("#lbEmpty").classList.toggle("hidden", list.length > 0);

  const top = list.filter((d) => d.et != null).slice(0, 3);
  $("#podium").innerHTML = top.map((d, i) => `
    <div class="pod p${i + 1}">
      ${d.car_photo ? `<img class="car" src="${esc(d.car_photo)}" alt="">` : `<div class="car"></div>`}
      <div class="info">
        <span class="place">P${i + 1}</span>
        <div class="avatar">${avatarImg(d)}</div>
        <div><strong>@${esc(d.roblox)}</strong><small>${esc(d.car)}${d.team ? " · " + esc(d.team) : ""}</small></div>
        <span class="et">${fmtET(d.et)}</span>
      </div>
    </div>`).join("");

  $("#lbBody").innerHTML = list.map((d, i) => `
    <tr class="${d.username === ME?.account.username ? "mine" : ""}">
      <td class="rank">${i + 1}</td>
      <td><div class="who"><div class="avatar">${avatarImg(d)}</div>
        <div><strong>@${esc(d.roblox)}</strong><span class="num">#${String(d.number).padStart(2, "0")}</span><small>${esc(d.name)}</small></div></div></td>
      <td>${d.team ? `<span class="team-pill">${esc(d.team)}</span>` : '<span class="muted">Solo</span>'}</td>
      <td><div class="carcell">${d.car_photo ? `<img src="${esc(d.car_photo)}" alt="">` : ""}<span>${esc(d.car)}</span></div></td>
      <td class="et">${fmtET(d.et)}</td>
      <td>${d.wins || 0}</td>
    </tr>`).join("");
}

/* ---------------- admin ---------------- */
let ADMIN = { people: [], filter: "all", q: "" }, adminTimer = null;

async function startAdmin() {
  show("admin");
  await loadAdmin();
  clearInterval(adminTimer);
  adminTimer = setInterval(() => { if (!document.querySelector(".admin-table input:focus")) loadAdmin(); }, 30000);
}

async function loadAdmin() {
  try {
    const r = await api("admin_overview");
    ADMIN.people = r.people;
    const none = r.people.filter((p) => !p.registration).length;
    $("#aAccounts").textContent = r.people.length;
    $("#aDrivers").textContent = r.stats.driver;
    $("#aMarshals").textContent = r.stats.marshal;
    $("#aSpectators").textContent = r.stats.spectator;
    $("#aNone").textContent = none;
    $("#aTeams").textContent = r.teams.length;
    ADMIN.teams = r.teams;
    $("#adminTeams").innerHTML = r.teams.length ? r.teams.map((t) =>
      `<span class="team-pill big">${esc(t.name)} <b>${t.members}</b><button class="team-del" data-team="${t.id}" title="Delete team">${icon("x")}</button></span>`).join("")
      : '<span class="muted">No teams yet.</span>';
    renderAdmin();
  } catch (err) { toast(err.message); }
}

function renderAdmin() {
  const q = ADMIN.q.toLowerCase();
  const rows = ADMIN.people.filter((p) => {
    const role = p.registration?.role || "none";
    if (ADMIN.filter !== "all" && role !== ADMIN.filter) return false;
    if (!q) return true;
    return [p.name, p.username, p.phone, p.roblox, p.registration?.car, p.registration?.team_name].some((v) => String(v || "").toLowerCase().includes(q));
  });
  $("#adminEmpty").classList.toggle("hidden", rows.length > 0);
  $("#adminBody").innerHTML = rows.map((p) => {
    const r = p.registration;
    const isDriver = r?.role === "driver";
    return `<tr data-id="${p.id}">
      <td><div class="who"><div class="avatar">${avatarImg(p)}</div>
        <div><strong>${esc(p.name)}</strong><small>@${esc(p.roblox)} · ${esc(p.username)}</small></div></div></td>
      <td><a class="phone" href="tel:${esc(p.phone)}">${esc(p.phone)}</a></td>
      <td>${r ? `<span class="role-pill">${icon(ROLE[r.role].icon)}${ROLE[r.role].label}${r.number ? " #" + String(r.number).padStart(2, "0") : ""}</span>` : '<span class="muted">—</span>'}</td>
      <td>${isDriver ? (r.team_name ? `<span class="team-pill">${esc(r.team_name)}</span>` : '<span class="muted">Solo</span>') : '<span class="muted">—</span>'}</td>
      <td>${isDriver ? `<div class="carcell">${r.car_photo ? `<a href="${esc(r.car_photo)}" target="_blank" rel="noopener"><img src="${esc(r.car_photo)}" alt=""></a>` : ""}<span>${esc(r.car)}</span></div>` : '<span class="muted">—</span>'}</td>
      <td>${isDriver ? `<input class="et-input" type="number" step="0.001" min="0" placeholder="0.000" value="${r.et ?? ""}">` : '<span class="muted">—</span>'}</td>
      <td>${isDriver ? `<div class="stepper"><button class="win-minus" title="Remove a win">${icon("minus")}</button><b>${r.wins || 0}</b><button class="win-plus" title="Add a win">${icon("plus")}</button></div>` : '<span class="muted">—</span>'}</td>
      <td class="muted nowrap">${new Date(p.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
      <td class="nowrap actions">
        ${r ? `<button class="btn ghost sm remove-reg">Remove registration</button>` : ""}
        <button class="icon-btn del-acc" title="Delete account">${icon("trash")}</button>
      </td>
    </tr>`;
  }).join("");
}

$$(".chip").forEach((c) => c.addEventListener("click", () => {
  $$(".chip").forEach((x) => x.classList.toggle("active", x === c));
  ADMIN.filter = c.dataset.filter; renderAdmin();
}));
$("#adminSearch").addEventListener("input", (e) => { ADMIN.q = e.target.value; renderAdmin(); });
$("#adminRefresh").addEventListener("click", () => loadAdmin().then(() => toast("Updated")));

$("#adminBody").addEventListener("change", async (e) => {
  if (!e.target.classList.contains("et-input")) return;
  const id = e.target.closest("tr").dataset.id;
  try { await api("admin_update", { account_id: id, et: e.target.value }); toast("Time saved"); loadAdmin(); }
  catch (err) { toast(err.message); }
});
$("#adminBody").addEventListener("click", async (e) => {
  const tr = e.target.closest("tr"); if (!tr) return;
  const p = ADMIN.people.find((x) => x.id === tr.dataset.id); if (!p) return;
  try {
    if (e.target.closest(".win-plus") || e.target.closest(".win-minus")) {
      const wins = (p.registration.wins || 0) + (e.target.closest(".win-plus") ? 1 : -1);
      await api("admin_update", { account_id: p.id, wins });
      p.registration.wins = Math.max(0, wins); renderAdmin();
    } else if (e.target.closest(".remove-reg")) {
      if (!confirm(`Remove ${p.name}'s registration? Their account stays.`)) return;
      await api("admin_remove_registration", { account_id: p.id }); toast("Registration removed"); loadAdmin();
    } else if (e.target.closest(".del-acc")) {
      if (!confirm(`Delete ${p.name}'s account and registration? This can't be undone.`)) return;
      await api("admin_delete_account", { account_id: p.id }); toast("Account deleted"); loadAdmin();
    }
  } catch (err) { toast(err.message); }
});

$("#adminTeams").addEventListener("click", async (e) => {
  const b = e.target.closest(".team-del"); if (!b) return;
  const t = ADMIN.teams.find((x) => x.id === b.dataset.team);
  if (!confirm(`Delete team "${t?.name}"? Its drivers become solo.`)) return;
  try { await api("admin_delete_team", { team_id: b.dataset.team }); toast("Team deleted"); loadAdmin(); }
  catch (err) { toast(err.message); }
});

$("#adminExport").addEventListener("click", () => {
  const head = ["Name", "Username", "Phone", "Roblox", "Role", "Number", "Team", "Car", "Car photo", "Best time", "Wins", "Signed up"];
  const lines = ADMIN.people.map((p) => {
    const r = p.registration || {};
    return [p.name, p.username, p.phone, p.roblox, r.role || "", r.number || "", r.role === "driver" ? r.team_name || "Solo" : "", r.car || "", r.car_photo || "", r.et ?? "", r.wins ?? "", p.created_at]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",");
  });
  const blob = new Blob([[head.join(","), ...lines].join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = "midnight-corsa-registrations.csv"; a.click();
});

/* ---------------- modal ---------------- */
function openModal(html) { $("#modalBody").innerHTML = html; $("#modal").classList.remove("hidden"); }
function closeModal() { $("#modal").classList.add("hidden"); }
$("#modalClose").addEventListener("click", closeModal);
$("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") closeModal(); });

start();
