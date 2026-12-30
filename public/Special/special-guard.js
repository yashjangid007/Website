/**
 * special-guard.js — Unified Access Gate, True Sign-Out Lock & AES-256-GCM Decryption
 * -----------------------------------------------------------------------------------
 * Include at the top of <head> or <body> on every page inside /Special/:
 *     <script type="module" src="special-guard.js"></script>
 *
 * Responsibilities:
 *   1. Immediately obscures page content before paint until Firebase Auth + sessionStorage
 *      confirm the user unlocked the Private Hub via ../family.html.
 *   2. Provides window.lockPrivateArchive() that stops active media, signs out of Firebase
 *      Auth, clears session & vault keys, and redirects cleanly to ../index.html.
 *   3. Provides window.SpecialCrypto.fetchJSON(plainUrl, options) for
 *      transparent AES-256-GCM (PBKDF2-SHA256) decryption of /Special/data/*.json.enc
 *      using the Private Hub passphrase cached in sessionStorage.
 */

import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyCrR6sGSwG4i8GD3yVi0S7XIVIFA5O3C-8",
    authDomain: "yash-jangid.firebaseapp.com",
    projectId: "yash-jangid",
    storageBucket: "yash-jangid.firebasestorage.app",
    messagingSenderId: "413356747209",
    appId: "1:413356747209:web:5b7332a06e3865f6e5a018",
    measurementId: "G-BR856TNGE8"
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

// 1. Pre-paint shield so zero private content flashes before auth resolves
const SHIELD_ID = "special-guard-shield";
const shieldStyle = document.createElement("style");
shieldStyle.id = "special-guard-style";
shieldStyle.textContent = `
  html.sp-guard-pending body > *:not(#${SHIELD_ID}) {
    visibility: hidden !important;
    pointer-events: none !important;
  }
  #${SHIELD_ID} {
    position: fixed;
    inset: 0;
    z-index: 2147483647;
    background: #070b12;
    color: #f1f5f9;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  }
  .sp-guard-card {
    max-width: 420px;
    width: 100%;
    text-align: center;
    padding: 34px 26px;
    border-radius: 16px;
    background: #0d1420;
    border: 1px solid rgba(212, 175, 55, 0.35);
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.72);
  }
  .sp-guard-card h2 {
    font-size: 1.45rem;
    color: #f5d892;
    margin: 0 0 10px 0;
    font-weight: 600;
  }
  .sp-guard-card p {
    font-size: 0.92rem;
    color: #94a3b8;
    line-height: 1.6;
    margin: 0 0 22px 0;
  }
  .sp-guard-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 11px 22px;
    border-radius: 999px;
    background: linear-gradient(135deg, #d4af37, #f5d892);
    color: #0b111c;
    font-weight: 700;
    font-size: 0.84rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    text-decoration: none;
    border: none;
    cursor: pointer;
  }
`;
document.head.appendChild(shieldStyle);
document.documentElement.classList.add("sp-guard-pending");

function ensureShield(mode = "checking") {
    let el = document.getElementById(SHIELD_ID);
    if (!el) {
        el = document.createElement("div");
        el.id = SHIELD_ID;
        (document.body || document.documentElement).appendChild(el);
    }
    if (mode === "checking") {
        el.innerHTML = `
            <div class="sp-guard-card">
                <h2>Verifying Private Archive</h2>
                <p>Checking session authorization…</p>
            </div>
        `;
    } else {
        el.innerHTML = `
            <div class="sp-guard-card">
                <h2>Restricted Sanctuary</h2>
                <p>This private keepsake can only be opened after unlocking the Private Hub from the Family Vault.</p>
                <a class="sp-guard-btn" href="../family.html">Unlock via Family Vault →</a>
            </div>
        `;
    }
}

function liftShield() {
    document.documentElement.classList.remove("sp-guard-pending");
    document.getElementById(SHIELD_ID)?.remove();
    document.getElementById("special-guard-style")?.remove();
}

let resolveAuthReady;
window.specialGuardReady = new Promise((resolve) => { resolveAuthReady = resolve; });

const skipSelfGate = document.documentElement.dataset.specialSelfGate === "true";

