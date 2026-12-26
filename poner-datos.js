(function () {
  var d = window.DATOS || {}, faltan = false;
  ["nombre", "domicilio", "correo"].forEach(function (k) {
    var v = String(d[k] || "").trim();
    if (!v) { faltan = true; return; }
    document.querySelectorAll('[data-dato="' + k + '"]').forEach(function (e) {
      e.className = "dato";
      if (k === "correo") {
        var l = document.createElement("a");
        l.href = "mailto:" + v; l.textContent = v;
        e.textContent = ""; e.appendChild(l);
      } else { e.textContent = v; }
    });
  });
  var tel = String(d.telefono || "").trim();
  if (tel) document.querySelectorAll("[data-telefono]").forEach(function (e) {
    var l = document.createElement("a");
    l.href = "tel:" + tel.replace(/[^0-9+]/g, ""); l.textContent = tel;
    e.querySelector("span").appendChild(l); e.hidden = false;
  });
  var aviso = document.getElementById("borrador");
  if (aviso && !faltan) aviso.remove();
})();
