(function () {
  "use strict";

  const CFG = window.SPORTY_CONFIG || {};
  const $ = (id) => document.getElementById(id);
  const state = { deviceId: "", active: false, key: "" };

  function bridge() {
    try {
      return window[CFG.bridgeName || "SportyBridge"];
    } catch (e) {
      return null;
    }
  }

  function normalizeWA(number) {
    let d = String(number || "").replace(/\D/g, "");
    if (d.startsWith("0")) d = "62" + d.slice(1);
    else if (!d.startsWith("62")) d = "62" + d;
    return d;
  }

  function getDeviceId() {
    const b = bridge();
    if (b && typeof b.getDeviceId === "function") {
      try {
        const v = b.getDeviceId();
        if (v) return String(v).trim().toUpperCase();
      } catch (e) { /* fallback ke localStorage */ }
    }
    let id = localStorage.getItem("sporty.deviceId");
    if (!id) {
      const bytes = crypto.getRandomValues(new Uint8Array(8));
      id = "SPT-" + Array.from(bytes).map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase();
      localStorage.setItem("sporty.deviceId", id);
    }
    return id;
  }

  async function sha256(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
  }

  let toastTimer;
  function toast(message) {
    const el = $("toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function setResult(kind, message) {
    const el = $("result");
    el.className = "result" + (kind ? " " + kind : "");
    el.textContent = message;
  }

  function setAccess(active) {
    state.active = active;
    $("enterBtn").disabled = !active;
    const badge = $("statusBadge");
    badge.className = "badge" + (active ? " active" : "");
    badge.innerHTML = "<i></i> " + (active ? "Lisensi aktif" : "Menunggu aktivasi");
    $("enterPulse").className = "pulse" + (active ? " active" : "");
    $("enterTitle").textContent = active ? "Akses siap" : "Akses terkunci";
    $("enterSub").textContent = active
      ? "Lisensi terverifikasi. Silakan masuk ke Nezlan Store Sporty."
      : "Aktifkan lisensi untuk membuka tombol masuk.";
  }

  function openWhatsApp() {
    const text = "Halo Owner, saya ingin mengaktifkan lisensi Nezlan Store Sporty.\nDevice ID: " + state.deviceId;
    window.open("https://wa.me/" + normalizeWA(CFG.ownerWhatsApp) + "?text=" + encodeURIComponent(text), "_blank");
  }

  async function verify(auto) {
    const key = $("keyInput").value.trim().toUpperCase();
    if (!key) {
      setResult("error", "Masukkan key lisensi terlebih dahulu.");
      return;
    }
    const btn = $("verifyBtn");
    btn.disabled = true;
    const old = btn.innerHTML;
    btn.textContent = "Memeriksa…";
    setResult("", "Memeriksa key terhadap registry lisensi…");
    try {
      const res = await fetch(CFG.registryUrl || "./data/licenses.json", { cache: "no-store" });
      if (!res.ok) throw new Error("registry tidak dapat diakses (HTTP " + res.status + ")");
      const data = await res.json();
      const entry = (data.licenses || []).find((l) => l.deviceId === state.deviceId);
      const hash = await sha256(key);

      const expired = !!(entry && entry.expiresAt && Date.parse(entry.expiresAt) <= Date.now());

      if (entry && expired) {
        setAccess(false);
        setResult("error", "Lisensi kedaluwarsa pada " +
          new Date(entry.expiresAt).toLocaleString("id-ID") + ". Hubungi owner untuk perpanjang.");
      } else if (entry && entry.active && entry.keyHash === hash) {
        state.key = key;
        localStorage.setItem("sporty.key", key);
        setAccess(true);
        setResult("ok", "Lisensi aktif. Device ID dan key cocok. Selamat menggunakan Nezlan Store Sporty.");
        if (!auto) toast("Lisensi berhasil diverifikasi");
      } else if (entry && entry.active) {
        setAccess(false);
        setResult("error", "Key tidak cocok untuk Device ID ini. Cek kembali atau hubungi owner.");
      } else if (entry && !entry.active) {
        setAccess(false);
        setResult("error", "Device ID ini sedang dinonaktifkan. Hubungi owner untuk mengaktifkan ulang.");
      } else {
        setAccess(false);
        setResult("error", "Device ID belum terdaftar. Kirim Device ID ke owner via WhatsApp untuk aktivasi.");
      }
    } catch (e) {
      setAccess(false);
      setResult("error", "Gagal verifikasi: " + e.message + ". Coba lagi atau hubungi owner.");
    } finally {
      btn.disabled = false;
      btn.innerHTML = old;
    }
  }

  function enterApp() {
    if (!state.active) return;
    const b = bridge();
    if (b && typeof b.onLicenseGranted === "function") {
      try { b.onLicenseGranted(state.key); } catch (e) {}
    } else {
      window.location.href = "sporty://open";
    }
    toast("Membuka Nezlan Store Sporty…");
  }

  function init() {
    state.deviceId = getDeviceId();
    $("deviceId").textContent = state.deviceId;
    $("waLink").href = "https://wa.me/" + normalizeWA(CFG.ownerWhatsApp);
    $("waLink").textContent = CFG.ownerWhatsApp;

    $("copyBtn").addEventListener("click", async () => {
      await copyText(state.deviceId);
      toast("Device ID disalin");
    });
    $("waBtn").addEventListener("click", openWhatsApp);
    $("waLink").addEventListener("click", (e) => { e.preventDefault(); openWhatsApp(); });

    $("eyeBtn").addEventListener("click", () => {
      const input = $("keyInput");
      input.type = input.type === "password" ? "text" : "password";
    });

    $("verifyBtn").addEventListener("click", () => verify(false));
    $("keyInput").addEventListener("keydown", (e) => { if (e.key === "Enter") verify(false); });
    $("enterBtn").addEventListener("click", enterApp);

    const saved = localStorage.getItem("sporty.key");
    if (saved) {
      $("keyInput").value = saved;
      $("keyInput").type = "password";
      verify(true);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
