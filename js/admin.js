// ===== Painel admin GLOBAL·MZ =====
// A sessão vive num cookie HttpOnly — nenhum token, email ou senha fica no navegador.
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };

  var viewLogin = $("viewLogin"),
      viewPanel = $("viewPanel"),
      btnLogout = $("btnLogout"),
      formLogin = $("formLogin"),
      loginErr = $("loginErr"),
      loginBtn = $("loginBtn");

  function show(el, yes) { el.hidden = !yes; }
  function fail(where, msg) { where.textContent = msg; show(where, true); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmtDate(iso) {
    try { return new Date(iso).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" }); }
    catch (e) { return ""; }
  }

  async function api(url, opts) {
    var res = await fetch(url, Object.assign({ credentials: "same-origin" }, opts || {}));
    var data = null;
    try { data = await res.json(); } catch (e) { /* sem corpo */ }
    return { status: res.status, data: data };
  }

  // ---------- Sessão ----------
  async function checkSession() {
    var r = await api("/api/me");
    applySession(r.status === 200);
  }
  function applySession(ok) {
    show(viewLogin, !ok);
    show(viewPanel, ok);
    btnLogout.hidden = !ok;
    if (ok) loadItems();
  }

  formLogin.addEventListener("submit", async function (e) {
    e.preventDefault();
    show(loginErr, false);
    loginBtn.disabled = true;
    var r = await api("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: $("loginEmail").value, password: $("loginPass").value }),
    });
    loginBtn.disabled = false;
    if (r.status === 200) {
      formLogin.reset();
      applySession(true);
    } else {
      fail(loginErr, (r.data && r.data.error) || "Não foi possível entrar. Tente novamente.");
    }
  });

  btnLogout.addEventListener("click", async function () {
    await api("/api/logout", { method: "POST" });
    state.current = null;
    applySession(false);
    show($("detailCard"), false);
  });

  // ---------- Itens ----------
  var state = { items: [], current: null };

  async function loadItems() {
    var r = await api("/api/items");
    if (r.status !== 200) { applySession(false); return; }
    state.items = (r.data && r.data.items) || [];
    renderItems();
  }

  function renderItems() {
    var ul = $("itemList");
    if (!state.items.length) {
      ul.innerHTML = '<li><span class="ai-meta">Nenhum item ainda — crie o primeiro ao lado.</span></li>';
      return;
    }
    ul.innerHTML = state.items.map(function (it) {
      var last = it.events && it.events.length ? it.events[it.events.length - 1].status : "sem etapas";
      return (
        '<li data-code="' + esc(it.code) + '">' +
          '<span class="ai-code">' + esc(it.code) + '</span>' +
          '<span class="ai-title">' + esc(it.title) + '</span>' +
          '<span class="ai-meta">' + esc(last) + '</span>' +
          '<button class="admin-btn admin-btn-ghost admin-btn-sm" type="button">Gerir</button>' +
        '</li>'
      );
    }).join("");
    ul.querySelectorAll("li[data-code] button").forEach(function (b) {
      b.addEventListener("click", function () {
        openDetail(b.closest("li").getAttribute("data-code"));
      });
    });
  }

  $("formItem").addEventListener("submit", async function (e) {
    e.preventDefault();
    var err = $("itemErr"); show(err, false);
    var btn = $("itemBtn"); btn.disabled = true;
    var r = await api("/api/items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: $("itTitle").value,
        store: $("itStore").value,
        client: $("itClient").value,
        internalNote: $("itNote").value,
      }),
    });
    btn.disabled = false;
    if (r.status === 201) {
      var it = r.data.item;
      $("newCodeVal").textContent = it.code;
      show($("newCode"), true);
      e.target.reset();
      loadItems();
    } else if (r.status === 401) {
      applySession(false);
    } else {
      fail(err, (r.data && r.data.error) || "Erro ao criar o item.");
    }
  });

  $("copyCode").addEventListener("click", function () {
    var code = $("newCodeVal").textContent.trim();
    if (navigator.clipboard) navigator.clipboard.writeText(code);
  });

  $("reload").addEventListener("click", loadItems);

  // ---------- Detalhe + étapas ----------
  async function openDetail(code) {
    var r = await api("/api/items/" + code);
    if (r.status !== 200) return;
    state.current = r.data.item;
    $("dTitle").textContent = state.current.title;
    $("dCode").textContent = state.current.code;
    $("dEvents").innerHTML = state.current.events.length
      ? state.current.events.slice().reverse().map(function (ev) {
          return (
            '<div class="admin-tl-item">' +
              '<div class="admin-tl-status">' + esc(ev.status) + '</div>' +
              (ev.note ? '<div class="admin-tl-note">' + esc(ev.note) + '</div>' : '') +
              '<div class="admin-tl-date">' + esc(fmtDate(ev.at)) + '</div>' +
            '</div>'
          );
        }).join("")
      : '<p class="admin-tl-empty">Sem etapas ainda — adicione a primeira abaixo.</p>';
    show($("detailCard"), true);
    $("detailCard").scrollIntoView({ behavior: "smooth", block: "center" });
  }

  $("dClose").addEventListener("click", function () { show($("detailCard"), false); state.current = null; });

  // ---------- Apagar item ----------
  $("dDelete").addEventListener("click", async function () {
    if (!state.current) return;
    var ok = confirm("Apagar o item " + state.current.code + " (" + state.current.title + ")?\n\nO cliente deixa de conseguir rastrear este código. Esta ação não pode ser desfeita.");
    if (!ok) return;
    var r = await api("/api/items/" + state.current.code, { method: "DELETE" });
    if (r.status === 200) {
      show($("detailCard"), false);
      state.current = null;
      await loadItems();
    } else if (r.status === 401) {
      applySession(false);
    } else {
      alert((r.data && r.data.error) || "Erro ao apagar o item.");
    }
  });

  $("formEvent").addEventListener("submit", async function (e) {
    e.preventDefault();
    var err = $("evErr"); show(err, false);
    if (!state.current) return;
    var btn = $("evBtn"); btn.disabled = true;
    var r = await api("/api/items/" + state.current.code, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: $("evStatus").value, note: $("evNote").value }),
    });
    btn.disabled = false;
    if (r.status === 200) {
      e.target.reset();
      await loadItems();
      await openDetail(state.current.code);
    } else if (r.status === 401) {
      applySession(false);
    } else {
      fail(err, (r.data && r.data.error) || "Erro ao adicionar a etapa.");
    }
  });

  // ---------- início ----------
  checkSession();
})();
