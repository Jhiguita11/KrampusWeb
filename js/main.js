/* =========================================================
   KRAMPUS · Landing "Has sido elegido"
   ========================================================= */

/* ⚠ CONFIGURACIÓN: cambia estos datos antes de publicar */
const CONFIG = {
  producto: "Krampus Bag",
  precio: 220000,                 // precio de pre-venta en pesos colombianos (COP)
  correo: "contact@thekrampusbag.com", // aquí llegan los comprobantes
  envio: "enviar-comprobante.php",    // script PHP del hosting (SiteGround) que envía el correo
  cervezas: 1,                    // la bolsa trae una cerveza
};

const $ = (s) => document.querySelector(s);
const body = document.body;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const precioTexto = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
}).format(CONFIG.precio);

$("#year").textContent = new Date().getFullYear();

/* ---------- Mano de Krampus (Img/mano-krampus.png, 2172×724) ---------- */
/* El brazo entra por la izquierda materializándose desde el humo, con el asa de la bolsa en el puño.
   La baja con cuidado, la suelta y ahí mismo se esfuma.
   Encima de la foto se dibuja (en coordenadas de la imagen) el pelo del antebrazo, calculado
   sobre la silueta real del PNG, y un grillete oxidado con una cadena rota en la muñeca. */
// En celulares el humo se hace solo con opacidad (el filtro de distorsión se recalcula en cada cuadro y traba la animación)
const ligero = matchMedia("(max-width: 700px), (pointer: coarse)").matches;
const handAnim = (function hand() {
  const el = $("#hand");
  const img = el.querySelector(".hand-img");
  const extras = el.querySelector(".hand-extras");
  const disp = $("#esfumarDisp");
  const idx = $("#handIndex");     // copia del índice, por encima del asa
  const front = $("#frontLayer");  // copia del asa, por encima de los otros dedos
  // la mano y la copia del índice se esfuman juntas
  // (la copia del índice va sin sombras: su sombra caería sobre la propia mano y marcaría el recorte)
  const noShadow = (v) => v.replace(/drop-shadow\((?:[^()]|\([^()]*\))*\)/g, "");
  const css = (k, v) => { el.style[k] = v; if (idx) idx.style[k] = k === "filter" ? noShadow(v) : v; };
  let seed = 23;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const F = (n) => Math.round(n * 10) / 10;
  const P = (x, y) => `${F(x)},${F(y)}`;
  const norm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

  const loaded = img.decode ? img.decode() : new Promise((r, j) => { if (img.complete) r(); else { img.onload = r; img.onerror = j; } });
  const ready = loaded.then(() => { try { decorate(); } catch (e) { console.warn("Adornos de la mano:", e); } }).catch(() => {});

  /* Bordes de la silueta: para cada x de la imagen, el primer y el último píxel opaco */
  function edges() {
    const W = 543, H = 181, c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, W, H);
    const a = ctx.getImageData(0, 0, W, H).data, sx = 2172 / W, sy = 724 / H;
    return (X) => {
      const x = Math.max(0, Math.min(W - 1, Math.round(X / sx)));
      let t = -1, b = -1;
      for (let y = 0; y < H; y++) if (a[(y * W + x) * 4 + 3] > 110) { if (t < 0) t = y; b = y; }
      return t < 0 ? null : [t * sy, (b + 1) * sy];
    };
  }

  /* Mechón afilado desde (x,y) en dirección (dx,dy), con curva lateral */
  const furFills = ["#2a1810", "#342016", "#3e271b", "#4a2f21", "#553726"]; // el café oscuro del borde de la foto
  function lock(x, y, [dx, dy], len, w, hl = true) {
    const px = -dy, py = dx, bend = (rnd() - 0.5) * len * 0.9; // mechones curvos, no tiesos
    const tx = x + dx * len + px * bend, ty = y + dy * len + py * bend;
    const mx = x + dx * len * 0.55 + px * bend * 0.6, my = y + dy * len * 0.55 + py * bend * 0.6;
    const fill = furFills[Math.floor(rnd() * furFills.length)];
    let s = `<path fill="${fill}" d="M${P(x - px * w, y - py * w)} Q${P(mx - px * w * 0.5, my - py * w * 0.5)} ${P(tx, ty)} Q${P(mx + px * w * 0.5, my + py * w * 0.5)} ${P(x + px * w, y + py * w)} Z"/>`;
    if (hl && rnd() < 0.5) s += `<path class="fur-hl" d="M${P(x, y)} Q${P(mx, my)} ${P(x + dx * len * 0.85 + px * bend * 0.8, y + dy * len * 0.85 + py * bend * 0.8)}"/>`;
    return s;
  }

  function chain(x, y, links) {
    let s = "";
    for (let i = 0; i < links; i++) {
      const cy = y + 30 + i * 52, last = i === links - 1;
      if (i % 2 === 0) {
        s += last
          ? `<path class="link" d="M${x - 9},${cy - 34} A22,34 0 1,0 ${x + 20},${cy + 13}"/><path class="link-hl" d="M${x - 9},${cy - 34} A22,34 0 1,0 ${x + 20},${cy + 13}"/>`
          : `<ellipse class="link" cx="${x}" cy="${cy}" rx="22" ry="34"/><ellipse class="link-hl" cx="${x}" cy="${cy}" rx="22" ry="34"/>`;
      } else {
        s += `<rect class="link-side" x="${x - 7}" y="${cy - 40}" width="14" height="80" rx="7"/>`;
      }
      for (let k = 0; k < 3; k++) {
        const ang = rnd() * Math.PI * 2, rx = i % 2 === 0 ? 22 : 4, ry = i % 2 === 0 ? 34 : 32;
        s += `<circle class="rust-speck${rnd() < 0.5 ? " dark" : ""}" cx="${F(x + Math.cos(ang) * rx)}" cy="${F(cy + Math.sin(ang) * ry)}" r="${F(3 + rnd() * 4)}"/>`;
      }
    }
    return `<g class="chain">${s}</g>`;
  }

  function decorate() {
    const edge = edges();
    let fur = "";
    // Pelo del antebrazo (el brazo llega desde la izquierda; la muñeca está en x≈1040):
    // mechones largos por los bordes, peinados hacia el codo, más cortos junto a la muñeca
    let furIn = ""; // capa de encima del brazo (semitransparente: da volumen sin tapar la foto)
    const paso = ligero ? 2 : 1;
    for (let X = 0; X < 1000; X += (2.5 + rnd() * 2) * paso) {
      const e = edge(X);
      if (!e) continue;
      const [top, bot] = e;
      const grow = Math.min(1, (1000 - X) / 200);
      // borde de arriba: una capa corta pegada al brazo y otra larga que sobresale
      fur += lock(X, top + 16, norm(-1.3 + (rnd() - 0.5) * 0.6, -1), (32 + rnd() * 45) * grow + 10, 3 + rnd() * 2);
      fur += lock(X + rnd() * 4, top + 8, norm(-1.1 + (rnd() - 0.5) * 0.7, -1), (75 + rnd() * 90) * grow + 12, 2.5 + rnd() * 2.5);
      fur += lock(X + rnd() * 4, top + 24, norm(-1.4 + (rnd() - 0.5) * 0.5, -0.8), (48 + rnd() * 65) * grow + 10, 3 + rnd() * 2, false);
      // borde de abajo: mechones largos que cuelgan, también en dos capas
      fur += lock(X, bot - 16, norm(-0.6 + (rnd() - 0.5) * 0.5, 1), (48 + rnd() * 60) * grow + 12, 3 + rnd() * 2.5);
      fur += lock(X + rnd() * 4, bot - 8, norm(-0.45 + (rnd() - 0.5) * 0.6, 1), (95 + rnd() * 135) * grow + 14, 2.5 + rnd() * 3);
      fur += lock(X + rnd() * 4, bot - 26, norm(-0.8 + (rnd() - 0.5) * 0.5, 0.9), (65 + rnd() * 90) * grow + 12, 3 + rnd() * 2.5, false);
      // encima del brazo: mechones largos peinados hacia el codo
      for (let k = 0; k < (ligero ? 3 : 5); k++) {
        const y = top + 20 + rnd() * Math.max(1, bot - top - 40);
        furIn += lock(X + rnd() * 6, y, norm(-1, (rnd() - 0.5) * 0.5), (70 + rnd() * 85) * grow + 12, 2.5 + rnd() * 2.5, k < 1);
      }
    }
    // Pelos sueltos pasado el grillete, cada vez más escasos hacia el puño
    for (let X = 1090; X < 1270; X += 5 + rnd() * 7) {
      const e = edge(X);
      if (!e) continue;
      const [top, bot] = e;
      const dens = 1 - (X - 1090) / 180; // 1 junto al grillete … 0 en el puño
      if (rnd() > 0.2 + dens * 0.7) continue;
      fur += lock(X, top + 6, norm(-0.8 + (rnd() - 0.5) * 0.6, -1), 18 + rnd() * 40 * (0.4 + dens), 1.8 + rnd() * 1.8);
      if (rnd() < 0.5) fur += lock(X, bot - 6, norm(-0.3 + (rnd() - 0.5) * 0.4, 1), 20 + rnd() * 40 * (0.4 + dens), 1.8 + rnd() * 1.8);
    }

    // Grillete en la muñeca (x 990–1086) y cadena rota colgando
    const a = edge(990) || [220, 565], b = edge(1086) || [220, 565];
    const top = Math.min(a[0], b[0]) - 22, bot = Math.max(a[1], b[1]) + 22, mid = (top + bot) / 2;
    const band = `M990,${F(top)} Q1034,${F(mid)} 990,${F(bot)} L1086,${F(bot)} Q1130,${F(mid)} 1086,${F(top)} Z`;
    let shackle =
      `<path class="iron" d="${band}"/>` +
      `<path fill="url(#manoSombraHierro)" d="${band}"/>` +
      `<path class="iron-hl" d="M1004,${F(top + 12)} Q1046,${F(mid)} 1004,${F(bot - 12)}"/>` +
      `<path class="iron-hl" d="M1072,${F(top + 14)} Q1114,${F(mid)} 1072,${F(bot - 14)}" opacity=".5"/>` +
      `<path class="iron-rust" d="M1000,${F(top + 30)} q6,40 -2,80 M1040,${F(mid + 20)} q4,50 -6,90 M1010,${F(mid - 60)} q5,30 -1,60"/>`;
    for (let i = 0; i < 5; i++) {
      const y = top + 28 + (i * (bot - top - 56)) / 4;
      shackle += `<circle class="rivet" cx="${F(1038 + Math.sin(((y - top) / (bot - top)) * Math.PI) * 21)}" cy="${F(y)}" r="10"/>`;
    }
    for (let i = 0; i < 26; i++) {
      const y = top + 8 + rnd() * (bot - top - 16), x = 994 + rnd() * 92;
      shackle += `<circle class="rust-speck${rnd() < 0.5 ? " dark" : ""}" cx="${F(x)}" cy="${F(y)}" r="${F(2 + rnd() * 5)}"/>`;
    }
    const ring = `<ellipse class="link" cx="1038" cy="${F(bot + 4)}" rx="24" ry="16"/><ellipse class="link-hl" cx="1038" cy="${F(bot + 4)}" rx="24" ry="16"/>`;

    extras.innerHTML =
      `<defs><linearGradient id="manoHierro" x1="0" y1="0" x2="1" y2="0">` +
      `<stop offset="0" stop-color="#7a5236"/><stop offset=".5" stop-color="#3d2618"/><stop offset="1" stop-color="#1a0e08"/></linearGradient>` +
      `<linearGradient id="manoSombraHierro" x1="0" y1="0" x2="0" y2="1">` +
      `<stop offset="0" stop-color="#000" stop-opacity=".7"/><stop offset=".3" stop-color="#000" stop-opacity="0"/>` +
      `<stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".75"/></linearGradient></defs>` +
      `<g class="fur-in">${furIn}</g><g class="fur">${fur}</g>` + shackle;
    const cadena = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    cadena.setAttribute("class", "hand-extras hand-chain");
    cadena.setAttribute("viewBox", "0 0 2172 1158");
    cadena.setAttribute("preserveAspectRatio", "xMinYMin meet");
    cadena.setAttribute("aria-hidden", "true");
    cadena.style.transformOrigin = `${((1038 / 2172) * 100).toFixed(2)}% ${(((bot + 4) / 1158) * 100).toFixed(2)}%`;
    cadena.innerHTML = chain(1038, F(bot + 4), 7) + ring;
    extras.after(cadena);
  }

  /* Efecto de humo: e = 0 (nítida) … 1 (deshecha en humo) */
  function smokeFx(e) {
    if (ligero) return;
    if (disp) disp.setAttribute("scale", (e * 140).toFixed(1));
    css("filter",
      `url(#esfumar) blur(${(e * 6).toFixed(2)}px) grayscale(${e.toFixed(2)}) brightness(${(1 - e * 0.45).toFixed(2)}) ` +
      `drop-shadow(0 18px 24px rgba(0,0,0,${(0.75 * (1 - e)).toFixed(2)})) ` +
      `drop-shadow(0 8px 20px rgba(163,25,27,${(0.42 * (1 - e)).toFixed(2)}))`);
  }
  function animate(dur, fn, done) {
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      fn(p * p * (3 - 2 * p), p);
      if (p < 1) requestAnimationFrame(step);
      else if (done) done();
    };
    requestAnimationFrame(step);
  }

  // Aparece desde el humo mientras entra, dejando una estela oscura
  function materialize() {
    if (reduceMotion) return;
    smokeFx(1);
    css("opacity", "0.15");
    puffs("trail", 22, 2.0);
    animate(1700, (e) => {
      smokeFx(1 - e);
      css("opacity", (0.15 + e * 0.85).toFixed(3));
    }, () => { css("filter", ""); css("opacity", ""); });
  }

  // Baja la bolsa con cuidado
  function place() { body.classList.add("place"); }

  function vanish() {
    el.classList.add("vanishing");
    if (reduceMotion || !disp) {
      css("opacity", "0");
      if (front) front.hidden = true;
      return;
    }
    puffs("puff", 26, 0.6);
    animate(1500, (e, p) => {
      smokeFx(e);
      css("opacity", (1 - Math.max(0, (p - 0.25) / 0.75)).toFixed(3));
    }, () => { css("visibility", "hidden"); if (front) front.hidden = true; });
  }

  // Volutas de humo y brasas sobre la mano
  function puffs(kind, n, spread) {
    const wrap = $("#smoke");
    if (!wrap) return;
    let html = "";
    for (let i = 0; i < n; i++) {
      const trail = kind === "trail";
      const x = trail ? 5 + Math.random() * 50 : 45 + Math.random() * 45; // estela detrás del brazo (izquierda), humo sobre el puño
      const y = trail ? 25 + Math.random() * 55 : 15 + Math.random() * 70;
      const ember = !trail && i % 6 === 0;
      html += `<span class="${ember ? "ember" : kind}" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--s:${(14 + Math.random() * 22).toFixed(1)}%;` +
        `--dx:${(trail ? -80 - Math.random() * 120 : Math.random() * 60 - 30).toFixed(0)}px;--dy:${(-40 - Math.random() * (trail ? 50 : 90)).toFixed(0)}px;` +
        `animation-delay:${(Math.random() * spread).toFixed(2)}s"></span>`;
    }
    wrap.innerHTML = html;
    wrap.classList.add("on");
  }

  return { ready, materialize, place, vanish };
})();

