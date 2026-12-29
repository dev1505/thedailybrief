/* The publishing page. Talks only to the local server it came from (127.0.0.1). Edits save by themselves; nothing is
   uploaded before "Approve and upload" is confirmed. */
"use strict";
const $ = (id) => document.getElementById(id);
let S = null, edits = {}, timer = null, saving = Promise.resolve(), wasRunning = false;
const CATS = [["24", "Entertainment"], ["25", "News & Politics"], ["22", "People & Blogs"], ["27", "Education"], ["28", "Science & Technology"], ["17", "Sports"], ["1", "Film & Animation"], ["19", "Travel & Events"], ["10", "Music"], ["20", "Gaming"]];

function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (["value", "checked", "disabled", "textContent", "className", "hidden", "htmlFor"].includes(k)) e[k] = v;
    else if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return e;
}
const at = (p) => (p in edits ? edits[p] : p.split(".").reduce((a, k) => a?.[k], S.publish));
const mb = (n) => (n == null ? "missing" : n > 1e8 ? `${Math.round(n / 1048576)} MB` : `${(n / 1048576).toFixed(1)} MB`);
const nameOf = (k) => (/long/.test(k) ? "Full video" : `Short ${/short-(\d+)/.exec(k)?.[1] || ""}`.trim()) + (/^(en-|long|short)/.test(k) ? "" : ` (${k.split("-")[0]})`);
const destName = (d) => (d === "drive" ? "Google Drive" : `${{ youtube: "YouTube", instagram: "Instagram", comment: "Comment" }[d.split(":")[0]]}: ${nameOf(d.split(":")[1])}`);
const media = (rel) => "/media/" + [S.name, ...rel.split("/")].map(encodeURIComponent).join("/");
const isDone = (d) => S.receipt[d]?.status === "done";
const outs = () => Object.entries(S.publish.outputs).sort(([a], [b]) => /short/.test(a) - /short/.test(b) || a.localeCompare(b));

function fail(msg) { $("error").textContent = msg || ""; $("error").hidden = !msg; }
async function api(url, body) {
  const r = await fetch(url, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ folder: S?.name, ...body }) } : undefined);
  const j = await r.json();
  if (!r.ok) { if (j.state) { S = j.state; draw(); } throw new Error(j.error); }
  return j;
}
const attempt = (f) => async (...a) => { try { fail(); return await f(...a); } catch (e) { fail(e.message === "Failed to fetch" ? "The page lost its server: run bin/publish again in the terminal, then reload." : e.message); } };

/* ---- saving ---- */
function set(p, v, now) {
  edits[p] = v;
  $("saved").textContent = "Saving…";
  clearTimeout(timer);
  timer = setTimeout(flush, now ? 0 : 700);
  drawGo();
}
function flush() {
  clearTimeout(timer);
  saving = saving.then(async () => {
    if (!Object.keys(edits).length) return;
    const sent = edits;
    edits = {};
    try {
      S = await api("/api/save", { edits: sent });
      fail();
      $("saved").textContent = Object.keys(edits).length ? "Saving…" : "Saved";
    } catch (e) {
      edits = { ...sent, ...edits };
      $("saved").textContent = "Not saved";
      fail(e.message);
    }
    drawLive();
  });
  return saving;
}

/* ---- fields ---- */
/** what to paste by hand: the full video's link filled in, or its line left out */
const forCopy = (v) => String(v).split("\n").map((l) => { let miss = false; const t = l.replace(/\{\{\s*([\w-]+)\.youtube\.url\s*\}\}/g, (_, k) => { const u = S.receipt[`youtube:${k}`]?.url; if (!u) miss = true; return u || ""; }); return miss ? null : t; }).filter((l) => l !== null).join("\n");
function copyBtn(get) {
  const b = el("button", { type: "button", className: "small", textContent: "Copy", onclick: async () => { await navigator.clipboard.writeText(forCopy(get())); b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1500); } });
  return b;
}
function field(label, p, { big, area, count, list, lock } = {}) {
  const id = "f-" + p.replace(/\W/g, "-");
  const v = at(p);
  const input = el(area || big ? "textarea" : "input", { id, type: area || big ? null : "text", className: big ? "big" : "", value: list ? (v || []).join(", ") : v ?? "", disabled: !!lock });
  const n = el("span", { className: "n" });
  const upd = () => { if (count) { const [t, over] = count(input.value); n.textContent = t; n.classList.toggle("bad", over); } };
  input.addEventListener("input", () => { set(p, input.value); upd(); });
  upd();
  const back = S.publish.edited.includes(p) && !lock && el("button", { type: "button", className: "small", textContent: "Undo my edits", onclick: attempt(async () => { await flush(); S = await api("/api/reset", { path: p }); draw(); }) });
  return el("div", { className: "field" }, el("div", { className: "top" }, el("label", { htmlFor: id, textContent: label }), copyBtn(() => input.value), back, n), input);
}
const check = (label, p, lock) => el("label", {}, el("input", { type: "checkbox", checked: !!at(p), disabled: !!lock, onchange: (e) => set(p, e.target.checked, true) }), label);
const len = (s) => [...s].length;
const bytes = (s) => new TextEncoder().encode(s.replace(/\{\{[^}]+\}\}/g, "x".repeat(43))).length;

