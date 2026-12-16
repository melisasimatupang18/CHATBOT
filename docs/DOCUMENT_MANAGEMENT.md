# Panduan Pengelolaan Dokumen Knowledge Base

Basis pengetahuan BAPPEDALITBANG dikelola melalui Git repository pada folder `knowledge-base/` tanpa database eksternal.

## 1. Struktur Folder

```text
knowledge-base/
├── manifest.json
├── internal/
│   ├── sop/
│   ├── regulasi/
│   ├── administrasi/
│   └── template/
└── public/
    ├── pelayanan/
    ├── regulasi/
    └── faq/
```

## 2. Format Dokumen yang Didukung

- **Markdown (`.md`)** — Format utama yang direkomendasikan karena menjaga struktur Bab, Pasal, dan penanda `[HALAMAN N]`.
- **Plain Text (`.txt`)** — Cocok untuk FAQ terstruktur.
- **PDF (`.pdf`)** — Diekstrak per halaman menggunakan `pdf-parse`.
- **Word (`.docx`)** — Diekstrak menggunakan `mammoth`.
- **Excel (`.xlsx`)** — Diekstrak per sheet menjadi tabel Markdown menggunakan `exceljs`.

### Penanganan PDF Hasil Scan (OCR Offline)
Apabila file PDF berisi gambar hasil scan (teks terdeteksi kurang dari 40 karakter per halaman), pipeline akan menandai dokumen sebagai `needs_ocr` agar tidak menghasilkan chunk kosong/sampah.

Langkah penanganan:
1. Jalankan OCR secara offline menggunakan alat lokal (mis. Tesseract OCR) pada PDF tersebut dan simpan hasilnya ke file `.txt` dengan penanda `[HALAMAN 1]`, `[HALAMAN 2]`, dst.
2. Cantumkan `ocrSidecarPath` pada entri dokumen di `knowledge-base/manifest.json` (relatif terhadap `knowledge-base/`).
3. Jalankan ulang `npm run kb:validate` dan `npm run kb:build`.

## 3. Menambah atau Memperbarui Dokumen

1. Letakkan file dokumen di folder sesuai hak aksesnya (`internal/...` atau `public/...`).
2. Daftarkan atau perbarui metadata pada `knowledge-base/manifest.json`:
   - `id`: ID unik dokumen (mis. `PUB-PLY-005`).
   - `title`: Nama resmi dokumen.
   - `category`: `sop`, `regulasi`, `administrasi`, `template` (internal) atau `pelayanan`, `regulasi`, `faq` (public).
   - `accessMode`: `"INTERNAL"` atau `"PUBLIC"`.
   - `documentNumber`: Nomor dokumen resmi.
   - `version`: Versi dokumen (mis. `"1.0"`).
   - `effectiveDate`: Tanggal berlaku format `YYYY-MM-DD`.
   - `status`: `"Published"`, `"Draft"`, atau `"Archived"`. **Hanya dokumen `Published` yang diindeks dan dijawab oleh RAG.**
   - `workUnit`: Nama bidang/unit kerja penerbit.
   - `filePath`: Path relatif terhadap `knowledge-base/`.
   - `format`: `"md"`, `"txt"`, `"pdf"`, `"docx"`, atau `"xlsx"`.
3. Validasi & build ulang indeks secara lokal:
   ```bash
   npm run kb:validate
   npm run kb:build
   ```
4. Periksa hasil pada `/knowledge/status` (login sebagai admin), lalu commit perubahan ke Git (`knowledge-base/` dan `src/generated/kb-index.json`) dan lakukan deployment ulang.
