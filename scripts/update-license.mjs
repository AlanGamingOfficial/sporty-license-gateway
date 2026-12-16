import fs from "node:fs";
import crypto from "node:crypto";

const FILE = new URL("../data/licenses.json", import.meta.url);
const deviceId = String(process.env.DEVICE_ID || "").trim().toUpperCase();
const action = String(process.env.ACTION || "activate").trim().toLowerCase();
const key = String(process.env.LICENSE_KEY || "").trim().toUpperCase();
const expiresRaw = String(process.env.EXPIRES_AT || "").trim();

let expiresAt = null;
if (expiresRaw) {
  const parsed = new Date(expiresRaw);
  if (isNaN(parsed.getTime())) throw new Error("EXPIRES_AT bukan tanggal ISO yang valid");
  expiresAt = parsed.toISOString();
}

if (!deviceId) throw new Error("DEVICE_ID wajib diisi");

const data = JSON.parse(fs.readFileSync(FILE, "utf8"));
data.licenses = Array.isArray(data.licenses) ? data.licenses : [];

const index = data.licenses.findIndex((item) => item.deviceId === deviceId);

if (action === "activate") {
  if (!key) throw new Error("LICENSE_KEY wajib diisi untuk aktivasi");
  const keyHash = crypto.createHash("sha256").update(key).digest("hex");
  const entry = {
    deviceId,
    keyHash,
    active: true,
    activatedAt: new Date().toISOString(),
    expiresAt,
    revokedAt: null
  };
  if (index >= 0) data.licenses[index] = { ...data.licenses[index], ...entry };
  else data.licenses.push(entry);
  console.log("AKTIFKAN:", deviceId, "hash:", keyHash.slice(0, 12) + "…",
    "expired:", expiresAt || "tanpa batas");
} else if (action === "revoke") {
  if (index < 0) throw new Error("Device ID tidak ditemukan di registry");
  data.licenses[index].active = false;
  data.licenses[index].revokedAt = new Date().toISOString();
  console.log("NONAKTIFKAN:", deviceId);
} else {
  throw new Error("ACTION tidak dikenal: " + action);
}

fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n", "utf8");