/* ---------- Nieve / ceniza ---------- */
(function snow() {
  const c = $("#snow");
  const ctx = c.getContext("2d");
  let w, h, flakes;
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  const resize = () => {
    w = c.width = innerWidth * dpr;
    h = c.height = innerHeight * dpr;
    const n = Math.min(140, Math.floor(innerWidth / 9));
    flakes = Array.from({ length: n }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: (Math.random() * 1.6 + 0.4) * dpr,
      v: (Math.random() * 0.5 + 0.2) * dpr,
      d: Math.random() * Math.PI * 2,
      ember: Math.random() < 0.08,
    }));
  };
  resize();
  addEventListener("resize", resize);
  if (reduceMotion) return;
  (function tick() {
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.d += 0.01;
      f.y += f.ember ? -f.v : f.v;
      f.x += Math.sin(f.d) * 0.3 * dpr;
      if (f.y > h + 5) f.y = -5;
      if (f.y < -5) f.y = h + 5;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = f.ember ? "rgba(255,110,60,.7)" : "rgba(239,226,196,.45)";
      ctx.fill();
    }
    requestAnimationFrame(tick);
  })();
})();

/* ---------- Intro: Krampus deja el regalo ---------- */
async function startIntro() {
  const onReady = () => {
    body.classList.add("ready");
    $("#bagBtn").disabled = false;
  };
  // espera a que cargue la mano (máx. 3 s) para que la bolsa no entre sola
  await Promise.race([handAnim.ready, new Promise((r) => setTimeout(r, 3000))]);
  const t = reduceMotion ? 0 : 1;
  body.classList.add("enter");
  handAnim.materialize();                                                              // entra desde el humo
  setTimeout(() => handAnim.place(), 2300 * t);                                        // baja la bolsa con cuidado
  setTimeout(() => body.classList.add("release"), 3000 * t);                          // la suelta
  setTimeout(() => handAnim.vanish(), 3050 * t);                                       // y ahí mismo se esfuma, sin otro gesto
  setTimeout(onReady, 3700 * t);
}

