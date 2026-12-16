# Chroma Strike 3D - Minimalist FPS

Game FPS 3D minimalis penuh warna (flat-shaded low-poly) dengan 4 mode permainan (Deathmatch, TDM, Capture The Flag, Sector Domination), kustomisasi kontrol HUD & keyboard, event misi Color Clash, dan dukungan penuh **Landscape** untuk Android APK.

---

## 📱 Panduan Build APK Lewat GitHub Actions

Project ini sudah dikonfigurasi agar **langsung otomatis terkunci di mode Landscape** dan **100% kompatibel tanpa error saat di-push ke GitHub Actions**.

### Cara Download APK:
1. Push atau upload seluruh isi folder project ini ke repository GitHub Anda (cabang `main` atau `master`).
2. Buka tab **Actions** di halaman repository GitHub Anda.
3. Anda akan melihat workflow **"Build Android APK (Chroma Strike 3D)"** berjalan secara otomatis.
4. Setelah selesai (tanda centang hijau), klik pada workflow run tersebut.
5. Di bagian bawah (**Artifacts**), unduh file **`ChromaStrike-3D-Android-APK`** (berisi file `app-debug.apk`).
6. Pasang file `.apk` ke HP Android Anda dan langsung mainkan dalam mode Landscape!

---

## 🛠️ Konfigurasi Khusus Android APK
- **Vite Base Path**: Menggunakan `base: './'` sehingga path file aset (`./assets/...`) tidak akan blank/404 di dalam Android WebView (`file:///android_asset/...` atau `capacitor://`).
- **Screen Orientation**:
  - `manifest.json`: `"orientation": "landscape"`
  - `index.html`: Meta tag `screen-orientation: landscape` & `x5-orientation: landscape`
  - JavaScript Auto-Lock: Memanggil `screen.orientation.lock('landscape')` secara otomatis saat aplikasi dibuka dan saat layar pertama kali disentuh.
  - Fullscreen Landscape Enforcer: Jika HP dibuka dalam posisi tegak (portrait), akan muncul layar panduan untuk memutar HP ke mode landscape.
  - AndroidManifest: Otomatis diatur ke `android:screenOrientation="sensorLandscape"`.

---

## 💻 Menjalankan di Lokal / Dev
```bash
# Install dependencies
npm install

# Jalankan server development
npm run dev

# Tes lint / tipe TypeScript
npm run lint

# Build produksi
npm run build
```
