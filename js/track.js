// ===== Rastrear produto (público) =====
(function () {
  "use strict";

  var input = document.getElementById("trkCode");
  var btn = document.getElementById("trkBtn");
  var out = document.getElementById("trkOut");
  if (!input || !btn || !out) return;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmtDate(iso) {
    try { return new Date(iso).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" }); }
    catch (e) { return ""; }
  }

  // Só dígitos, máx. 10.
  input.addEventListener("input", function () {
    input.value = input.value.replace(/\D/g, "").slice(0, 10);
  });

  btn.addEventListener("click", rastrear);
  input.addEventListener("keydown", function (e) { if (e.key === "Enter") rastrear(); });

  async function rastrear() {
    var code = input.value.replace(/\D/g, "");
    if (code.length !== 10) {
      out.innerHTML = '<p class="trk-err">Digite os 10 dígitos do código.</p>';
      out.hidden = false;
      return;
    }
    btn.disabled = true;
    input.disabled = true;
    out.innerHTML = '<p class="trk-info">A procurar o código ' + esc(code) + '…</p>';
    out.hidden = false;

    try {
      var res = await fetch("/api/track?code=" + encodeURIComponent(code), { credentials: "same-origin" });
      var data = null;
      try { data = await res.json(); } catch (e) { /* vazio */ }

      if (res.status === 200 && data && data.item) {
        var it = data.item;
        out.innerHTML =
          '<p class="trk-title">' + esc(it.title) + ' <b class="trk-code-chip">' + esc(it.code) + '</b></p>' +
          '<div class="trk-timeline">' +
          (it.events.length
            ? it.events.slice().reverse().map(function (ev) {
                return (
                  '<div class="trk-tl-item">' +
                    '<div class="trk-tl-status">' + esc(ev.status) + '</div>' +
                    (ev.note ? '<div class="trk-tl-note">' + esc(ev.note) + '</div>' : '') +
                    '<div class="trk-tl-date">' + esc(fmtDate(ev.at)) + '</div>' +
                  '</div>'
                );
              }).join("")
            : '<p class="trk-tl-empty">Registado — sem atualizações ainda.</p>') +
          '</div>';
      } else if (res.status === 429) {
        out.innerHTML = '<p class="trk-err">Demasiadas consultas. Aguarde um momento e tente de novo.</p>';
      } else {
        out.innerHTML = '<p class="trk-err">' + esc((data && data.error) || "Código não encontrado. Confira os 10 dígitos.") + '</p>';
      }
    } catch (e) {
      out.innerHTML = '<p class="trk-err">Falha de rede. Verifique a ligação e tente de novo.</p>';
    }
    btn.disabled = false;
    input.disabled = false;
  }
})();
