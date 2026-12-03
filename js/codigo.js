/* =========================================================
   KRAMPUS · Código secreto
   Paso 1: el código se comprueba en Supabase (nunca está escrito en la página).
   Paso 2: correo + consentimientos → se registra la entrada y se abre secreto.html.
   La clave de abajo es la "publishable" de Supabase: es pública a propósito; solo
   permite llamar a las funciones verificar_codigo y canjear_codigo (las tablas están
   en un esquema privado que la API no expone).
   ========================================================= */
(function codigo() {
  const SUPABASE_URL = "https://gapdmqwekvfuuiiswzrb.supabase.co";
  const SUPABASE_KEY = "sb_publishable_xUQxmzAEWrBSOE7GBAMYKw_wR7ph13F";
  const PASS_KEY = "krampus_secreto";
  const SECRET_URL = "secreto.html";

  const $ = (s) => document.querySelector(s);
  const dlg = $("#codeDlg");
  const step1 = $("#codeStep1"), step2 = $("#codeStep2");
  const codeInput = $("#codeInput"), emailInput = $("#emailInput");
  const consent = $("#codeConsent"), promo = $("#promoConsent");
  const emailBtn = $("#emailBtn");
  let codigoOk = "";

  const MSG = {
    incorrecto: "Ese no es el código. Krampus no perdona… pero puedes intentarlo otra vez.",
    bloqueado: "Demasiados intentos. Espera unos minutos y vuelve a probar.",
    email: "Escribe un correo válido.",
    consentimiento: "Debes aceptar la política de privacidad para entrar.",
    red: "No pudimos conectar. Revisa tu internet e inténtalo de nuevo.",
  };

  async function rpc(fn, args) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(args),
    });
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  }

  function showErr(el, key) {
    el.textContent = MSG[key] || MSG.red;
    el.hidden = false;
  }
  function busy(form, on, label) {
    const b = form.querySelector('button[type="submit"]');
    if (on) { b.dataset.label = b.textContent; b.textContent = label; }
    else if (b.dataset.label) b.textContent = b.dataset.label;
    b.disabled = on || (form === step2 && !consent.checked);
    form.setAttribute("aria-busy", String(on));
  }

  function open() {
    // ya entró antes en este navegador: directo a la sección
    if (localStorage.getItem(PASS_KEY) === "1") { location.href = SECRET_URL; return; }
    codigoOk = "";
    step1.hidden = false;
    step2.hidden = true;
    step1.reset();
    step2.reset();
    $("#codeErr").hidden = true;
    $("#emailErr").hidden = true;
    emailBtn.disabled = true;
    dlg.showModal();
    codeInput.focus();
  }
  $("#codeBtn").addEventListener("click", open);

  step1.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("#codeErr");
    err.hidden = true;
    const c = codeInput.value.trim();
    if (!c) { codeInput.focus(); return; }
    busy(step1, true, "Consultando…");
    try {
      const r = await rpc("verificar_codigo", { p_codigo: c });
      if (r.ok) {
        codigoOk = c;
        if (window.krampusSound) window.krampusSound.play("open");
        step1.hidden = true;
        step2.hidden = false;
        emailInput.focus();
      } else {
        showErr(err, r.error);
        codeInput.select();
      }
    } catch {
      showErr(err, "red");
    }
    busy(step1, false);
  });

  consent.addEventListener("change", () => { emailBtn.disabled = !consent.checked; });

  step2.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("#emailErr");
    err.hidden = true;
    if (!consent.checked) { showErr(err, "consentimiento"); return; }
    if (!emailInput.checkValidity() || !emailInput.value.trim()) { showErr(err, "email"); emailInput.focus(); return; }
    busy(step2, true, "Abriendo…");
    try {
      const r = await rpc("canjear_codigo", {
        p_codigo: codigoOk,
        p_email: emailInput.value.trim(),
        p_acepta: true,
        p_promos: promo.checked,
      });
      if (r.ok) {
        localStorage.setItem(PASS_KEY, "1");
        location.href = SECRET_URL;
        return;
      }
      showErr(err, r.error);
      if (r.error === "incorrecto" || r.error === "bloqueado") { step2.hidden = true; step1.hidden = false; codeInput.focus(); showErr($("#codeErr"), r.error); }
    } catch {
      showErr(err, "red");
    }
    busy(step2, false);
  });
})();