/* ---- platforms ---- */
function drawWhere() {
  const c = S.connections;
  const cell = (d, p) => {
    const plat = d.split(":")[0], r = S.receipt[d];
    if (isDone(d)) return el("span", { className: "ok" }, "✓ ", r.url ? el("a", { href: r.url, target: "_blank", rel: "noopener", textContent: r.extra?.byHand ? "Uploaded by hand" : "Uploaded" }) : "Uploaded");
    const box = el("label", {}, el("input", { type: "checkbox", checked: !!at(p), onchange: (e) => { set(p, e.target.checked, true); } }), "Upload");
    const say = r && r.status !== "running" ? el("div", { className: r.status === "failed" ? "bad" : "warn", textContent: `Last time: ${r.error || r.status}` }) : r ? el("div", { className: "warn", textContent: "Started before, will continue where it stopped" }) : null;
    return el("div", {}, box, !c[plat].ok && el("span", { className: "quiet", textContent: " (not signed in)" }), say);
  };
  const rows = outs().map(([k, o]) => el("tr", {}, el("th", { scope: "row", textContent: nameOf(k) }), el("td", {}, cell(`youtube:${k}`, `outputs.${k}.youtube.enabled`)), el("td", {}, o.format === "short" ? cell(`instagram:${k}`, `outputs.${k}.instagram.enabled`) : el("span", { className: "quiet", textContent: "Shorts only" }))));
  const off = Object.entries(c).filter(([, v]) => !v.ok);
  $("where").replaceChildren(
    el("div", { className: "line" }, el("h2", { textContent: "Where it goes" }), el("button", { type: "button", textContent: "Use these choices for every new video", onclick: attempt(async (e) => { const b = e.target; await flush(); await api("/api/defaults", {}); b.textContent = "Saved as default"; }) })),
    el("div", { className: "scroll" }, el("table", {}, el("tr", {}, el("th", {}), el("th", { scope: "col", textContent: "YouTube" }), el("th", { scope: "col", textContent: "Instagram Reel" })), rows, el("tr", {}, el("th", { scope: "row", textContent: "Google Drive" }), el("td", { colspan: 2 }, cell("drive", "drive.enabled"), el("details", {}, el("summary", { textContent: `${S.driveFiles.length} files into “${S.publish.drive.remote}”` }), el("ul", { className: "plain" }, S.driveFiles.map((f) => el("li", { textContent: `${f.name} (${mb(f.bytes)})` })))))))),
    ...off.map(([k, v]) => el("p", { className: "warn" }, `${{ youtube: "YouTube", drive: "Google Drive", instagram: "Instagram" }[k]} is not signed in. Run `, el("code", { textContent: `bin/publish login ${k}` }), " once, then reload.", el("span", { className: "quiet", textContent: ` ${v.problem}` }))),
  );
}
function drawAfter() {
  const li = [];
  for (const [k, o] of outs()) {
    const y = S.receipt[`youtube:${k}`], c = S.receipt[`comment:${k}`];
    if (y?.status === "done" && y.platformId) {
      const studio = `https://studio.youtube.com/video/${y.platformId}/edit`;
      const link = (href, t) => el("a", { href, target: "_blank", rel: "noopener", textContent: t });
      if (c?.status === "done") li.push(el("li", {}, `${nameOf(k)}: `, link(c.url, "open the comment"), ", then ⋮ → Pin"));
      else if (o.youtube.pinnedComment) li.push(el("li", {}, `${nameOf(k)}: comment not posted yet${c?.error ? ` (${c.error})` : ""}. `, el("button", { type: "button", className: "small", textContent: "Post comments", onclick: attempt(async () => { await api("/api/comments", {}); poll(); }) })));
      if (y.extra?.note) li.push(el("li", {}, `${nameOf(k)}: ${y.extra.note}`));
      li.push(el("li", {}, `${nameOf(k)}: `, link(studio, "open in Studio"), o.format === "short" ? " and set Related video to the full video" : " and add the end screen" + (o.youtube.thumbnailOptions.length > 1 ? " and the A/B test with the other thumbnail and titles" : "")));
    }
  }
  $("after").hidden = !li.length;
  $("after").replaceChildren(el("h2", { textContent: "Left for you: no API can do these" }), el("ul", { className: "plain" }, li));
}
function drawWarn() {
  const it = S.publish.review.items;
  $("warn").hidden = !it.length;
  $("warn").replaceChildren(el("h2", { textContent: S.fails ? "Must be fixed first" : "Worth a look before you approve" }), el("ul", { className: "plain" }, [...it].sort((a, b) => (b.level === "FAIL") - (a.level === "FAIL")).map((i) => el("li", { className: i.level === "FAIL" ? "bad" : "" }, el("strong", { textContent: `${S.publish.outputs[i.source.split(":").pop()] ? nameOf(i.source.split(":").pop()) : i.source}: ` }), i.text))));
}

