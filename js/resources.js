/* ============================================================================
   Thisai IAS Academy — Free Resources hub
   Renders Study Materials + Current Affairs PDFs from data/materials.json,
   with a gated download (name + WhatsApp number -> Supabase -> send on WhatsApp).
   Vanilla JS, no build step. Reuses window.ThisaiStore (js/main.js).
   ========================================================================== */
(function () {
  "use strict";
  var CFG = window.THISAI_CONFIG || {};
  var $  = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function lang() { return (window.ThisaiI18n && window.ThisaiI18n.getLang()) || "en"; }
  function L(en, ta) { return lang() === "ta" && ta ? ta : en; }
  function pick(o, base) { var l = lang(); return (l === "ta" && o[base + "_ta"]) ? o[base + "_ta"] : o[base + "_en"]; }
  function t(k) { return window.ThisaiI18n ? window.ThisaiI18n.t(k) : k; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  var SUBJECTS = {
    all:          ["All", "அனைத்தும்"],
    polity:       ["Polity", "அரசியலமைப்பு"],
    history:      ["History", "வரலாறு"],
    geography:    ["Geography", "புவியியல்"],
    economy:      ["Economy", "பொருளாதாரம்"],
    science:      ["Science", "அறிவியல்"],
    tamil:        ["Tamil", "தமிழ்"],
    aptitude:     ["Aptitude", "திறனறி"]
  };
  var EXAMS = {
    all:    ["All exams", "எல்லா தேர்வுகள்"],
    group1: ["Group 1", "குரூப் 1"],
    group2: ["Group 2", "குரூப் 2"],
    group4: ["Group 4", "குரூப் 4"]
  };
  var TYPES = {
    notes:        ["Notes", "குறிப்புகள்"],
    pyq:          ["Previous paper", "முந்தைய தாள்"],
    "ca-monthly": ["Monthly digest", "மாதாந்திர தொகுப்பு"]
  };
  function examLabel(e) { return (EXAMS[e] ? L(EXAMS[e][0], EXAMS[e][1]) : e); }
  function subjLabel(s) { return (SUBJECTS[s] ? L(SUBJECTS[s][0], SUBJECTS[s][1]) : s); }
  function typeLabel(ty) { return (TYPES[ty] ? L(TYPES[ty][0], TYPES[ty][1]) : ty); }

  var DATA = [];
  var state = { tab: "materials", subject: "all", exam: "all" };
  var pending = null; // material awaiting gated capture

  /* ---------- fetch ---------- */
  function load() {
    var status = $("[data-rp-status]");
    if (status) { status.textContent = t("rp.loading"); status.hidden = false; }
    return fetch("data/materials.json?t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (rows) { DATA = Array.isArray(rows) ? rows : []; if (status) status.hidden = true; })
      .catch(function () { DATA = []; if (status) { status.textContent = t("rp.empty"); status.hidden = false; } });
  }

  /* ---------- render ---------- */
  function cardHTML(m) {
    var isNew = m.featured ? '<span class="res-new">' + L("New", "புதியது") + "</span>" : "";
    var pages = m.pages ? '<span class="res-pages">' + m.pages + " " + L("pages", "பக்கங்கள்") + "</span>" : "";
    return (
      '<article class="res-card">' +
        '<div class="res-top"><span class="res-type">' + esc(typeLabel(m.type)) + "</span>" + isNew + "</div>" +
        '<h3 class="res-title">' + esc(pick(m, "title")) + "</h3>" +
        '<div class="res-meta"><span class="res-badge">' + esc(examLabel(m.exam)) + "</span>" + pages + "</div>" +
        '<button type="button" class="btn btn-gold btn-sm res-get" data-get="' + m.id + '">' + L("Get it free", "இலவசமாகப் பெறுங்கள்") + " ↓</button>" +
      "</article>"
    );
  }

  function renderMaterials() {
    var grid = $("[data-rp-materials]"); if (!grid) return;
    var items = DATA.filter(function (m) { return m.type === "notes" || m.type === "pyq"; })
      .filter(function (m) { return state.subject === "all" || m.subject === state.subject; })
      .filter(function (m) { return state.exam === "all" || m.exam === state.exam || m.exam === "all"; });
    grid.innerHTML = items.length ? items.map(cardHTML).join("") : '<p class="rp-none">' + t("rp.empty") + "</p>";
    bindGet(grid);
  }

  function renderCA() {
    var grid = $("[data-rp-ca]"); if (!grid) return;
    var items = DATA.filter(function (m) { return m.type === "ca-monthly"; })
      .sort(function (a, b) { return (b.date || "").localeCompare(a.date || ""); });
    grid.innerHTML = items.length ? items.map(cardHTML).join("") : '<p class="rp-none">' + t("rp.empty") + "</p>";
    bindGet(grid);
  }

  function renderChips() {
    var sw = $("[data-rp-subjects]"); if (sw) {
      sw.innerHTML = Object.keys(SUBJECTS).map(function (k) {
        return '<button type="button" class="rp-chip' + (state.subject === k ? " active" : "") + '" data-subject="' + k + '">' + esc(subjLabel(k)) + "</button>";
      }).join("");
      $$("[data-subject]", sw).forEach(function (b) { b.addEventListener("click", function () { state.subject = b.getAttribute("data-subject"); renderChips(); renderMaterials(); }); });
    }
    var ew = $("[data-rp-exams]"); if (ew) {
      ew.innerHTML = Object.keys(EXAMS).map(function (k) {
        return '<button type="button" class="rp-chip' + (state.exam === k ? " active" : "") + '" data-exam="' + k + '">' + esc(examLabel(k)) + "</button>";
      }).join("");
      $$("[data-exam]", ew).forEach(function (b) { b.addEventListener("click", function () { state.exam = b.getAttribute("data-exam"); renderChips(); renderMaterials(); }); });
    }
  }

  function renderAll() { renderChips(); renderMaterials(); renderCA(); }

  /* ---------- tabs ---------- */
  function showTab(tab) {
    state.tab = tab;
    $$("[data-rp-tab]").forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-rp-tab") === tab); b.setAttribute("aria-selected", b.getAttribute("data-rp-tab") === tab ? "true" : "false"); });
    $$("[data-rp-panel]").forEach(function (p) { p.hidden = p.getAttribute("data-rp-panel") !== tab; });
    try { history.replaceState(null, "", "#" + tab); } catch (e) {}
  }
  function initTabs() {
    $$("[data-rp-tab]").forEach(function (b) { b.addEventListener("click", function () { showTab(b.getAttribute("data-rp-tab")); }); });
    var h = (location.hash || "").replace("#", "");
    showTab((h === "ca" || h === "news" || h === "materials") ? h : "materials");
  }

  /* ---------- gated download modal ---------- */
  function waLink(msg) { return "https://wa.me/" + String(CFG.WHATSAPP_NUMBER || "").replace(/[^\d]/g, "") + "?text=" + encodeURIComponent(msg || ""); }
  function validPhone(raw) { return /^[6-9]\d{9}$/.test(String(raw || "").replace(/[^\d]/g, "").replace(/^(91|0)/, "")); }

  function openModal(m) {
    pending = m;
    var modal = $("#dl-modal"); if (!modal) return;
    var titleEl = $("[data-dl-material]", modal); if (titleEl) titleEl.textContent = pick(m, "title");
    // reset to form view
    $("[data-dl-form-view]", modal).hidden = false;
    $("[data-dl-success]", modal).hidden = true;
    var form = $("#form-download", modal);
    if (form) { form.reset(); $$(".field", form).forEach(function (f) { f.classList.remove("invalid"); }); }
    modal.classList.add("open"); modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    var first = $("#dl-name", modal); if (first) setTimeout(function () { first.focus(); }, 40);
  }
  function closeModal() {
    var modal = $("#dl-modal"); if (!modal) return;
    modal.classList.remove("open"); modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = ""; pending = null;
  }
  function bindGet(scope) {
    $$("[data-get]", scope).forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-get");
        var m = DATA.filter(function (x) { return String(x.id) === String(id); })[0];
        if (m) openModal(m);
      });
    });
  }

  function submitDownload(e) {
    e.preventDefault();
    var modal = $("#dl-modal"); var form = e.target;
    var nameI = $("#dl-name", form), phoneI = $("#dl-phone", form);
    var ok = true;
    function mark(inp, good) { var f = inp.closest(".field"); f.classList.toggle("invalid", !good); var er = $("[data-error]", f); if (er) er.textContent = good ? "" : (inp === phoneI ? "Enter a valid 10-digit mobile number" : "Please enter your name"); }
    var nameOk = (nameI.value || "").trim().length >= 2; mark(nameI, nameOk); if (!nameOk) ok = false;
    var phoneOk = validPhone(phoneI.value); mark(phoneI, phoneOk); if (!phoneOk) ok = false;
    if (!ok) { var bad = $(".field.invalid input", form); if (bad) bad.focus(); return; }

    var m = pending || {};
    var btn = $('button[type="submit"]', form); var lbl = btn ? btn.textContent : "";
    if (btn) { btn.disabled = true; btn.textContent = "…"; }

    var payload = {
      form: "Resource download: " + (m.title_en || "material"),
      name: (nameI.value || "").trim(),
      phone: (phoneI.value || "").trim(),
      program: m.subject || null,
      message: (m.type || "") + (m.id ? " #" + m.id : ""),
      page: document.title,
      submitted_at: new Date().toISOString()
    };

    var Store = window.ThisaiStore;
    var p;
    if (Store && Store.configured()) { p = Store.insert(Store.normalize(payload, payload.form)); }
    else { console.log("[resource:DEMO] would save", payload); p = Promise.resolve({ ok: true, demo: true }); }

    p.then(function (res) {
      if (res && res.ok === false) throw 0;
      showSuccess(m);
    }).catch(function () {
      if (btn) { btn.disabled = false; btn.textContent = lbl; }
      alert("Something went wrong. Please use the WhatsApp button below the form, or try again.");
    });
  }

  function showSuccess(m) {
    var modal = $("#dl-modal"); if (!modal) return;
    $("[data-dl-form-view]", modal).hidden = true;
    var s = $("[data-dl-success]", modal); s.hidden = false;
    var title = pick(m, "title");
    var msg = L("Hi! Please send me the free \u201c" + (m.title_en || "") + "\u201d from the Thisai resources page.",
                "வணக்கம்! திசை வளங்கள் பக்கத்திலிருந்து \u201c" + (m.title_en || "") + "\u201d-ஐ எனக்கு அனுப்புங்கள்.");
    var wa = $("[data-dl-wa]", s); if (wa) { wa.href = waLink(msg); }
    var open = $("[data-dl-open]", s);
    if (open) {
      if (m.file) { open.href = m.file; open.hidden = false; }
      else { open.hidden = true; }
    }
    var mt = $("[data-dl-success-material]", s); if (mt) mt.textContent = title;
  }

  function initModal() {
    var modal = $("#dl-modal"); if (!modal) return;
    $$("[data-dl-close]", modal).forEach(function (b) { b.addEventListener("click", closeModal); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && modal.classList.contains("open")) closeModal(); });
    var form = $("#form-download", modal); if (form) form.addEventListener("submit", submitDownload);
  }

  /* ---------- init ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    initTabs();
    initModal();
    load().then(renderAll);
    document.addEventListener("thisai:langchange", function () { renderAll(); });
  });
})();
