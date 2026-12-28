/* Lee lo que viene en la liga (después del signo #) y lo enseña. Todo pasa en este teléfono: no se manda ni se guarda nada. */
"use strict";
(function () {
  var ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  var DIA_CERO = 2440588;   // el número que la app le da al 1 de enero de 1970
  var LARGO_RESPUESTA = 240, LARGO_NOMBRE = 24;
  var TIENDA = "https://apps.apple.com/app/id6852273670";
  var APAPACHOS = {
    1: ["abrazo", "Un abrazo", "te manda un abrazo", "Te mando un abrazo."],
    2: ["beso", "Un beso", "te manda un beso", "Te mando un beso."],
    3: ["te-quiero", "Un te quiero", "te manda un te quiero", "Te mando un te quiero."],
    4: ["te-extrano", "Te extraño", "te extraña", "Te extraño."],
    5: ["pienso-en-ti", "Pienso en ti", "está pensando en ti", "Estoy pensando en ti."],
    6: ["buenas-noches", "Buenas noches", "te da las buenas noches", "Que descanses. Buenas noches."],
    7: ["cafecito", "¿Un cafecito?", "te invita un cafecito", "¿Nos tomamos un cafecito?"],
    8: ["porras", "Porras", "te echa porras", "Te echo porras."]
  };

  // ---------- El código, igual que en la app ----------
  function suma(b) { var a = 1, c = 0; for (var i = 0; i < b.length; i++) { a = (a + b[i]) % 251; c = (c + a) % 251; } return (c << 8) | a; }
  function aBytes(t) {
    var s = [], n = 0, bits = 0;
    for (var i = 0; i < t.length; i++) {
      var v = ALFABETO.indexOf(t[i]); if (v < 0) return null;
      n = (n << 5) | v; bits += 5;
      if (bits >= 8) { bits -= 8; s.push((n >> bits) & 255); n &= (1 << bits) - 1; }
    }
    return s;
  }
  function aTexto(b) {
    var s = "", n = 0, bits = 0;
    for (var i = 0; i < b.length; i++) {
      n = (n << 8) | b[i]; bits += 8;
      while (bits >= 5) { bits -= 5; s += ALFABETO[(n >> bits) & 31]; }
      n &= (1 << bits) - 1;
    }
    return bits ? s + ALFABETO[(n << (5 - bits)) & 31] : s;
  }
  function letras(t) {
    if (window.Intl && Intl.Segmenter) return Array.from(new Intl.Segmenter("es", { granularity: "grapheme" }).segment(t), function (x) { return x.segment; });
    return Array.from(t);
  }
  function utf8(t, maximo) {
    var s = [], e = new TextEncoder();
    letras(t).every(function (l) { var p = Array.from(e.encode(l)); if (s.length + p.length > maximo) return false; s = s.concat(p); return true; });
    return s;
  }
  function corto(t) { var b = utf8(t, 60); return [b.length].concat(b); }
  function largo(t) { var b = utf8(t, 6000); return [b.length >> 8, b.length & 255].concat(b); }
  function dia3(n) { return [n >> 16, (n >> 8) & 255, n & 255]; }
  function cierra(b) { var s = suma(b); return aTexto(b.concat([s >> 8, s & 255])); }

  /** Devuelve lo que trae el código, "nueva" si es de una versión más nueva, o null si está incompleto. */
  function leer(codigo) {
    codigo = codigo.toUpperCase();
    if (codigo.length > 12000) return null;
    var b = aBytes(codigo); if (!b || b.length < 5) return null;
    var d = b.slice(0, -2);
    if (suma(d) !== ((b[b.length - 2] << 8) | b[b.length - 1])) return null;
    if (d[0] > 1) return "nueva";
    var p = 2, mal = false;
    function n(k) { var v = 0; for (var i = 0; i < k; i++) { if (p >= d.length) { mal = true; return 0; } v = v * 256 + d[p++]; } return v; }
    function t(k) {
      var l = n(k); if (mal || p + l > d.length) { mal = true; return ""; }
      var r; try { r = new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(d.slice(p, p + l))); } catch (e) { mal = true; return ""; }
      p += l; return r;
    }
    var r;
    if (d[1] === 1) {
      r = { tipo: 1, pregunta: n(2), dia: n(3), nombre: t(1), respuesta: t(2) };
      if (mal || !r.respuesta) return null;
      r.para = p < d.length ? t(1) : ""; if (mal) r.para = "";
    } else if (d[1] === 2) {
      r = { tipo: 2, dia: n(3), nombre: t(1), para: t(1) };
    } else if (d[1] === 3) {
      r = { tipo: 3, apapacho: n(1), dia: n(3), folio: n(2), nombre: t(1), para: t(1) };
      if (!mal && !APAPACHOS[r.apapacho]) return "nueva";
    } else return "nueva";
    return mal ? null : r;
  }
  function hacerRespuesta(m) {
    var b = [1, 1, m.pregunta >> 8, m.pregunta & 255].concat(dia3(m.dia), corto(m.nombre), largo(m.respuesta));
    return cierra(m.para ? b.concat(corto(m.para)) : b);
  }
  function hacerApapacho(m) { return cierra([1, 3, m.apapacho].concat(dia3(m.dia), [m.folio >> 8, m.folio & 255], corto(m.nombre), corto(m.para))); }

  window.Acurrucados = { leer: leer, hacerRespuesta: hacerRespuesta, hacerApapacho: hacerApapacho };

  // ---------- La página ----------
  var caja = document.getElementById("caja"); if (!caja) return;
  var raiz = location.href.split("#")[0].replace(/[^/]*$/, "").replace(/[^/]+\/$/, "");
  var esIPhone = /iPhone|iPod|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  var codigo = "";

  function pon(etiqueta, texto, clase) { var e = document.createElement(etiqueta); if (texto) e.textContent = texto; if (clase) e.className = clase; caja.appendChild(e); return e; }
  function boton(texto, clase, accion) { var b = pon("button", texto, clase); b.type = "button"; b.addEventListener("click", accion); return b; }
  function liga(texto, clase, a) { var l = pon("a", texto, clase); l.href = a; return l; }
  function dibujo(nombre) { var i = pon("img", "", "muneco"); i.src = raiz + "abrir/" + nombre + ".webp"; i.alt = ""; return i; }
  function limpia() { caja.textContent = ""; }
  function fechaTexto(n) {
    var f = new Date((n - DIA_CERO) * 864e5), a = f.getUTCFullYear(), m = f.getUTCMonth() + 1, d = f.getUTCDate();
    return d + " de " + ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][m - 1] + " de " + a;
  }
  /** Igual que la app: sin espacios de sobra a los lados y con tope de letras. */
  function limpio(t, maximo) { return letras(t.trim()).slice(0, maximo).join("").trim(); }

  function abrirEnLaApp(clase) {
    liga("Abrir en Acurrucados", clase, "acurrucados://abrir/#" + codigo).addEventListener("click", function () {
      var ayuda = document.getElementById("ayuda"); if (ayuda) setTimeout(function () { ayuda.hidden = false; }, 1500);
    });
  }
  function noSeAbrio() {
    var d = pon("div", "", "ayuda"); d.id = "ayuda"; d.hidden = true;
    d.appendChild(document.createElement("h2")).textContent = "¿No se abrió?";
    var p = d.appendChild(document.createElement("p"));
    p.textContent = "Si no tienes la app, bájala y después vuelve aquí para tocar el botón otra vez. Si ya la tienes, actualízala en la App Store o copia el mensaje y pégalo en la app.";
    var b = d.appendChild(document.createElement("button")); b.type = "button"; b.className = "segundo"; b.textContent = "Copiar el mensaje";
    b.addEventListener("click", function () { copiar("[[" + codigo + "]]", b); });
  }
  function copiar(texto, b) {
    var antes = b.textContent;
    function listo() { b.textContent = "Copiado"; setTimeout(function () { b.textContent = antes; }, 2500); }
    function aMano() {
      var c = document.createElement("textarea"); c.value = texto; c.readOnly = true; b.parentNode.insertBefore(c, b.nextSibling); c.focus(); c.select();
      b.textContent = "Deja presionado el texto de abajo y cópialo";
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(listo, aMano); else aMano();
  }
  /** Primero el menú de compartir del teléfono; si no hay, WhatsApp directo. */
  function mandar(texto) {
    if (navigator.share) navigator.share({ text: texto }).catch(function (e) { if (e && e.name !== "AbortError") location.href = "https://wa.me/?text=" + encodeURIComponent(texto); });
    else location.href = "https://wa.me/?text=" + encodeURIComponent(texto);
  }
  function pideNombre(quien) {
    var l = pon("label", "¿Cómo te dice " + quien + "?"), c = pon("input"); l.htmlFor = c.id = "nombre"; c.maxLength = LARGO_NOMBRE; c.autocomplete = "off"; return c;
  }

  function verRespuesta(m) {
    var quien = m.nombre || "Tu pareja", pregunta = (window.PREGUNTAS || [])[m.pregunta - 1];
    dibujo("con-corazon"); pon("h1", quien + " ya contestó");
    if (!pregunta) { pon("p", "Esta pregunta es de una versión más nueva. Vuelve a cargar la página."); if (esIPhone) { abrirEnLaApp("principal"); noSeAbrio(); } return; }
    pon("p", pregunta, "pregunta");
    if (!esIPhone) { formulario(m, quien, pregunta); return; }
    pon("p", "Contesta tú y se destapa lo que puso.", "suave");
    abrirEnLaApp("principal"); noSeAbrio();
    liga("Bajar la app", "segundo", TIENDA);
    var b = boton("Contestar aquí, sin la app", "liga", function () { b.remove(); formulario(m, quien, pregunta); document.getElementById("respuesta").focus(); });
  }
  function formulario(m, quien, pregunta) {
    var f = pon("form"), afuera = caja; caja = f;
    pon("p", "La de " + quien + " se destapa cuando contestes", "tapada");
    var l = pon("label", "Tu respuesta"), c = pon("textarea"); l.htmlFor = c.id = "respuesta"; c.rows = 4; c.maxLength = LARGO_RESPUESTA;
    var nombre = m.para ? null : pideNombre(quien);
    var falta = pon("p", "", "falta"); falta.setAttribute("role", "status");
    var b = pon("button", "Contestar y destapar", "principal"); b.type = "submit";
    caja = afuera;
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var r = limpio(c.value, LARGO_RESPUESTA), yo = m.para || limpio(nombre.value, LARGO_NOMBRE);
      if (!r) { falta.textContent = "Escribe tu respuesta."; c.focus(); return; }
      if (!yo) { falta.textContent = "Escribe tu nombre para que " + quien + " sepa que contestaste tú."; nombre.focus(); return; }
      destapar(m, quien, pregunta, r, yo);
    });
  }
  function destapar(m, quien, pregunta, mia, yo) {
    limpia(); dibujo("festejo"); var h = pon("h1", "Esto pusieron"); h.tabIndex = -1; pon("p", pregunta, "pregunta");
    [["Tú", mia, "mia"], [quien, m.respuesta, "suya destapa"]].forEach(function (x) {
      var d = pon("div", "", "respuesta " + x[2]); d.appendChild(document.createElement("b")).textContent = x[0]; d.appendChild(document.createElement("span")).textContent = x[1];
    });
    var direccion = raiz + "r/#" + hacerRespuesta({ pregunta: m.pregunta, dia: m.dia, nombre: yo, respuesta: mia, para: m.nombre });
    var texto = "Ya contesté:\n\n«" + pregunta + "»\n\nToca la liga para ver lo que puse.\n\n" + direccion;
    pon("p", "Falta un paso: " + quien + " todavía no ve la tuya.", "suave");
    boton("Mandarle la mía a " + quien, "principal", function () { mandar(texto); });
    var c = boton("Copiar el mensaje", "liga", function () { copiar(texto, c); });
    h.focus({ preventScroll: true }); window.scrollTo(0, 0);
  }

  function verInvitacion(m) {
    var quien = m.nombre || "Tu pareja";
    dibujo("juntos-despiertos"); pon("h1", quien + " te invita a Acurrucados");
    pon("p", "Lleva la cuenta de sus días y les hace una pregunta diaria a los dos." + (m.dia > 0 ? " Sus días cuentan desde el " + fechaTexto(m.dia) + "." : ""));
    if (esIPhone) {
      pon("p", "1. Baja la app. Es gratis.", "paso"); liga("Bajar Acurrucados", "principal", TIENDA);
      pon("p", "2. Regresa a esta página y toca aquí. Ya van puestos sus nombres.", "paso"); abrirEnLaApp("principal"); noSeAbrio();
    } else {
      pon("p", "La app es para iPhone, pero tú no necesitas bajar nada: cuando " + quien + " te mande su respuesta, toca la liga y contesta desde ahí.", "paso");
      boton("Avisarle que ya la vi", "principal", function () { mandar("Ya vi tu invitación. Mándame la pregunta de hoy y te contesto."); });
    }
  }

  function verApapacho(m) {
    var a = APAPACHOS[m.apapacho], quien = m.nombre || "Tu pareja";
    dibujo(a[0]).classList.add("late");
    pon("h1", quien + " " + a[2]);
    if (esIPhone) { abrirEnLaApp("principal"); noSeAbrio(); }
    pon("h2", "Mándale uno de vuelta");
    var nombre = m.para ? null : pideNombre(quien), falta = nombre ? pon("p", "", "falta") : null, r = pon("div", "", "apapachos");
    Object.keys(APAPACHOS).forEach(function (k) {
      var x = APAPACHOS[k], b = document.createElement("button"), i = document.createElement("img"); b.type = "button"; i.src = raiz + "abrir/" + x[0] + ".webp"; i.alt = ""; i.loading = "lazy";
      b.appendChild(i); b.appendChild(document.createElement("span")).textContent = x[1]; r.appendChild(b);
      b.addEventListener("click", function () {
        var yo = m.para || limpio(nombre.value, LARGO_NOMBRE); if (!yo) { falta.textContent = "Escribe tu nombre."; nombre.focus(); return; }
        var f = new Date(), dia = Date.UTC(f.getFullYear(), f.getMonth(), f.getDate()) / 864e5 + DIA_CERO;
        var c = hacerApapacho({ apapacho: +k, dia: dia, folio: 1 + Math.floor(Math.random() * 65535), nombre: yo, para: m.nombre });
        mandar(x[3] + "\n\n" + raiz + x[0] + "/#" + c);
      });
    });
  }

  function empieza() {
    limpia();
    codigo = (/^#\/?([A-Za-z0-9]+)/.exec(location.hash) || ["", ""])[1].toUpperCase();
    var m = codigo && leer(codigo);
    if (!m) {
      dibujo("a-pensando"); pon("h1", codigo ? "La liga llegó incompleta" : "Aquí se abren los mensajes de Acurrucados");
      pon("p", codigo ? "Pide que te la manden otra vez y tócala completa." : "Toca la liga que te mandó tu pareja."); liga("Conoce la app", "segundo", TIENDA);
    } else if (m === "nueva") {
      dibujo("a-pensando"); pon("h1", "Este mensaje es de una versión más nueva"); if (esIPhone) abrirEnLaApp("principal"); liga("Actualizar la app", "segundo", TIENDA);
    } else [null, verRespuesta, verInvitacion, verApapacho][m.tipo](m);
  }
  window.addEventListener("hashchange", empieza);
  empieza();
})();
