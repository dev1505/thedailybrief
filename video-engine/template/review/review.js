/* The review page. No libraries, no network except the local server it came from (127.0.0.1). Opened as a file it is
   read-only (Save and Approve need the server: node bin/video-maker review-publish RUN). */
(function () {
  "use strict";
  var S = window.__STATE__;
  var served = location.protocol === "http:" && /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  var edits = {};
  var ticks = {};
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "on") for (var ev in attrs.on) e.addEventListener(ev, attrs.on[ev]);
      else if (attrs[k] !== undefined && attrs[k] !== null && attrs[k] !== false) e.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function bytes(s) { return new TextEncoder().encode(s || "").length; }
  function get(o, p) { return p.split(".").reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
  function cur(p) { return p in edits ? edits[p] : get(S.publish, p); }
  function set(p, v) { edits[p] = v; refreshButtons(); }
  function media(rel) { return served ? "/media/" + rel.split("/").map(encodeURIComponent).join("/") : rel.replace(/^/, "../"); }
  function mb(n) { return n == null ? "?" : (n / 1048576).toFixed(1) + " MB"; }

  function counter(input, fn) {
    var c = el("div", { class: "count" });
    var upd = function () { var r = fn(input.value); c.textContent = r[0]; c.className = "count" + (r[1] ? " over" : ""); };
    input.addEventListener("input", upd); upd();
    return c;
  }
  function field(label, p, kind, opts) {
    opts = opts || {};
    var editable = S.editable.indexOf(p) >= 0 && served;
    var v = cur(p);
    var input;
    if (kind === "textarea") input = el("textarea", { class: opts.big ? "big" : null }), (input.value = v == null ? "" : Array.isArray(v) ? v.join(", ") : v);
    else if (kind === "select") {
      input = el("select", {}, opts.options.map(function (o) { return el("option", { value: o[0], text: o[1] }); }));
      input.value = String(v);
    } else if (kind === "check") input = el("input", { type: "checkbox" }), (input.checked = !!v);
    else input = el("input", { type: "text" }), (input.value = v == null ? "" : Array.isArray(v) ? v.join(", ") : v);
    if (!editable) input.disabled = true;
    input.addEventListener(kind === "check" ? "change" : "input", function () {
      var val = kind === "check" ? input.checked : kind === "select" && (opts.bool) ? input.value === "true" : input.value;
      set(p, val);
    });
    var wrap = el("div", {}, [kind === "check" ? el("label", { class: "f" }, [input, " " + label]) : el("label", { class: "f", text: label }), kind === "check" ? null : input]);
    if (opts.count) wrap.appendChild(counter(input, opts.count));
    return wrap;
  }

  function renderItems() {
    var ul = $("items"); ul.textContent = "";
    var items = S.publish.review.items;
    if (!items.length) ul.appendChild(el("li", { text: "Nothing: every check passed." }));
    items.forEach(function (it) {
      var cb = el("input", { type: "checkbox", disabled: it.level === "FAIL" || !served });
      cb.checked = !!(it.id in ticks ? ticks[it.id] : S.publish.review.ticks[it.id]);
      cb.addEventListener("change", function () { ticks[it.id] = cb.checked; refreshButtons(); });
      ul.appendChild(el("li", {}, [el("label", {}, [cb, " ", el("span", { class: "lvl " + it.level, text: it.level }), el("span", { class: "muted", text: it.source + ": " }), it.text])]));
    });
  }

  function renderOutput(k, o) {
    var info = S.info[k] || {};
    var base = "outputs." + k;
    var sec = el("section", {});
    sec.appendChild(el("h2", { text: (o.language === "hi" ? "Hindi " : "English ") + (o.format === "short" ? "Short / Reel" : "long video") + " (" + k + ")" }));
    sec.appendChild(el("p", { class: "muted", text: o.file + " · " + (info.width || "?") + "×" + (info.height || "?") + " · " + (info.duration ? info.duration.toFixed(1) + " s" : "?") + " · " + mb(info.bytes) + " · " + (info.vcodec || "?") + "/" + (info.acodec || "?") }));
    var left = el("div", {}, [el("video", { controls: true, preload: "metadata", src: media(o.file) })]);
    var thumbs = el("div", { class: "thumbs" });
    (o.youtube.thumbnailOptions || []).forEach(function (t) {
      var r = el("input", { type: "radio", name: "th-" + k, value: t, disabled: !served, hidden: true });
      r.checked = cur(base + ".youtube.thumbnail") === t;
      r.addEventListener("change", function () { set(base + ".youtube.thumbnail", t); });
      thumbs.appendChild(el("label", {}, [r, el("img", { src: media(t), alt: t }), t.split("/").pop()]));
    });
    if ((o.youtube.thumbnailOptions || []).length) left.appendChild(el("h3", { text: "Thumbnail (click to choose)" })), left.appendChild(thumbs);
    else left.appendChild(el("p", { class: "muted", text: o.format === "short" ? "Shorts: YouTube picks the cover frame (change it in the app)." : "No thumbnail found." }));
    var right = el("div", {});
    var yt = base + ".youtube.";
    right.appendChild(el("h3", { text: "YouTube" }));
    right.appendChild(field("Upload to YouTube", yt + "enabled", "check"));
    right.appendChild(field("Title", yt + "title", "text", { count: function (v) { return [v.length + "/100 characters" + (v.length > 70 ? " (over 70 gets cut in search)" : ""), v.length > 100 || v.length === 0 || /[<>]/.test(v)]; } }));
    if ((o.youtube.titleOptions || []).length > 1) right.appendChild(el("p", { class: "muted", text: "Other options: " + o.youtube.titleOptions.filter(function (t) { return t !== o.youtube.title; }).join(" · ") }));
    right.appendChild(field("Description", yt + "description", "textarea", { big: true, count: function (v) { var b = bytes(v.replace(/\{\{[^}]+\}\}/g, "https://www.youtube.com/watch?v=XXXXXXXXXXX")); return [b + "/5000 bytes (" + v.length + " characters)", b > 5000]; } }));
    right.appendChild(field("Tags (comma-separated)", yt + "tags", "textarea", { count: function (v) { var n = v.split(",").map(function (t) { t = t.trim(); return t ? t.length + (/\s/.test(t) ? 2 : 0) : 0; }).reduce(function (a, b) { return a + b; }, 0) + Math.max(0, v.split(",").filter(function (t) { return t.trim(); }).length - 1); return [n + "/500 characters", n > 500]; } }));
    var row = el("div", { class: "row" });
    row.appendChild(field("Visibility", yt + "privacy", "select", { options: [["public", "Public"], ["unlisted", "Unlisted"], ["private", "Private"]] }));
    row.appendChild(field("Schedule (ISO time, needs Private; empty = now)", yt + "publishAt", "text"));
    row.appendChild(field("Category id", yt + "categoryId", "text"));
    right.appendChild(row);
    right.appendChild(field("Made for kids (answer for every video)", yt + "selfDeclaredMadeForKids", "check"));
    right.appendChild(field("Altered or synthetic content that looks real (AI narration alone is usually No; answer for every video)", yt + "containsSyntheticMedia", "check"));
    right.appendChild(field("Captions file (empty = none)", yt + "captions", "text"));
    right.appendChild(field("Playlist id (empty = none)", yt + "playlistId", "text"));
    right.appendChild(field("Pinned comment (stays manual: copy it after publishing)", yt + "pinnedComment", "textarea"));
    if (o.format === "short") {
      var ig = base + ".instagram.";
      right.appendChild(el("h3", { text: "Instagram Reel" }));
      right.appendChild(field("Post as a Reel", ig + "enabled", "check"));
      right.appendChild(field("Caption", ig + "caption", "textarea", { big: true, count: function (v) { var h = (v.match(/(^|\s)#[^\s#]+/g) || []).length; var m = (v.match(/(^|\s)@[\w.]+/g) || []).length; return [v.length + "/2200 characters · " + h + "/30 hashtags · " + m + "/20 mentions", v.length > 2200 || h > 30 || m > 20]; } }));
      var r2 = el("div", { class: "row" });
      r2.appendChild(field("Cover frame (ms into the video)", ig + "thumbOffsetMs", "text"));
      r2.appendChild(field("Cover image URL (public https JPEG; overrides the frame)", ig + "coverUrl", "text"));
      right.appendChild(r2);
      right.appendChild(field("Also show in the feed", ig + "shareToFeed", "check"));
      right.appendChild(field("Collaborators (usernames, comma-separated, max 3)", ig + "collaborators", "text"));
      right.appendChild(field("Trial reel (shown to non-followers first)", ig + "trialReel", "check"));
    }
    sec.appendChild(el("div", { class: "grid" }, [left, right]));
    return sec;
  }

  function renderDrive() {
    var d = $("drive"); d.textContent = "";
    d.appendChild(field("Back up the run folder to Drive", "drive.enabled", "check"));
    d.appendChild(field("Drive folder (rclone remote:path)", "drive.remote", "text"));
    d.appendChild(el("p", { class: "muted", text: S.drive.files + " files, " + mb(S.drive.bytes) + ". Left out: " + S.publish.drive.exclude.join(", ") }));
  }
  function renderManual() {
    var m = $("manual"); m.textContent = "";
    Object.keys(S.manual).forEach(function (k) {
      m.appendChild(el("h3", { text: k[0].toUpperCase() + k.slice(1) }));
      m.appendChild(el("ul", {}, S.manual[k].map(function (t) { return el("li", { text: "☐ " + t }); })));
    });
  }

  function pendingTicks() {
    return S.publish.review.items.filter(function (it) { return it.level !== "FAIL" && !(it.id in ticks ? ticks[it.id] : S.publish.review.ticks[it.id]); }).length;
  }
  function refreshButtons() {
    var dirty = Object.keys(edits).length + Object.keys(ticks).length > 0;
    var fails = S.publish.review.items.filter(function (it) { return it.level === "FAIL"; }).length;
    var left = pendingTicks();
    $("save").disabled = !served || !dirty;
    var ok = served && !fails && !left && !dirty && S.blockers.length === 0 && $("typed").value.trim() === S.slug;
    $("approve").disabled = !ok;
    var b = $("blockers"); b.textContent = "";
    var reasons = [];
    if (!served) reasons.push("Opened as a file: read-only. Start the page with: node bin/video-maker review-publish " + S.run);
    if (fails) reasons.push(fails + " FAIL item(s): Approve stays off until they are fixed");
    if (left) reasons.push(left + " WARNING/REVIEW item(s) still to tick");
    if (dirty) reasons.push("Unsaved edits: Save first");
    S.blockers.filter(function (x) { return !/^FAIL|not ticked/.test(x); }).forEach(function (x) { reasons.push(x); });
    reasons.forEach(function (r) { b.appendChild(el("li", { class: "FAIL", text: r })); });
  }
  function renderStatus() {
    $("slug").textContent = S.slug;
    $("mode").textContent = served ? "Local review server (127.0.0.1 only). Edits are saved to publish/publish.json." : "Read-only copy.";
    var a = S.approval;
    var parts = [];
    if (a) parts.push(a.valid ? "Approved by " + a.by + " at " + a.at.slice(0, 16).replace("T", " ") + " UTC, expires " + a.expires.slice(0, 16).replace("T", " ") + " UTC. Run: node bin/video-maker publish " + S.run : "Earlier approval no longer valid: " + a.problems.join(" "));
    else parts.push("Not approved.");
    var done = Object.keys(S.receipt).filter(function (d) { return S.receipt[d]; }).map(function (d) { return d + ": " + S.receipt[d]; });
    if (done.length) parts.push("Receipt: " + done.join(", "));
    parts.push("Will publish: " + (S.destinations.join(", ") || "nothing"));
    $("status").textContent = parts.join(" · ");
  }
  function render() {
    renderStatus(); renderItems();
    var outs = $("outputs"); outs.textContent = "";
    ["en", "en-short", "hi", "hi-short"].forEach(function (k) { if (S.publish.outputs[k]) outs.appendChild(renderOutput(k, S.publish.outputs[k])); });
    renderDrive(); renderManual(); refreshButtons();
  }
  function post(url, body) {
    return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); });
  }
  $("typed").addEventListener("input", refreshButtons);
  $("save").addEventListener("click", function () {
    $("msg").textContent = "Saving…";
    post("/api/save", { edits: edits, ticks: ticks }).then(function (r) {
      if (!r.ok) { $("msg").textContent = "Not saved: " + (r.j.error || "error"); return; }
      S = r.j.state; edits = {}; ticks = {}; render();
      $("msg").textContent = r.j.saved.length ? "Saved: " + r.j.saved.join(", ") : "Ticks saved.";
    }, function (e) { $("msg").textContent = "Not saved: " + e; });
  });
  $("approve").addEventListener("click", function () {
    $("msg").textContent = "Approving…";
    post("/api/approve", { slug: $("typed").value.trim() }).then(function (r) {
      if (r.j.state) S = r.j.state;
      render();
      $("msg").textContent = r.ok ? "Approved. Now run: node bin/video-maker publish " + S.run : "Not approved: " + [].concat(r.j.error).join(" · ");
    }, function (e) { $("msg").textContent = "Not approved: " + e; });
  });
  window.addEventListener("beforeunload", function (e) { if (Object.keys(edits).length) { e.preventDefault(); e.returnValue = ""; } });
  render();
})();