/* ---------- Verificación de edad ---------- */
const AGE_KEY = "krampus_mayor_edad";
function passGate() {
  $("#ageGate").hidden = true;
  body.classList.remove("locked");
  startIntro();
}
if (localStorage.getItem(AGE_KEY) === "1") {
  passGate();
} else {
  body.classList.add("locked");
  $("#ageYes").focus();
}
$("#ageYes").addEventListener("click", () => {
  localStorage.setItem(AGE_KEY, "1");
  passGate();
});
$("#ageNo").addEventListener("click", () => {
  $("#ageDenied").hidden = false;
  $("#ageYes").hidden = true;
  $("#ageNo").hidden = true;
});

/* ---------- Productos que vienen en la bolsa (recortes de las fotos) ---------- */
const PRODUCTOS = {
  // el buso se muestra de espaldas (sale volando de la bolsa y aparece así en el contenido)
  buso: { src: "Img/web/buso-espalda-mini.webp", w: 600, h: 844,
    fotos: ["Img/web/buso-foto.webp", "Img/web/buso-capota.webp", "Img/web/buso-balcon.webp", "Img/web/buso-espalda2.webp",
      "Img/web/buso-perfil.webp", "Img/web/buso-skate.webp", "Img/web/buso-espalda.webp", "Img/web/buso-frente.webp", "Img/web/buso-plano.webp"],
    alt: "Buso negro con capota, el símbolo de Krampus en el pecho y “the dark side of christmas” en las mangas y la espalda" },
  cerveza: { src: "Img/web/cerveza.webp", foto: "Img/web/cerveza-foto.webp", w: 320, h: 1080,
    alt: "Botella de Krampus Beer, cerveza negra 6.4% vol." },
  cafe: { src: "Img/web/cafe.webp", foto: "Img/web/cafe-foto.webp", w: 569, h: 1040,
    alt: "Bolsa de Krampus Coffee, café KAJWI Blend de Risaralda" },
};
const productoImg = (p, extra = "") =>
  `<img src="${p.src}" width="${p.w}" height="${p.h}" alt="${extra === "deco" ? "" : p.alt}" loading="lazy" decoding="async" />`;
