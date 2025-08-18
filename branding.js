// branding.js — PonlaDj (multi-DJ con ?dj=)
const BRAND = {
  id: "ponladj",
  name: "PonlaDj",
  logo: "/assets/logo.png",                  // cambia si tu logo está en otra ruta
  instagramUrl: "https://instagram.com/ponladj",
  blocked: false
};

// Para compatibilidad con el resto del código, tratamos el DJ como "unit"
let UNIT_ID = "general";

(function initBrand() {
  const p = new URLSearchParams(location.search);
  const dj = (p.get("dj") || "general").toLowerCase();
  const ig = p.get("ig");

  UNIT_ID = dj; // ahora unitId = djId

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-brand-name]").forEach(el => el.textContent = BRAND.name);
    const logoEl = document.getElementById("logo"); if (logoEl) logoEl.src = BRAND.logo;

    const igUrl = ig || BRAND.instagramUrl;
    document.querySelectorAll("a[data-ig]").forEach(a => (a.href = igUrl));

    const tag = document.getElementById("unitTag");
    if (tag) tag.textContent = dj || "general";
  });
})();

export { BRAND, UNIT_ID };