if (!skipSelfGate) {
    if (document.body) ensureShield("checking");
    else document.addEventListener("DOMContentLoaded", () => ensureShield("checking"), { once: true });

    let resolved = false;
    onAuthStateChanged(auth, (user) => {
        const unlocked = sessionStorage.getItem("sp_unlocked") === "1";
        if (user && unlocked) {
            resolved = true;
            liftShield();
            resolveAuthReady(user);
        } else if (!resolved) {
            ensureShield("blocked");
        }
    });
} else {
    liftShield();
    onAuthStateChanged(auth, (user) => {
        if (user && sessionStorage.getItem("sp_unlocked") === "1") resolveAuthReady(user);
    });
}

// 2. Unified True Sign-Out Lock
window.lockPrivateArchive = async function () {
    try { if (typeof window.__beforeLockPrivateArchive === 'function') window.__beforeLockPrivateArchive(); } catch (e) {}
    try {
        document.querySelectorAll("audio, video").forEach((m) => {
            try { m.pause(); m.src = ""; } catch (e) {}
        });
    } catch (e) {}
    try { await signOut(auth); } catch (e) {}
    try { sessionStorage.clear(); } catch (e) {}
    try {
        Object.keys(localStorage).forEach((k) => {
            if (/lock|unlock|vault|archive|secret|family|pass|pin|auth|sp_/i.test(k)) {
                localStorage.removeItem(k);
            }
        });
    } catch (e) {}
    window.location.replace("../index.html");
};

// 3. AES-256-GCM + PBKDF2-SHA256 Client-Side Decryption Helper (Phase 5 ready)
function b64ToBytes(b64) {
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
}

async function deriveAesKey(passphrase, saltBytes, iterations = 200000) {
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey(
        "raw",
        enc.encode(passphrase),
        { name: "PBKDF2" },
        false,
        ["deriveKey"]
    );
    return crypto.subtle.deriveKey(
        { name: "PBKDF2", salt: saltBytes, iterations, hash: "SHA-256" },
        baseKey,
        { name: "AES-GCM", length: 256 },
        false,
        ["decrypt"]
    );
}

async function decryptEnvelope(envelope, passphrase) {
    const salt = b64ToBytes(envelope.salt);
    const iv = b64ToBytes(envelope.iv);
    const ct = b64ToBytes(envelope.ct);
    const iters = Number(envelope.iter || 200000);
    const key = await deriveAesKey(passphrase, salt, iters);
    const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
    return JSON.parse(new TextDecoder().decode(plainBuf));
}

function getPassphraseInteractive() {
    let pass = sessionStorage.getItem("sp_archive_key") || "";
    if (!pass) {
        pass = window.prompt("Enter Private Archive Key to decrypt data:") || "";
        if (pass) sessionStorage.setItem("sp_archive_key", pass);
    }
    return pass;
}

window.SpecialCrypto = {
    async fetchJSON(plainUrl, options = {}) {
        const encUrl = plainUrl.endsWith(".enc") ? plainUrl : `${plainUrl}.enc`;
        let envelope = null;

        // Try encrypted envelope first; gracefully fall back to plaintext JSON during local dev
        try {
            const resEnc = await fetch(encUrl, { cache: options.cache || "no-cache" });
            if (resEnc.ok) {
                const parsed = await resEnc.json();
                if (parsed && parsed.v === 1 && parsed.alg === "AES-256-GCM" && parsed.ct) {
                    envelope = parsed;
                }
            }
        } catch (e) {}

        if (envelope) {
            let pass = getPassphraseInteractive();
            if (!pass) throw new Error("Archive decryption cancelled (key required).");
            try {
                return await decryptEnvelope(envelope, pass);
            } catch (err) {
                sessionStorage.removeItem("sp_archive_key");
                pass = getPassphraseInteractive();
                if (!pass) throw new Error("Archive decryption cancelled (key required).");
                try {
                    return await decryptEnvelope(envelope, pass);
                } catch (err2) {
                    sessionStorage.removeItem("sp_archive_key");
                    throw new Error("Archive decryption failed — incorrect Private Archive key.");
                }
            }
        }

        const resPlain = await fetch(plainUrl, { cache: options.cache || "no-cache" });
        if (!resPlain.ok) throw new Error(`HTTP ${resPlain.status} loading ${plainUrl}`);
        return resPlain.json();
    }
};
