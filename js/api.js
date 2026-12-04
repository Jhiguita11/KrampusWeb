/* =========================================================
   KRAMPUS · Conexión con Supabase (la usan la puerta, la guarida y el juego)
   La clave es la "publishable" de Supabase: es pública a propósito. Solo permite llamar
   a las funciones públicas (verificar_codigo, canjear_codigo, ranking…); las tablas están
   en un esquema privado que la API no expone.
   ========================================================= */
window.krampusApi = (function () {
  const URL_BASE = "https://gapdmqwekvfuuiiswzrb.supabase.co";
  const KEY = "sb_publishable_xUQxmzAEWrBSOE7GBAMYKw_wR7ph13F";
  const TOKEN_KEY = "krampus_token";

  async function rpc(fn, args = {}) {
    const r = await fetch(`${URL_BASE}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: { apikey: KEY, "Content-Type": "application/json" },
      body: JSON.stringify(args),
    });
    if (!r.ok) throw new Error(`${fn}: ${r.status}`);
    return r.json();
  }

  // llave secreta de este navegador (la entrega canjear_codigo); identifica el correo sin guardarlo aquí
  const token = () => { try { return localStorage.getItem(TOKEN_KEY) || ""; } catch { return ""; } };
  const setToken = (t) => { try { localStorage.setItem(TOKEN_KEY, t); } catch {} };

  return { rpc, token, setToken };
})();