// Ver en grande; con varias fotos (el buso) se puede pasar de una a otra
const galeria = { fotos: [], i: 0, alt: "" };
function mostrarFoto(i) {
  const n = galeria.fotos.length;
  galeria.i = (i + n) % n;
  $("#lightboxImg").src = galeria.fotos[galeria.i];
  $("#lightboxImg").alt = galeria.alt + (n > 1 ? ` (foto ${galeria.i + 1} de ${n})` : "");
  $("#lbCount").textContent = `${galeria.i + 1} / ${n}`;
}
const verEnGrande = (fotos, alt) => {
  galeria.fotos = [].concat(fotos);
  galeria.alt = alt;
  const varias = galeria.fotos.length > 1;
  ["#lbPrev", "#lbNext", "#lbCount"].forEach((s) => { $(s).hidden = !varias; });
  mostrarFoto(0);
  $("#lightbox").showModal();
};
$("#lbPrev").addEventListener("click", () => mostrarFoto(galeria.i - 1));
$("#lbNext").addEventListener("click", () => mostrarFoto(galeria.i + 1));
$("#lightbox").addEventListener("keydown", (e) => {
  if (galeria.fotos.length < 2) return;
  if (e.key === "ArrowLeft") mostrarFoto(galeria.i - 1);
  if (e.key === "ArrowRight") mostrarFoto(galeria.i + 1);
});
{ // deslizar en celular
  let x0 = null;
  $("#lightbox").addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  $("#lightbox").addEventListener("touchend", (e) => {
    if (x0 === null || galeria.fotos.length < 2) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) mostrarFoto(galeria.i + (dx < 0 ? 1 : -1));
  });
}