/* ---- one card per video ---- */
function hintsOf(k) {
  const g = S.hints[k];
  return el("details", { open: true }, el("summary", { textContent: "Ideas for more reach" }), el("ul", { className: "plain" }, g.hints.map((h) => el("li", {}, h.level === "good" ? el("span", { className: "ok", textContent: "✓ " }) : "", h.text, el("span", { className: "quiet", textContent: ` (${h.basis})` })))));
}
function titlesOf(k, lock) {
  return el("ul", { className: "titles", "aria-label": "Title options" }, S.hints[k].titles.map((t) => {
    const notes = t.hints.filter((h) => h.level !== "good").map((h) => h.text).join("; ");
    return el("li", {}, el("button", { type: "button", disabled: lock, className: t.title === at(`outputs.${k}.youtube.title`) ? "chosen" : "", textContent: t.title, onclick: () => { const i = $(`f-outputs-${k.replace(/\W/g, "-")}-youtube-title`); i.value = t.title; i.dispatchEvent(new Event("input")); } }), el("span", { className: "quiet", textContent: ` ${t.score}/100${notes ? ` · ${notes}` : ""}` }));
  }));
}
const pad = (n) => String(n).padStart(2, "0");
const local = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
function whenOf(k, lock) {
  const y = `outputs.${k}.youtube.`;
  const mode = at(y + "publishAt") ? "schedule" : at(y + "privacy");
  const time = el("input", { type: "datetime-local", "aria-label": "Date and time", hidden: mode !== "schedule", disabled: lock, value: at(y + "publishAt") ? local(at(y + "publishAt")) : "", onchange: () => { if (time.value) set(y + "publishAt", new Date(time.value).toISOString(), true); } });
  const sel = el("select", { id: `when-${k}`, disabled: lock, onchange: () => {
    time.hidden = sel.value !== "schedule";
    if (sel.value === "schedule") { const d = new Date(Date.now() + 864e5); d.setMinutes(0, 0, 0); time.value = local(d); set(y + "privacy", "private"); set(y + "publishAt", d.toISOString(), true); }
    else { set(y + "publishAt", null); set(y + "privacy", sel.value, true); }
  } }, [["public", "Public right away"], ["schedule", "Public at a set time"], ["unlisted", "Unlisted (link only)"], ["private", "Private"]].map(([v, t]) => el("option", { value: v, textContent: t })));
  sel.value = mode;
  return el("div", { className: "field line" }, el("label", { htmlFor: `when-${k}` }, el("strong", { textContent: "Visible" })), sel, time);
}
function byHand(d) {
  const i = el("input", { type: "url", placeholder: "https://…", "aria-label": `Link of ${destName(d)}` });
  return el("details", {}, el("summary", { textContent: "Already uploaded by hand?" }), el("p", { className: "quiet", textContent: "Paste its link: it will never be uploaded again, and the Shorts can link to it." }), i, " ", el("button", { type: "button", textContent: "Mark as uploaded", onclick: attempt(async () => { await flush(); S = await api("/api/byhand", { dest: d, url: i.value }); draw(); }) }));
}
function card(k, o) {
  const y = `outputs.${k}.youtube.`, g = `outputs.${k}.instagram.`, i = S.info[k];
  const lock = isDone(`youtube:${k}`), glock = isDone(`instagram:${k}`);
  const thumbs = el("div", { className: "thumbs" }, o.youtube.thumbnailOptions.map((t) => el("label", {}, el("input", { type: "radio", name: `t-${k}`, checked: at(y + "thumbnail") === t, disabled: lock && glock, onchange: () => { set(y + "thumbnail", t); if (o.format === "short" && /\.jpe?g$/i.test(t)) set(g + "coverFile", t); flush(); } }), el("img", { src: media(t), alt: t }), t.split("/").pop())));
  const right = el("div", {},
    el("h3", { textContent: o.format === "short" ? "YouTube Short" : "YouTube" }),
    field("Title", y + "title", { lock, count: (v) => [`${len(v)}/100`, len(v) > 100 || !v.trim()] }),
    el("div", { id: `titles-${k}` }, titlesOf(k, lock)),
    field("Description", y + "description", { big: true, lock, count: (v) => [`${bytes(v)}/5000 bytes`, bytes(v) > 5000] }),
    field("Tags", y + "tags", { area: true, list: true, lock }),
    field("Comment to post and pin", y + "pinnedComment", { area: true, lock: isDone(`comment:${k}`) }),
    whenOf(k, lock),
    el("details", {}, el("summary", { textContent: "More YouTube settings" }),
      el("div", { className: "field line" }, el("label", { htmlFor: `cat-${k}`, textContent: "Category" }), (() => { const s = el("select", { id: `cat-${k}`, disabled: lock, onchange: (e) => set(y + "categoryId", e.target.value, true) }, CATS.map(([v, t]) => el("option", { value: v, textContent: t }))); s.value = at(y + "categoryId"); return s; })()),
      el("div", { className: "field" }, check("Made for kids", y + "selfDeclaredMadeForKids", lock)),
      el("div", { className: "field" }, check("Altered or AI-made content that looks real (an AI voice alone is usually not)", y + "containsSyntheticMedia", lock)),
      field("Playlist id", y + "playlistId", { lock })),
    !lock && byHand(`youtube:${k}`),
    o.format === "short" && [
      el("h3", { textContent: "Instagram Reel" }),
      field("Caption (the first line is the title)", g + "caption", { big: true, lock: glock, count: (v) => { const h = (v.match(/#[\p{L}\p{M}\p{N}_]+/gu) || []).length; return [`${len(v)}/2200 · ${h}/5 hashtags`, len(v) > 2200 || h > 5]; } }),
      el("p", { className: "quiet", textContent: `Goes out right away when you upload: Instagram's API has no schedule.${at(g + "enabled") ? "" : " Switched off now; if description.txt plans it for later, it switches on by itself when that time has come."} The cover is the chosen thumbnail.` }),
      !glock && byHand(`instagram:${k}`)],
  );
  return el("section", {}, el("h2", { textContent: nameOf(k) }), el("div", { className: "two" },
    el("div", {}, el("video", { controls: true, preload: "metadata", src: media(o.file) }), el("p", { className: "quiet", textContent: `${i.width}×${i.height} · ${Math.floor(i.duration / 60)}:${pad(Math.floor(i.duration % 60))} · ${mb(i.bytes)}` }), el("h3", { textContent: "Thumbnail" }), o.youtube.thumbnailOptions.length ? thumbs : el("p", { className: "quiet", textContent: "No picture found in thumbnails/." }), el("div", { id: `hints-${k}` }, hintsOf(k))), right));
}

/* ---- the gate ---- */
function drawGo() { $("go").disabled = wasRunning || !S || S.fails > 0 || !S.sendable.length; }
$("go").addEventListener("click", attempt(async () => {
  await flush();
  if (Object.keys(edits).length || !S.sendable.length || S.fails) return drawLive();
  const only = [...S.sendable], sha = S.sha;
  $("gatelist").replaceChildren(...only.map((d) => {
    const [p, k] = d.split(":"), o = S.publish.outputs[k];
    if (p === "drive") return el("li", {}, el("strong", { textContent: "Google Drive: " }), `${S.driveFiles.length} files, private`);
    const y = o.youtube;
    return el("li", {}, el("strong", { textContent: `${destName(d)}: ` }), p === "youtube" ? `“${y.title}”, ${y.publishAt ? `public on ${new Date(y.publishAt).toLocaleString()}` : y.privacy}` : `“${o.instagram.caption.split("\n")[0]}”, public`);
  }));
  const w = S.publish.review.items.length;
  $("gatenote").textContent = `This approves exactly these files and texts.${w ? ` ${w} note${w > 1 ? "s" : ""} on the page still open.` : ""} Public posts can only be taken back in the apps.`;
  $("gate").returnValue = "no";
  $("gate").showModal();
  $("gate").onclose = attempt(async () => { if ($("gate").returnValue === "yes") { starting(); try { await api("/api/approve", { only, sha }); } catch (e) { wasRunning = false; $("job").hidden = true; lockPage(false); drawGo(); throw e; } poll(); } });
}));
function lockPage(on) { $("videos").inert = $("where").inert = on; $("folder").disabled = on; }
/** at once after the click: the fingerprints of big files take some seconds */
function starting() { wasRunning = true; $("job").hidden = false; $("stop").hidden = false; $("stop").disabled = false; $("jobtitle").textContent = `Uploading ${S.name}`; $("log").textContent = "approved; checking the files"; lockPage(true); drawGo(); $("job").scrollIntoView(); }
$("stop").addEventListener("click", attempt(async () => { await api("/api/stop", {}); $("stop").disabled = true; $("jobtitle").textContent = "Stopping at a safe point"; }));
async function poll() {
  let j;
  try { j = await (await fetch("/api/job")).json(); } catch { fail("The page lost its server. Run bin/publish again: an interrupted upload continues where it stopped."); return; }
  if (!j) return;
  $("job").hidden = j.folder !== S?.name && !j.running;
  if (j.running) { if (!$("stop").disabled) $("jobtitle").textContent = `Uploading ${j.folder}`; }
  else $("jobtitle").textContent = j.ok ? "Finished" : "Not everything went up";
  $("stop").hidden = !j.running;
  const text = j.lines.join("\n") + (j.summary && !j.ok ? `\n\n${j.summary}` : "");
  if ($("log").textContent !== text) { $("log").textContent = text; $("log").scrollTop = $("log").scrollHeight; }
  const ended = wasRunning && !j.running;
  wasRunning = j.running;
  lockPage(j.running);
  if (j.running) setTimeout(poll, 1500);
  else if (ended) await load(S.name);
  drawGo();
}

/* ---- loading ---- */
function drawLive() { // everything but the text fields, so typing is never interrupted
  drawWhere(); drawAfter(); drawWarn(); drawGo();
  for (const [k] of outs()) { $(`hints-${k}`)?.replaceChildren(hintsOf(k)); $(`titles-${k}`)?.replaceChildren(titlesOf(k, isDone(`youtube:${k}`))); }
}
function draw() { $("videos").replaceChildren(...outs().map(([k, o]) => card(k, o))); drawLive(); }
async function load(name) {
  S = await (async () => { const r = await fetch(`/api/state?folder=${encodeURIComponent(name)}`); const j = await r.json(); if (!r.ok) throw new Error(j.error); return j; })();
  edits = {};
  document.title = `Publish ${name}`;
  history.replaceState(null, "", "#" + encodeURIComponent(name));
  $("folder").value = name;
  $("saved").textContent = "";
  draw();
}
$("folder").addEventListener("change", attempt(async (e) => { const n = e.target.value; await flush(); await load(n); poll(); }));
addEventListener("beforeunload", (e) => { if (Object.keys(edits).length) e.preventDefault(); });
attempt(async () => {
  const f = await api("/api/folders");
  if (!f.folders.length) return fail(`No finished video in ${f.root}. A folder needs description.txt and long.mp4 or short-1.mp4.`);
  $("folder").replaceChildren(...f.folders.map((x) => el("option", { value: x.name, textContent: x.name })));
  const want = decodeURIComponent(location.hash.slice(1));
  await load(f.folders.some((x) => x.name === want) ? want : f.folders[0].name);
  await poll();
})();
