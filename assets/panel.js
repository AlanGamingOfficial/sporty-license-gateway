(function () {
  "use strict";
  const CFG = window.SPORTY_CONFIG || {};
  const $ = (id) => document.getElementById(id);

  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const MONTHS = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  function pad(n) { return String(n).padStart(2, "0"); }

  function generateKey() {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    const chars = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]);
    const groups = [chars.slice(0, 4), chars.slice(4, 8), chars.slice(8, 12)].map((g) => g.join(""));
    return "SPTY-" + groups.join("-");
  }

  function addOptions(select, values, labels, selected) {
    values.forEach((value, i) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = labels ? labels[i] : value;
      if (String(value) === String(selected)) option.selected = true;
      select.appendChild(option);
    });
  }

  function initExpiry() {
    const now = new Date();
    const due = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const dayValues = Array.from({ length: 31 }, (_, i) => pad(i + 1));
    const monthValues = Array.from({ length: 12 }, (_, i) => pad(i + 1));
    const yearValues = Array.from({ length: 6 }, (_, i) => String(now.getFullYear() + i));
    const hourValues = Array.from({ length: 24 }, (_, i) => pad(i));
    const minuteValues = Array.from({ length: 60 }, (_, i) => pad(i));

    addOptions($("expDay"), dayValues, null, pad(due.getDate()));
    addOptions($("expMonth"), monthValues, MONTHS, pad(due.getMonth() + 1));
    addOptions($("expYear"), yearValues, null, String(due.getFullYear()));
    addOptions($("expHour"), hourValues, null, pad(due.getHours()));
    addOptions($("expMinute"), minuteValues, null, pad(due.getMinutes()));
    updateExpiryPreview();
  }

  function expiryISO() {
    if ($("expUnlimited").checked) return "";
    const y = Number($("expYear").value);
    const m = Number($("expMonth").value) - 1;
    const d = Number($("expDay").value);
    const h = Number($("expHour").value);
    const min = Number($("expMinute").value);
    const date = new Date(y, m, d, h, min, 0, 0);
    return isNaN(date.getTime()) ? "" : date.toISOString();
  }

  function updateExpiryPreview() {
    const disabled = $("expUnlimited").checked;
    $("expiryGrid").classList.toggle("disabled", disabled);
    $("expMinuteField").classList.toggle("disabled", disabled);
    const iso = expiryISO();
    $("expPreview").textContent = iso
      ? new Date(iso).toLocaleString("id-ID", {
          day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit"
        }) + " WIB setempat"
      : "Tanpa batas waktu";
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
    if (action === "activate") {
      cmd += " -f key=" + shellQuote(key);
      const iso = expiryISO();
      if (iso) cmd += " -f expires_at=" + shellQuote(iso);
    }
    return cmd;
  }

  function shellQuote(value) {
    return "'" + String(value).replace(/'/g, "'\\''") + "'";
  }

  function licenseStatus(item) {
    if (!item.active) return "NONAKTIF";
    if (item.expiresAt && Date.parse(item.expiresAt) <= Date.now()) return "EXPIRED";
    return "AKTIF";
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
      box.style.whiteSpace = "pre-wrap";
      box.textContent = rows.map((l) => {
        const exp = l.expiresAt
          ? "   · expired: " + new Date(l.expiresAt).toLocaleString("id-ID")
          : "   · tanpa batas";
        return "● " + licenseStatus(l).padEnd(9) + " " + l.deviceId + exp;
      }).join("\n");
    } catch (e) {
      box.className = "result error";
      box.textContent = "Gagal memuat registry: " + e.message;
    }
  }

  function init() {
    initExpiry();
    ["expDay", "expMonth", "expYear", "expHour", "expMinute"].forEach((id) => {
      $(id).addEventListener("change", updateExpiryPreview);
    });
    $("expUnlimited").addEventListener("change", updateExpiryPreview);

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