/* ---------- Lo que sale volando al abrir la bolsa ---------- */
(function buildSpill() {
  // destino de cada pieza en unidades de --w, relativo a la boca de la bolsa
  const prodTargets = [["buso", 0, -1.45, -3], ["cerveza", -0.78, -0.95, -12], ["cafe", 0.8, -0.88, 10]];
  let html = "";
  prodTargets.forEach(([k, tx, ty, r], i) => {
    html += `<span class="spill-item prod-mini prod-${k}" style="--tx:${tx};--ty:${ty};--rot:${r}deg;transition-delay:${0.5 + i * 0.1}s">${productoImg(PRODUCTOS[k], "deco")}</span>`;
  });
  $("#spill").innerHTML = html;
})();

/* ---------- Contenido de la bolsa ---------- */
(function buildReveal() {
  // el buso, la cerveza y el café: se pueden tocar para ver la foto completa
  const beers = $("#beers");
  ["buso", "cerveza", "cafe"].forEach((k, i) => {
    const p = PRODUCTOS[k];
    const d = document.createElement("button");
    d.type = "button";
    d.className = "beer prod-" + k;
    d.style.transitionDelay = `${0.6 + i * 0.12}s`;
    d.setAttribute("aria-label", "Ver foto: " + p.alt);
    d.innerHTML = productoImg(p);
    d.addEventListener("click", () => verEnGrande(p.fotos || p.foto, p.alt));
    beers.appendChild(d);
  });

  $("#contents").innerHTML = `
    <li><span>Buso <strong>Krampus</strong>
      <small>Negro, con capota. El símbolo de Krampus en el pecho y “the dark side of christmas” en las mangas y la espalda.
        Tallas S, M, L y XL: la eliges al pagar.</small></span></li>
    <li><span>${CONFIG.cervezas === 1 ? "Una cerveza" : CONFIG.cervezas + " cervezas"} <strong>Krampus Beer</strong>
      <small>Cerveza negra · 6.4% vol. · Good beer. Bad decisions.</small></span></li>
    <li><span>Café <strong>Krampus Coffee</strong> · KAJWI Blend
      <small>Risaralda (Colombia) · Castillo-Caturra · 86 puntos SCA · proceso lavado · tostión media.
        Notas de panela, chocolate, caramelo, frutos rojos y naranja.</small></span></li>
    <li><span>La <strong>Krampus Bag</strong>
      <small>Tote negra con cadena, cascabel, imperdibles y el símbolo de Krampus. Para cargar el ritual.
        Incluye una carta de revelación y un código de acceso único para entrar a nuestra página interactiva y descubrir juegos y premios.</small></span></li>`;

  // fotos de la bolsa: miniaturas que abren la galería completa
  const BOLSA = [
    ["bolsa-ritual", "Krampus mete la cerveza en la bolsa, junto al café y el buso"],
    ["bolsa-mano", "La Krampus Bag colgando de la mano de Krampus"],
    ["bolsa-banca", "La Krampus Bag llena, sobre una banca de madera junto a la ventana"],
  ];
  const fotosBolsa = BOLSA.map(([f]) => `Img/web/${f}.webp`);
  BOLSA.forEach(([f, alt], i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "bag-shot";
    b.setAttribute("aria-label", "Ver foto: " + alt);
    b.innerHTML = `<img src="Img/web/${f}-mini.webp" width="420" height="525" alt="" loading="lazy" decoding="async" />`;
    b.addEventListener("click", () => { verEnGrande(fotosBolsa, "Krampus Bag"); mostrarFoto(i); });
    $("#bagShots").appendChild(b);
  });

  $("#price").textContent = precioTexto;
  $("#buyPrice").textContent = precioTexto;
  $("#shopMail").textContent = CONFIG.correo;
})();

