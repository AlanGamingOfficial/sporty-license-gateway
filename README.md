# Sporty · License Gateway

Model UI verifikasi lisensi berbasis Device ID + panel owner via GitHub Actions.

## Alur

1. User membuka `index.html`. Device ID otomatis dibuat/dibaca (dari WebView bridge `SportyBridge.getDeviceId()` atau `localStorage`).
2. User klik **Salin Device ID** → **Kontak Owner** (WhatsApp `089510293489`) mengirim Device ID.
3. Owner buka `panel.html`, tempel Device ID, klik **Generate Key**, salin key, kirim ke user via WhatsApp.
4. Owner jalankan workflow GitHub `activate.yml` (dari panel atau `gh workflow run`) untuk menyimpan **hash SHA-256** key ke `data/licenses.json`.
5. User memasukkan key di halaman verifikasi → klik **Verifikasi Lisensi**. Jika Device ID aktif & hash cocok, tombol **Masuk Sporty** aktif.

## Deploy

- Buat repo baru di GitHub, upload folder ini.
- Aktifkan **Settings → Pages → Deploy from a branch → main / root**.
- Buka `assets/config.js`, ganti `repo` menjadi `USERNAME/NAMA_REPO`.
- Pastikan workflow bisa commit: **Settings → Actions → General → Workflow permissions → Read and write permissions**.
- Pasang GitHub CLI (`gh auth login`) jika ingin menjalankan perintah dari `panel.html`.

## Keamanan

- Registry hanya menyimpan `keyHash` (SHA-256), bukan key asli.
- Key dikirim owner ke user lewat WhatsApp, bukan lewat issue/github publik.
- Untuk produksi, sebaiknya validasi dilakukan di backend/server dan key tidak pernah dikirim ke browser; versi ini adalah model UI + GitHub-based registry untuk aplikasi/game original kamu.

## Integrasi WebView Android (opsional)

```java
webView.getSettings().setJavaScriptEnabled(true);
webView.addJavascriptInterface(new Object() {
    @JavascriptInterface
    public String getDeviceId() {
        return android.provider.Settings.Secure.getString(
            getContentResolver(), android.provider.Settings.Secure.ANDROID_ID);
    }

    @JavascriptInterface
    public void onLicenseGranted(String key) {
        // lanjutkan ke aktivitas utama aplikasi
    }
}, "SportyBridge");
```

Ganti `sporty://open` di `assets/app.js` dengan deep link/aktivitas aplikasi kamu.
