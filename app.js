/* Calendario de Adviento — lógica principal (sin dependencias) */
(function () {
  "use strict";

  // ---------- Datos ----------
  function cargarDatos() {
    const q = new URLSearchParams(location.search);
    if (q.has("borrador")) {
      try { const b = JSON.parse(localStorage.getItem("adviento-borrador")); if (b) return b; } catch (e) {}
    }
    if (window.ADVIENTO_B64) {
      const bytes = Uint8Array.from(atob(window.ADVIENTO_B64), (c) => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    }
    return window.ADVIENTO || {};
  }
  const D = cargarDatos();
  const AÑO = Number(D.año || new Date().getFullYear());
  const ZONA = D.zonaHoraria || "Europe/Madrid";
  const PARA = D.para || "ti";
  const DE = D.de || "alguien que te quiere";
  const DIAS = D.dias || {};

  // ---------- Parámetros de prueba ----------
  const params = new URLSearchParams(location.search);
  const PRUEBA = params.has("prueba");
  const FECHA_FALSA = params.get("fecha"); // AAAA-MM-DD

  // ---------- Almacenamiento seguro ----------
  const CLAVE = "adviento-" + AÑO + "-" + PARA.toLowerCase().replace(/\W+/g, "");
  const mem = {};
  function leer() {
    if (PRUEBA) return mem;
    try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { return mem; }
  }
  function guardar(obj) {
    Object.assign(mem, obj);
    if (PRUEBA) return;
    try { localStorage.setItem(CLAVE, JSON.stringify(Object.assign(leer(), obj))); } catch (e) { /* sin almacenamiento */ }
  }

  // ---------- Fechas (hora de España) ----------
  function ahoraEnZona() {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date());
    const p = {};
    parts.forEach((x) => (p[x.type] = Number(x.value)));
    if (FECHA_FALSA && /^\d{4}-\d{2}-\d{2}$/.test(FECHA_FALSA)) {
      const [y, m, d] = FECHA_FALSA.split("-").map(Number);
      Object.assign(p, { year: y, month: m, day: d });
    }
    return { y: p.year, m: p.month, d: p.day, h: p.hour, min: p.minute };
  }
  // Número de "día de diciembre" actual: <1 antes del 1 de diciembre, >24 pasada Nochebuena
  function diaActual() {
    const n = ahoraEnZona();
    if (n.y < AÑO) return -999;
    if (n.y > AÑO) return 999;
    if (n.m < 12) {
      const hoy = Date.UTC(n.y, n.m - 1, n.d);
      const uno = Date.UTC(AÑO, 11, 1);
      return 1 - Math.round((uno - hoy) / 86400000); // 0 = 30 nov, -1 = 29 nov...
    }
    return n.d;
  }
  function desbloqueado(dia) { return PRUEBA || diaActual() >= dia; }

  // ---------- Utilidades DOM ----------
  const $ = (s) => document.querySelector(s);
  function el(tag, attrs, hijos) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      if (k === "class") e.className = attrs[k];
      else if (k === "text") e.textContent = attrs[k];
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== undefined && attrs[k] !== null && attrs[k] !== false) e.setAttribute(k, attrs[k]);
    }
    (hijos || []).forEach((h) => h && e.append(h));
    return e;
  }
  // append ignorando null/undefined
  function put(padre) { for (let i = 1; i < arguments.length; i++) if (arguments[i]) padre.append(arguments[i]); return padre; }
  function svg(path, vb) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", vb || "0 0 24 24");
    s.innerHTML = path;
    return s;
  }
  const ICONOS = {
    candado: '<path d="M12 1a5 5 0 0 0-5 5v4H5v13h14V10h-2V6a5 5 0 0 0-5-5zm-3 9V6a3 3 0 0 1 6 0v4z"/>',
    play: '<path d="M6 4l15 8-15 8z"/>',
    pausa: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
    carta: '<rect x="2" y="5" width="20" height="14" rx="2" fill="none" stroke="#8c1023" stroke-width="1.8"/><path d="M2.5 6l9.5 7 9.5-7" fill="none" stroke="#8c1023" stroke-width="1.8"/><path d="M12 15.5c-1.5-1.3-3-2.3-3-3.6 0-.9.7-1.5 1.5-1.5.6 0 1.1.3 1.5.8.4-.5.9-.8 1.5-.8.8 0 1.5.6 1.5 1.5 0 1.3-1.5 2.3-3 3.6z" fill="#c62a40"/>',
    voz: '<g fill="#b3192e"><rect x="2" y="10" width="2" height="4" rx="1"/><rect x="6" y="7" width="2" height="10" rx="1"/><rect x="10" y="3" width="2" height="18" rx="1"/><rect x="14" y="6" width="2" height="12" rx="1"/><rect x="18" y="9" width="2" height="6" rx="1"/></g>',
    vale: '<path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z" fill="#f4ece0"/><path d="M9 7v10" stroke="#b3192e" stroke-width="1.5" stroke-dasharray="2 2"/>',
    cancion: '<path d="M9 18V5l12-2v13" fill="none" stroke="#fff" stroke-width="2"/><circle cx="6" cy="18" r="3" fill="#fff"/><circle cx="18" cy="16" r="3" fill="#fff"/>',
    texto: '<path d="M12 21s-7-4.6-9.3-9C1 8.6 3 5 6.5 5c2 0 3.5 1.2 5.5 3.2C14 6.2 15.5 5 17.5 5 21 5 23 8.6 21.3 12 19 16.4 12 21 12 21z" fill="#e2b65c"/>',
  };

  const MESES = "diciembre";

  // ---------- Disposición (bento) ----------
  // [día, tamaño]  n = normal, a = ancha (2x1), t = alta (1x2), g = grande (2x2)
  const DISPOSICION = [
    [1, "t"], [7, "n"], [15, "n"], [24, "g"], [22, "n"], [10, "n"], [9, "a"], [4, "n"],
    [13, "t"], [20, "n"], [18, "n"], [2, "n"], [11, "a"], [5, "n"], [16, "n"], [23, "n"],
    [3, "t"], [8, "a"], [14, "n"], [12, "n"], [21, "a"], [6, "t"], [19, "n"], [17, "a"],
  ];
  const CLASE_TAM = { n: "", a: "caja--ancha", t: "caja--alta", g: "caja--grande" };

  // ---------- Contenido ----------
  function contenidoDe(dia) {
    return DIAS[dia] || DIAS[String(dia)] || { tipo: "texto", titulo: "Una sorpresa", texto: "Esta puerta guarda un secreto… pregúntame en persona 😉" };
  }
  function fotosDe(c) {
    if (Array.isArray(c.fotos)) return c.fotos.map((f) => (typeof f === "string" ? { src: f } : f));
    if (c.src && c.tipo === "foto") return [{ src: c.src, pie: c.pie }];
    return [];
  }
  function idYoutube(v) {
    if (!v) return null;
    const m = String(v).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
    return m ? m[1] : /^[\w-]{11}$/.test(v) ? v : null;
  }
  function urlSpotify(v) {
    const m = String(v || "").match(/open\.spotify\.com\/(?:intl-\w+\/)?(track|album|playlist|episode)\/(\w+)/);
    return m ? "https://open.spotify.com/embed/" + m[1] + "/" + m[2] + "?utm_source=generator&theme=0" : null;
  }

  // ---------- Barra superior ----------
  function pintarBarra() {
    const d = diaActual();
    const b = $("#barra");
    if (PRUEBA) { b.innerHTML = "<b>Modo prueba</b> · todas las puertas abiertas, no se guarda nada"; return; }
    if (d < 1) {
      const faltan = 1 - d;
      b.innerHTML = "La primera puerta se abre en <b>" + faltan + (faltan === 1 ? " día" : " días") + "</b>";
    } else if (d <= 24) {
      b.innerHTML = d === 24 ? "Hoy es Nochebuena: <b>¡el gran final!</b> ✨" : "Hoy se abre la <b>puerta " + d + "</b> 🎁";
    } else {
      b.innerHTML = "<b>¡Feliz Navidad!</b> Todas tus puertas siguen aquí 🎄";
    }
  }

  // ---------- Rejilla ----------
  const cajas = {};
  function pintarRejilla() {
    const rej = $("#rejilla");
    rej.innerHTML = "";
    DISPOSICION.forEach(([dia, tam]) => {
      const caja = el("button", { class: "caja " + CLASE_TAM[tam], "data-dia": dia, "aria-label": "Puerta " + dia, onclick: () => tocar(dia) });
      cajas[dia] = caja;
      rej.append(caja);
      actualizarCaja(dia);
    });
    actualizarAyuda();
  }

  function actualizarCaja(dia) {
    const caja = cajas[dia];
    const estado = leer();
    const abierta = (estado.abiertas || []).includes(dia) && desbloqueado(dia);
    const hoy = !PRUEBA && diaActual() === dia;
    caja.classList.toggle("caja--abierta", abierta);
    caja.classList.toggle("caja--hoy", hoy && !abierta);
    caja.classList.toggle("caja--disponible", desbloqueado(dia) && !abierta);
    caja.innerHTML = "";
    if (abierta) {
      caja.append(miniatura(dia), el("span", { class: "caja__num", text: dia }));
      caja.setAttribute("aria-label", "Puerta " + dia + ", abierta");
    } else {
      caja.append(el("span", { class: "caja__cinta" }));
      if (dia === 24) caja.append(el("span", { class: "caja__etiqueta", text: "El gran final" }));
      caja.append(el("span", { class: "caja__num", text: dia }));
      if (!desbloqueado(dia)) {
        const cand = el("span", { class: "caja__candado" }, [svg(ICONOS.candado)]);
        caja.append(cand);
        caja.setAttribute("aria-label", "Puerta " + dia + ", se abre el " + dia + " de diciembre");
      } else {
        caja.setAttribute("aria-label", "Puerta " + dia + ", lista para abrir");
      }
    }
  }

  function miniatura(dia) {
    const c = contenidoDe(dia);
    const tipo = c.tipo || "texto";
    const mini = el("span", { class: "caja__mini caja__mini--" + tipo });
    const fotos = fotosDe(c);
    if (tipo === "foto" && fotos.length) {
      mini.append(el("img", { src: fotos[0].src, alt: "", loading: "lazy" }));
    } else if (tipo === "video") {
      const yt = idYoutube(c.youtube);
      if (c.portada) mini.append(el("img", { src: c.portada, alt: "" }));
      else if (yt) mini.append(el("img", { src: "https://i.ytimg.com/vi/" + yt + "/hqdefault.jpg", alt: "" }));
      else if (c.src) mini.append(el("video", { src: c.src + "#t=0.5", muted: "", preload: "metadata", playsinline: "" }));
      mini.append(el("span", { class: "play" }, [svg(ICONOS.play)]));
    } else {
      mini.append(svg(ICONOS[tipo] || ICONOS.texto));
    }
    return mini;
  }

  function actualizarAyuda() {
    const d = diaActual();
    const estado = leer();
    const abiertas = estado.abiertas || [];
    const ayuda = $("#ayuda");
    if (PRUEBA) ayuda.textContent = "Modo prueba: toca cualquier caja";
    else if (d < 1) ayuda.textContent = "Las puertas se irán abriendo una cada mañana de diciembre";
    else if (d >= 24 && !abiertas.includes(24)) ayuda.textContent = "Toca el regalo dorado: es el gran final";
    else if (d <= 24 && !abiertas.includes(d)) ayuda.textContent = "Toca la caja de hoy para ver lo que hay dentro";
    else if (d < 24) ayuda.textContent = "Mañana te espera otra sorpresa ❤️‍🩹";
    else ayuda.textContent = "Puedes volver a abrir cualquier puerta cuando quieras";
    $("#verTodo").hidden = !(abiertas.includes(24) && desbloqueado(24));
  }

  // ---------- Interacción ----------
  function tocar(dia) {
    const caja = cajas[dia];
    if (!desbloqueado(dia)) {
      caja.classList.remove("temblar");
      void caja.offsetWidth;
      caja.classList.add("temblar");
      if (navigator.vibrate) navigator.vibrate(60);
      avisar(mensajeCerrada(dia));
      return;
    }
    const estado = leer();
    const abiertas = estado.abiertas || [];
    if (abiertas.includes(dia)) { abrirHoja(dia); return; }
    caja.classList.add("abriendo");
    setTimeout(() => {
      guardar({ abiertas: abiertas.concat(dia) });
      caja.classList.remove("abriendo");
      actualizarCaja(dia);
      actualizarAyuda();
      abrirHoja(dia, true);
    }, 520);
  }

  function mensajeCerrada(dia) {
    const d = diaActual();
    const faltan = dia - d;
    if (faltan === 1 && d >= 0) {
      const n = ahoraEnZona();
      const minutos = (24 - n.h) * 60 - n.min;
      const h = Math.floor(minutos / 60), m = minutos % 60;
      return "¡Ya casi! Se abre en " + (h ? h + " h " : "") + m + " min ⏳";
    }
    const frases = ["Paciencia…", "¡Sin hacer trampas!", "Todavía no 🙈", "Aún es pronto…"];
    return frases[dia % frases.length] + " Se abre el " + dia + " de " + MESES;
  }

  let avisoT;
  function avisar(txt) {
    const a = $("#aviso");
    a.textContent = txt;
    a.classList.add("visible");
    clearTimeout(avisoT);
    avisoT = setTimeout(() => a.classList.remove("visible"), 2600);
  }

  // ---------- Hoja con el contenido ----------
  function abrirHoja(dia, recienAbierta) {
    const c = contenidoDe(dia);
    $("#hojaDia").textContent = dia === 24 ? "24 de diciembre · El gran final" : dia + " de diciembre";
    $("#hojaTitulo").textContent = c.titulo || tituloPorDefecto(c.tipo);
    const cont = $("#hojaContenido");
    cont.innerHTML = "";
    renderContenido(c, cont, dia);
    if (dia === 24) {
      const todas = [];
      for (let i = 1; i <= 24; i++) fotosDe(contenidoDe(i)).forEach((f) => todas.push(f.src));
      if (todas.length) {
        put(cont, el("p", { class: "collage__titulo", text: "Todos nuestros momentos" }));
        const col = el("div", { class: "collage" });
        todas.forEach((src, i) => { const im = el("img", { src, alt: "", loading: "lazy" }); im.style.animationDelay = i * 0.08 + "s"; col.append(im); });
        put(cont, col);
      }
      setTimeout(() => confeti(recienAbierta ? 300 : 150), 250);
    } else if (recienAbierta) {
      setTimeout(() => confeti(70), 200);
    }
    const hoja = $("#hoja");
    hoja.hidden = false;
    hoja.classList.remove("cerrando");
    document.body.style.overflow = "hidden";
    $(".hoja__panel").scrollTop = 0;
    $(".hoja__cerrar").focus({ preventScroll: true });
  }

  function cerrarHoja() {
    const hoja = $("#hoja");
    if (hoja.hidden) return;
    hoja.querySelectorAll("audio, video").forEach((m) => m.pause());
    hoja.classList.add("cerrando");
    setTimeout(() => {
      hoja.hidden = true;
      $("#hojaContenido").innerHTML = ""; // detiene iframes
      document.body.style.overflow = "";
    }, 280);
  }

  function tituloPorDefecto(tipo) {
    return ({ carta: "Una carta para ti", foto: "Un recuerdo", voz: "Escúchame", video: "Dale al play", vale: "Un vale para ti", cancion: "Nuestra canción" })[tipo] || "Para ti";
  }

  function renderContenido(c, cont, dia) {
    const tipo = c.tipo || "texto";
    const texto = c.texto ? el("p", { class: "texto", text: c.texto }) : null;

    if (tipo === "carta") {
      const carta = el("div", { class: "carta", text: c.texto || "" });
      carta.append(el("span", { class: "carta__firma", text: c.firma || "— " + DE }));
      put(cont, carta);
      return;
    }
    if (tipo === "foto") {
      const f = el("div", { class: "fotos" });
      fotosDe(c).forEach((foto) => f.append(el("figure", { class: "polaroid" }, [
        el("img", { src: foto.src, alt: foto.pie || "Foto" }),
        foto.pie ? el("figcaption", { text: foto.pie }) : null,
      ])));
      put(cont, f, texto);
      return;
    }
    if (tipo === "voz") { put(cont, reproductorVoz(c.src), texto); return; }
    if (tipo === "video") {
      const yt = idYoutube(c.youtube);
      if (yt) put(cont, el("div", { class: "marco" }, [el("iframe", { src: "https://www.youtube-nocookie.com/embed/" + yt + "?rel=0&playsinline=1", allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowfullscreen: "", title: "Vídeo" })]));
      else if (c.src) put(cont, el("video", { class: "medio", src: c.src, controls: "", playsinline: "", preload: "metadata", poster: c.portada }));
      put(cont, texto);
      return;
    }
    if (tipo === "vale") {
      const estado = leer();
      const canjeados = estado.canjeados || [];
      const vale = el("div", { class: "vale" + (canjeados.includes(dia) ? " canjeado" : "") }, [
        el("div", { class: "vale__cuerpo" }, [
          el("p", { class: "vale__mini", text: "Vale por" }),
          el("p", { class: "vale__titulo", text: c.vale || c.titulo || "Un deseo" }),
          c.condiciones ? el("p", { class: "vale__cond", text: c.condiciones }) : null,
        ]),
        el("div", { class: "vale__talon", text: "Nº " + String(dia).padStart(2, "0") }),
      ]);
      put(cont, vale, texto);
      if (!canjeados.includes(dia)) {
        const btn = el("button", { class: "boton vale__canjear", text: "Canjear ahora", onclick: () => {
          guardar({ canjeados: (leer().canjeados || []).concat(dia) });
          vale.classList.add("canjeado");
          btn.remove();
          avisar("¡Vale canjeado! Enséñaselo a " + DE + " 😘");
          confeti(60);
        } });
        put(cont, btn);
      }
      return;
    }
    if (tipo === "cancion") {
      const sp = urlSpotify(c.spotify);
      if (sp) put(cont, el("iframe", { class: "spotify", src: sp, allow: "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture", loading: "lazy", title: "Spotify" }));
      else if (idYoutube(c.youtube)) put(cont, el("div", { class: "marco" }, [el("iframe", { src: "https://www.youtube-nocookie.com/embed/" + idYoutube(c.youtube), allow: "autoplay; encrypted-media", allowfullscreen: "", title: "Canción" })]));
      else if (c.src) put(cont, reproductorVoz(c.src));
      put(cont, texto);
      return;
    }
    put(cont, texto || el("p", { class: "texto", text: "💛" }));
  }

  function reproductorVoz(src) {
    const audio = el("audio", { src, preload: "metadata" });
    const icono = svg(ICONOS.play);
    const boton = el("button", { class: "voz__boton", "aria-label": "Reproducir" }, [icono]);
    const ondas = el("div", { class: "voz__ondas" });
    const N = 34;
    const barras = [];
    for (let i = 0; i < N; i++) {
      const h = 20 + Math.abs(Math.sin(i * 1.7) * 60 + Math.sin(i * 0.6) * 20);
      const s = el("span");
      s.style.height = Math.min(100, h) + "%";
      barras.push(s); ondas.append(s);
    }
    const tiempo = el("span", { class: "voz__tiempo", text: "0:00" });
    const fmt = (t) => (isFinite(t) ? Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0") : "0:00");
    audio.addEventListener("loadedmetadata", () => (tiempo.textContent = fmt(audio.duration)));
    audio.addEventListener("timeupdate", () => {
      const p = audio.duration ? audio.currentTime / audio.duration : 0;
      barras.forEach((b, i) => b.classList.toggle("on", i / N <= p));
      tiempo.textContent = fmt(audio.currentTime);
    });
    const ponerIcono = (play) => { icono.innerHTML = play ? ICONOS.play : ICONOS.pausa; };
    audio.addEventListener("play", () => ponerIcono(false));
    audio.addEventListener("pause", () => ponerIcono(true));
    audio.addEventListener("ended", () => { ponerIcono(true); barras.forEach((b) => b.classList.remove("on")); tiempo.textContent = fmt(audio.duration); });
    boton.addEventListener("click", () => (audio.paused ? audio.play() : audio.pause()));
    ondas.addEventListener("click", (e) => {
      const r = ondas.getBoundingClientRect();
      if (audio.duration) audio.currentTime = ((e.clientX - r.left) / r.width) * audio.duration;
    });
    return el("div", { class: "voz" }, [boton, ondas, tiempo, audio]);
  }

  // ---------- Recuerdo final ----------
  function abrirRecuerdo() {
    const r = $("#recuerdoContenido");
    r.innerHTML = "";
    r.append(
      el("h1", {}, [document.createTextNode("Nuestro Adviento")]),
      el("p", { class: "recuerdo__sub", text: "Para " + PARA + ", de parte de " + DE + " · Diciembre " + AÑO })
    );
    for (let dia = 1; dia <= 24; dia++) {
      const c = contenidoDe(dia);
      const box = el("div", { class: "contenido" });
      if (c.tipo === "foto") fotosDe(c).forEach((f) => put(box, el("img", { src: f.src, alt: f.pie || "" }), f.pie ? el("p", { class: "texto", text: f.pie }) : null));
      else if (c.tipo === "carta") put(box, el("div", { class: "carta", text: c.texto || "" }));
      else if (c.tipo === "vale") put(box, el("p", { class: "texto", text: "🎟️ Vale por: " + (c.vale || c.titulo || "") + (c.condiciones ? " (" + c.condiciones + ")" : "") }));
      else if (c.tipo === "voz") put(box, el("p", { class: "texto", text: "🎙️ Una nota de voz" }));
      else if (c.tipo === "video") put(box, el("p", { class: "texto", text: "🎬 Un vídeo" }));
      else if (c.tipo === "cancion") put(box, el("p", { class: "texto", text: "🎵 Nuestra canción" + (c.spotify ? ": " + c.spotify : "") }));
      if (c.texto && c.tipo !== "carta") put(box, el("p", { class: "texto", text: c.texto }));
      r.append(el("div", { class: "recuerdo__dia" }, [
        el("h3", {}, [el("span", { text: dia + " dic" }), document.createTextNode(c.titulo || tituloPorDefecto(c.tipo))]),
        box,
      ]));
    }
    $("#calendario").hidden = true;
    $("#recuerdo").hidden = false;
    scrollTo(0, 0);
  }

  // ---------- Nieve ----------
  function nieve() {
    const cv = $("#nieve"), ctx = cv.getContext("2d");
    let W, H, copos;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    function tam() {
      W = cv.width = innerWidth * dpr; H = cv.height = innerHeight * dpr;
      copos = Array.from({ length: Math.round(innerWidth / 9) }, () => ({
        x: Math.random() * W, y: Math.random() * H, r: (Math.random() * 1.8 + 0.6) * dpr,
        v: (Math.random() * 0.4 + 0.2) * dpr, f: Math.random() * Math.PI * 2,
      }));
    }
    tam(); addEventListener("resize", tam);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    (function frame() {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "rgba(255,248,235,.8)";
      copos.forEach((c) => {
        c.y += c.v; c.f += 0.01; c.x += Math.sin(c.f) * 0.3 * dpr;
        if (c.y > H) { c.y = -5; c.x = Math.random() * W; }
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
      });
      requestAnimationFrame(frame);
    })();
  }

  // ---------- Confeti ----------
  const piezas = [];
  let confetiActivo = false;
  function confeti(n) {
    const cv = $("#confeti"), ctx = cv.getContext("2d");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    const colores = ["#e2b65c", "#f6dc9b", "#b3192e", "#f4ece0", "#2f7d4a", "#ff8fa3"];
    for (let i = 0; i < n; i++) {
      piezas.push({
        x: cv.width / 2 + (Math.random() - 0.5) * cv.width * 0.3, y: cv.height * 0.55,
        vx: (Math.random() - 0.5) * 16 * dpr, vy: -(Math.random() * 16 + 8) * dpr,
        w: (Math.random() * 6 + 5) * dpr, h: (Math.random() * 8 + 6) * dpr,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
        c: colores[(Math.random() * colores.length) | 0], vida: 0,
      });
    }
    if (confetiActivo) return;
    confetiActivo = true;
    (function frame() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (let i = piezas.length - 1; i >= 0; i--) {
        const p = piezas[i];
        p.vy += 0.35 * dpr; p.vx *= 0.985; p.vy *= 0.985;
        p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.vida++;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.vida * 0.1)));
        ctx.restore();
        if (p.y > cv.height + 40 || p.vida > 400) piezas.splice(i, 1);
      }
      if (piezas.length) requestAnimationFrame(frame);
      else { confetiActivo = false; ctx.clearRect(0, 0, cv.width, cv.height); }
    })();
  }

  // ---------- Intro ----------
  function mostrarCalendario() {
    $("#intro").hidden = true;
    $("#calendario").hidden = false;
    pintarRejilla();
  }
  function abrirRegalo() {
    $("#regalo").classList.add("abierto");
    $("#intro").classList.add("saliendo");
    if (navigator.vibrate) navigator.vibrate([30, 40, 30]);
    setTimeout(() => confeti(120), 350);
    guardar({ introVista: true });
    setTimeout(mostrarCalendario, 1200);
  }

  // ---------- Inicio ----------
  function iniciar() {
    document.title = "Un regalo para " + PARA + " 🎁";
    ["#introPara", "#calPara"].forEach((s) => ($(s).textContent = PARA));
    ["#introDe", "#pieDe"].forEach((s) => ($(s).textContent = DE));
    pintarBarra();
    nieve();

    $("#abrirRegalo").addEventListener("click", abrirRegalo);
    $("#regalo").addEventListener("click", abrirRegalo);
    document.querySelectorAll("[data-cerrar]").forEach((b) => b.addEventListener("click", cerrarHoja));
    addEventListener("keydown", (e) => e.key === "Escape" && cerrarHoja());
    $("#verTodo").addEventListener("click", abrirRecuerdo);
    $("#cerrarRecuerdo").addEventListener("click", () => { $("#recuerdo").hidden = true; $("#calendario").hidden = false; });
    $("#imprimir").addEventListener("click", () => print());

    if (leer().introVista && !params.has("regalo")) mostrarCalendario();
    else $("#intro").hidden = false;

    // Si se deja abierta la web, refrescar al cambiar el día
    let ultimo = diaActual();
    setInterval(() => {
      const d = diaActual();
      if (d !== ultimo) { ultimo = d; pintarBarra(); if (!$("#calendario").hidden) pintarRejilla(); }
    }, 60000);
  }

  iniciar();
})();