/* ---------- Abrir / cerrar la bolsa ---------- */
const reveal = $("#reveal");
$("#bagBtn").addEventListener("click", () => {
  if (body.classList.contains("opened")) return;
  body.classList.add("opened");
  if (window.krampusSound) window.krampusSound.play("open");
  setTimeout(() => {
    reveal.classList.add("show");
    reveal.setAttribute("aria-hidden", "false");
    body.classList.add("locked");
    $("#closeReveal").focus({ preventScroll: true });
  }, reduceMotion ? 0 : 1500); // deja ver cómo salen las cosas de la bolsa
});

function closeReveal() {
  reveal.classList.remove("show");
  reveal.setAttribute("aria-hidden", "true");
  body.classList.remove("locked", "opened");
  $("#bagBtn").focus({ preventScroll: true });
}
$("#closeReveal").addEventListener("click", closeReveal);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && reveal.classList.contains("show") && !document.querySelector("dialog[open]")) {
    closeReveal();
  }
});

/* ---------- Diálogos ---------- */
document.querySelectorAll("dialog").forEach((dlg) => {
  dlg.querySelector("[data-close]").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
});

/* ---------- Compra: QR + formulario con el comprobante ---------- */
const payForm = $("#payForm");
const consent = $("#consent");
const sendBtn = $("#sendBtn");
const payMsg = $("#payMsg");
const MAX_MB = 8;

