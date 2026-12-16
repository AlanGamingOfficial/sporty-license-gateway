(function () {
  "use strict";
  const CFG = window.SPORTY_CONFIG || {};
  const $ = (id) => document.getElementById(id);

  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  function generateKey() {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    const chars = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]);
    const groups = [chars.slice(0, 4), chars.slice(4, 8), chars.slice(8, 12)].map((g) => g.join(""));
    return "SPTY-" + groups.join("-");
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); }
    catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
  }

  let toastTimer;
  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2000);
  }

  function command(action) {
    const device = $("pDevice").value.trim().toUpperCase();
    const key = $("pKey").value.trim().toUpperCase();
    if (!device) { toast("Device ID belum diisi"); return null; }
    if (action === "activate" && !key) { toast("Key belum diisi"); return null; }
    let cmd = "gh workflow run " + (CFG.workflowFile || "activate.yml") +
      " -R " + (CFG.repo || "USERNAME/REPO") +
      " -f device_id=" + shellQuote(device) +
      " -f action=" + action;
    if (action === "activate") cmd += " -f key=" + shellQuote(key);
    return cmd;
  }

  function shellQuote(value) {
    return "'" + String(value).replace(/'/g, "'\\''") + "'";
  }

  async function loadRegistry() {
    const box = $("registry");
    box.className = "result";
    box.textContent = "Memuat registry…";
    try {
      const res = await fetch((CFG.registryUrl || "./data/licenses.json") + "?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const rows = data.licenses || [];
      if (!rows.length) { box.textContent = "Belum ada device terdaftar."; return; }
      box.textContent = rows.map((l) =>
        (l.active ? "● AKTIF   " : "○ NONAKTIF") + "  " + l.deviceId +
        (l.activatedAt ? "   · " + new Date(l.activatedAt).toLocaleString("id-ID") : "")
      ).join("\n");
      box.style.whiteSpace = "pre-wrap";
    } catch (e) {
      box.className = "result error";
      box.textContent = "Gagal memuat registry: " + e.message;
    }
  }

  function init() {
    $("genBtn").addEventListener("click", () => {
      $("pKey").value = generateKey();
      toast("Key baru dibuat");
    });
    $("copyKeyBtn").addEventListener("click", async () => {
      if (!$("pKey").value) { toast("Belum ada key"); return; }
      await copyText($("pKey").value);
      toast("Key disalin — kirim ke user via WhatsApp");
    });
    $("activateBtn").addEventListener("click", () => {
      const cmd = command("activate");
      if (cmd) { $("pCommand").value = cmd; toast("Perintah aktivasi siap"); }
    });
    $("revokeBtn").addEventListener("click", () => {
      const cmd = command("revoke");
      if (cmd) { $("pCommand").value = cmd; toast("Perintah nonaktif siap"); }
    });
    $("copyCmdBtn").addEventListener("click", async () => {
      if (!$("pCommand").value) { toast("Belum ada perintah"); return; }
      await copyText($("pCommand").value);
      toast("Perintah disalin");
    });
    $("refreshBtn").addEventListener("click", loadRegistry);
    loadRegistry();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
