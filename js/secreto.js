/* =========================================================
   KRAMPUS · La guarida (sección secreta)
   Se entra con el código (js/codigo.js), que deja una marca en este navegador.
   ========================================================= */

const FRASES = window.KRAMPUS_FRASES; // js/frases.js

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

/* ---------- Ranking del modo Infinito ---------- */
(async function ranking() {
  if (!pasa || !window.krampusApi) return;
  const { rpc, token } = window.krampusApi;
  const list = $("#rankList"), me = $("#rankMe");
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
  const fmt = (n) => new Intl.NumberFormat("es-CO").format(n) + " m";

  async function load() {
    try {
      const [r, mine] = await Promise.all([
        rpc("ver_ranking"),
        token() ? rpc("mi_ranking", { p_token: token() }).catch(() => null) : Promise.resolve(null),
      ]);
      const mio = mine && mine.ok && mine.publicado ? mine.apodo : null;
      list.innerHTML = r.top.length
        ? r.top.map((p, i) => `<li class="${mio && p.apodo.toLowerCase() === mio.toLowerCase() ? "is-me" : ""}">
            <span class="rank-pos">${i + 1}</span><span class="rank-name">${esc(p.apodo)}</span><span class="rank-m">${fmt(p.metros)}</span></li>`).join("")
        : `<li class="rank-empty">Nadie ha publicado su marca todavía. ¡Sé el primero!</li>`;

      if (!token()) {
        me.innerHTML = `Para competir, vuelve a <a href="index.html#codigo">ingresar tu código</a> en este navegador.`;
      } else if (mine && mine.ok && mine.publicado && mine.metros != null) {
        me.innerHTML = `Tu marca: <strong>${fmt(mine.metros)}</strong> · puesto <strong>${mine.puesto}</strong> de ${r.total} como <strong>${esc(mine.apodo)}</strong>.
          <button type="button" class="link-btn" id="rankLeave">Retirarme del ranking</button>`;
      } else if (mine && mine.ok && mine.publicado) {
        me.innerHTML = `Ya estás inscrito como <strong>${esc(mine.apodo)}</strong>. Juega el modo Infinito para dejar tu marca.
          <button type="button" class="link-btn" id="rankLeave">Retirarme del ranking</button>`;
      } else {
        me.textContent = "Juega el modo Infinito y, al terminar, publica tu marca con un apodo.";
      }
      const leave = $("#rankLeave");
      if (leave) leave.addEventListener("click", async () => {
        if (!confirm("¿Quitar tu apodo y tu marca del ranking? Se borran de la base de datos.")) return;
        try { await rpc("configurar_ranking", { p_token: token(), p_apodo: null, p_publicar: false }); } catch {}
        load();
      });
    } catch {
      list.innerHTML = `<li class="rank-empty">El ranking no está disponible ahora mismo.</li>`;
      me.textContent = "";
    }
  }
  load();
})();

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