$("#buyBtn").addEventListener("click", () => {
  if (!$("#payDone").hidden) { payForm.hidden = false; $("#payDone").hidden = true; payForm.reset(); }
  consent.checked = false;
  sendBtn.disabled = true;
  payMsg.textContent = "";
  $("#buy").showModal();
});

consent.addEventListener("change", () => { sendBtn.disabled = !consent.checked; });

// nombre del archivo elegido en el selector propio
const fileInput = payForm.elements.comprobante;
const mostrarArchivo = () => {
  const f = fileInput.files && fileInput.files[0];
  $("#fileName").textContent = f ? f.name : "Ningún archivo";
  fileInput.closest(".file-field").classList.toggle("has-file", !!f);
};
fileInput.addEventListener("change", mostrarArchivo);
payForm.addEventListener("reset", () => setTimeout(mostrarArchivo));

function validar(fd) {
  if (!fd.get("talla")) return "Elige la talla del buso.";
  if (String(fd.get("nombre")).trim().length < 3) return "Escribe tu nombre completo.";
  if (String(fd.get("telefono")).replace(/\D/g, "").length < 7) return "Escribe un número de celular válido.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(fd.get("correo")).trim())) return "Escribe un correo válido.";
  const f = fd.get("comprobante");
  if (!f || !f.size) return "Adjunta el comprobante de pago.";
  if (f.size > MAX_MB * 1024 * 1024) return `El comprobante pesa más de ${MAX_MB} MB.`;
  if (!consent.checked) return "Debes aceptar la política de privacidad.";
  return "";
}

payForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const fd = new FormData(payForm);
  const err = validar(fd);
  payMsg.className = "form-msg";
  if (err) { payMsg.textContent = err; payMsg.classList.add("bad"); return; }
  fd.append("producto", CONFIG.producto);
  fd.append("total", precioTexto);
  sendBtn.disabled = true;
  sendBtn.textContent = "Enviando…";
  payMsg.textContent = "";
  try {
    const r = await fetch(CONFIG.envio, { method: "POST", body: fd });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || !j.ok) throw new Error((j && j.error) || "sin-servidor");
    payForm.hidden = true;
    $("#payDone").hidden = false;
  } catch (ex) {
    payMsg.classList.add("bad");
    payMsg.innerHTML = "";
    payMsg.append(ex.message && ex.message !== "sin-servidor" ? ex.message + " " : "No pudimos enviar el comprobante. ");
    const a = document.createElement("a");
    a.href = "mailto:" + CONFIG.correo + "?subject=" + encodeURIComponent("Comprobante de pago · " + CONFIG.producto);
    a.textContent = "Envíalo a " + CONFIG.correo;
    payMsg.append(a, " con tu nombre, celular y talla.");
  } finally {
    sendBtn.disabled = !consent.checked;
    sendBtn.textContent = "Enviar comprobante";
  }
});


