// branding.js — Configuración de marca y DJ
const BRAND = {
  name: "PonlaDj",
  logo: "/assets/PonlaDJlogo.png", // cambia tu logo en /public/assets/logo.png
  instagramUrl: "https://instagram.com/ponladj", // editable
  djId: "general" // se puede sobrescribir con ?dj=John
};

(function initBrand() {
  const p = new URLSearchParams(location.search);
  if (p.get("dj")) BRAND.djId = p.get("dj");
  if (p.get("ig")) BRAND.instagramUrl = p.get("ig");

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-brand-name]").forEach(el => (el.textContent = BRAND.name));

    const logoEl = document.getElementById("logo");
    if (logoEl) logoEl.src = BRAND.logo;

    document.querySelectorAll("a[data-ig]").forEach(a => (a.href = BRAND.instagramUrl));
  });
})();
export { BRAND };
