/* =========================================================
   KRAMPUS · La guarida (sección secreta)
   Se entra con el código (js/codigo.js), que deja una marca en este navegador.
   ========================================================= */

/* ⚠ BORRADOR: frases del oráculo, escritas a mano (sin IA). El cliente debe aprobarlas.
   Agrega, quita o cambia libremente: una frase por línea. */
const FRASES = [
  "Pórtate mal para recibir más regalos.",
  "Los niños buenos reciben calcetines. Tú no eres un niño bueno.",
  "Este año la lista negra es la lista VIP.",
  "San Nicolás reparte dulces. Yo reparto consecuencias.",
  "Si oyes cadenas esta noche, ya es tarde para arrepentirte.",
  "Una mala decisión al año es tradición. Dos, es estilo.",
  "No le temas a la oscuridad: ahí es donde sirvo la cerveza.",
  "Tu nombre ya está en mi lista. Con letra roja.",
  "Brinda por tus pecados. Son mejor compañía que tus virtudes.",
  "Good beer. Bad decisions. Elige con cuidado cuál de las dos.",
  "El que comparte su cerveza se salva… por esta noche.",
  "Deja una vela encendida el 5 de diciembre. Te traigo algo.",
  "Los arrepentimientos son para enero.",
  "Mis cuernos no son de adorno.",
  "Esta Navidad, sé el regalo que nadie pidió.",
  "Te estoy mirando. Y me gusta lo que veo.",
  "El carbón está pasado de moda. Te dejo cerveza negra.",
  "Hasta el diablo descansa. Krampus no.",
  "Lo que pasa en la guarida, se queda en la guarida.",
  "Portarse bien es aburrido. Portarse mal tiene historias.",
  "No me escribas cartas. Ya sé lo que hiciste.",
  "Las cadenas suenan más fuerte cuando mientes.",
];

const $ = (s) => document.querySelector(s);
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
$("#year").textContent = new Date().getFullYear();

/* ---------- Entrada ---------- */
const pasa = localStorage.getItem("krampus_secreto") === "1" && localStorage.getItem("krampus_mayor_edad") === "1";
$(pasa ? "#lair" : "#noPass").hidden = false;

/* ---------- Oráculo ---------- */
(function oraculo() {
  const btn = $("#oracleBtn"), box = $("#oracleText"), out = $("#oraclePhrase");
  let bolsa = [];   // baraja: no repite hasta haber dicho todas
  let ultima = "";
  const siguiente = () => {
    if (!bolsa.length) bolsa = FRASES.filter((f) => f !== ultima).sort(() => Math.random() - 0.5);
    ultima = bolsa.pop();
    return ultima;
  };
  btn.addEventListener("click", () => {
    const f = siguiente();
    box.classList.remove("show");
    btn.classList.remove("flare");
    void box.offsetWidth; // reinicia la animación
    btn.classList.add("flare");
    if (window.krampusSound) window.krampusSound.play("glow");
    setTimeout(() => {
      out.textContent = f;
      box.classList.add("show");
    }, reduceMotion ? 0 : 450);
  });
})();

/* ---------- Playlist (Spotify, solo si la persona la carga) ---------- */
$("#spotifyBtn").addEventListener("click", () => {
  const f = document.createElement("iframe");
  f.src = "https://open.spotify.com/embed/playlist/1D3AG3x0EZxWpAckmUoCvm?utm_source=generator&theme=0";
  f.title = "Playlist de Krampus en Spotify";
  f.width = "100%";
  f.height = "452";
  f.loading = "lazy";
  f.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
  f.style.border = "0";
  f.style.borderRadius = "12px";
  $("#spotify").replaceChildren(f);
});

/* ---------- Nieve / ceniza ---------- */
(function snow() {
  const c = $("#snow");
  const ctx = c.getContext("2d");
  let w, h, flakes;
  const resize = () => {
    w = c.width = innerWidth * devicePixelRatio;
    h = c.height = innerHeight * devicePixelRatio;
    const n = Math.min(140, Math.floor(innerWidth / 9));
    flakes = Array.from({ length: n }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: (Math.random() * 1.6 + 0.4) * devicePixelRatio,
      v: (Math.random() * 0.5 + 0.2) * devicePixelRatio,
      d: Math.random() * Math.PI * 2,
      ember: Math.random() < 0.12,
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
      f.x += Math.sin(f.d) * 0.3 * devicePixelRatio;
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
