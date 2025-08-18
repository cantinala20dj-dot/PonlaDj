// djApp.js — login por contraseña individual del DJ + llave maestra opcional
import { BRAND, UNIT_ID } from "./branding.js";
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import {
  getFirestore, collection, query, where, onSnapshot, updateDoc, doc, getDoc
} from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";

// ===== Firebase (init seguro) =====
const firebaseConfig = {
  apiKey: "AIzaSyAJGgPddVWwKytKv8GlPvZ27vkqZfod-4U",
  authDomain: "dj-cantina-20.firebaseapp.com",
  projectId: "dj-cantina-20",
  storageBucket: "dj-cantina-20.firebasestorage.app",
  messagingSenderId: "777157429108",
  appId: "1:777157429108:web:de2efae209dcca67228e21"
};
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db  = getFirestore(app);

// ===== DOM =====
const loginBtn     = document.getElementById("loginBtn");
const djPassInput  = document.getElementById("djPass");
const requestsList = document.getElementById("requests");

const MASTER_PASS = "Dj20cantina";   // llave maestra opcional

// Pequeña ayuda visual
function setDisabledLogin(disabled){
  if (djPassInput) djPassInput.disabled = disabled;
  if (loginBtn)    loginBtn.disabled = disabled;
}

// ===== Lógica de login por DJ =====
loginBtn?.addEventListener("click", async () => {
  const pass = (djPassInput?.value || "").trim();
  if (!pass) return alert("Escribe la contraseña del DJ.");

  try {
    setDisabledLogin(true);

    // Leemos el documento del DJ según el ?dj= (UNIT_ID viene de branding.js)
    const ref = doc(db, "djs", UNIT_ID);
    const snap = await getDoc(ref);

    if (!snap.exists()) {
      setDisabledLogin(false);
      return alert(`No existe el DJ "${UNIT_ID}". Verifícalo en el Dashboard.`);
    }

    const data = snap.data() || {};

    // ¿Bloqueado?
    if (data.blocked) {
      setDisabledLogin(false);
      return alert("Este DJ está bloqueado desde el Dashboard.");
    }

    // Validamos contraseña: la suya ó la maestra
    const djPassword = (data.password || "").trim();
    const ok = (pass === djPassword && djPassword !== "") || (pass === MASTER_PASS);
    if (!ok) {
      setDisabledLogin(false);
      return alert("Contraseña incorrecta.");
    }

    // Login OK: suscribir a las solicitudes pendientes de este DJ (unitId == UNIT_ID)
    // Si en algún momento agregas orderBy(timestamp) aquí, Firestore te pedirá índice compuesto.
    const q = query(
      collection(db, "requests"),
      where("unitId", "==", UNIT_ID),
      where("status", "==", "pending")
    );

    onSnapshot(q, (snapshot) => {
      requestsList.innerHTML = "";
      snapshot.forEach((docSnap) => {
        const r = docSnap.data();
        const li = document.createElement("li");
        li.textContent = `${r.song} — ${r.artist || "Artista desconocido"}`;

        const btnPlayed = document.createElement("button");
        btnPlayed.textContent = "Reproducida";
        btnPlayed.className = "btn"; btnPlayed.style.marginLeft = "10px";
        btnPlayed.onclick = async () => {
          await updateDoc(doc(db, "requests", docSnap.id), { status: "played" });
        };

        const btnRejected = document.createElement("button");
        btnRejected.textContent = "Rechazada";
        btnRejected.className = "btn secondary"; btnRejected.style.marginLeft = "8px";
        btnRejected.onclick = async () => {
          await updateDoc(doc(db, "requests", docSnap.id), { status: "rejected" });
        };

        li.appendChild(btnPlayed);
        li.appendChild(btnRejected);
        requestsList.appendChild(li);
      });
    });

    // Deshabilita el login y limpia el campo
    if (djPassInput) djPassInput.value = "";
    alert(`Bienvenido/a: ${data.name || UNIT_ID}`);
  } catch (e) {
    console.error(e);
    alert("Error al iniciar sesión. Revisa conexión o Reglas de Firestore.");
  } finally {
    setDisabledLogin(false);
  }
});
