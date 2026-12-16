# BAPPEDALITBANG ASSISTANT

Asisten cerdas berbasis **Next.js App Router + Google Gemini API (`@google/genai`) + TypeScript RAG** untuk mendukung pekerjaan ASN BAPPEDALITBANG dan menyediakan informasi pelayanan publik secara akurat dan terverifikasi.

**Tanpa Supabase, Firebase, MongoDB, PostgreSQL, SQLite, Pinecone, atau database eksternal.** Seluruh basis pengetahuan disimpan berbasis file (`knowledge-base/` dan `src/generated/kb-index.json`) dan diproses secara lokal sebelum deployment ke Vercel.

---

## Fitur Utama

1. **Dual Mode Chatbot (`PUBLIC` & `INTERNAL`)**:
   - **Mode `PUBLIC`**: Informasi layanan publik, persyaratan rekomendasi penelitian, permohonan data perencanaan/Musrenbang, biaya & waktu layanan, ringkasan RPJMD, serta FAQ/kontak instansi.
   - **Mode `INTERNAL`** (khusus ASN/Admin terautentikasi): SOP penyusunan Renja, pedoman SPPD, tata naskah dinas, dan template administrasi ASN.
2. **File-Based RAG Engine**:
   - Embedding dengan **`gemini-embedding-001`** (`outputDimensionality: 768`).
   - Chunking terstruktur (~700 token, overlap ~100 token) dengan preservasi nomor halaman dan bagian/pasal.
   - Vector similarity (cosine similarity) di TypeScript sisi server, mengambil maksimal 5 chunk terbaik.
   - Hanya dokumen berstatus `Published` yang digunakan, serta filter akses ketat di sisi server.
3. **Dashboard Knowledge Management (`/knowledge`, `/knowledge/[id]`, `/knowledge/status`)**:
   - Inventaris dokumen, filter kategori/mode/status, detail metadata & chunks, serta laporan status pemrosesan pipeline (khusus Administrator).
4. **Keamanan**:
   - `GEMINI_API_KEY` hanya di server (tanpa `NEXT_PUBLIC_`).
   - Autentikasi Admin & ASN menggunakan signed HTTP-only cookie (`HMAC-SHA256` + `timingSafeEqual`).
   - Rate limiting pada endpoint `/api/chat` dan `/api/auth/login`.
   - Validasi input Zod, pembatasan riwayat percakapan, sanitasi log, dan proteksi prompt injection (`<retrieved_document>` sebagai data tidak tepercaya).

---

## Struktur Folder

```text
├── app/
│   ├── api/
│   │   ├── auth/{login,logout,session}/route.ts
│   │   ├── chat/route.ts
│   │   ├── health/route.ts
│   │   └── knowledge/
│   │       ├── route.ts
│   │       ├── [id]/route.ts
│   │       └── status/route.ts
│   ├── knowledge/
│   │   ├── page.tsx
│   │   ├── [id]/page.tsx
│   │   └── status/page.tsx
│   ├── login/page.tsx
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
├── docs/
│   ├── DOCUMENT_MANAGEMENT.md
│   └── VERCEL_DEPLOYMENT.md
├── knowledge-base/
│   ├── manifest.json
│   ├── internal/{sop,regulasi,administrasi,template}/
│   └── public/{pelayanan,regulasi,faq}/
├── lib/
│   ├── chat/{engine.ts,system-prompt.ts}
│   ├── documents/{chunker.ts,parser.ts}
│   ├── gemini/{client.ts,embedding.ts}
│   ├── knowledge/{access-control.ts,loader.ts,manifest.ts,retrieval.ts}
│   ├── security/{auth.ts,rate-limit.ts,validation.ts}
│   └── config.ts
├── scripts/
│   ├── build-knowledge-base.ts
│   ├── extract-documents.ts
│   └── validate-knowledge-base.ts
├── src/generated/
│   └── kb-index.json
├── tests/
│   └── unit.test.ts
├── types/
│   └── index.ts
├── .env.example
└── next.config.ts
```

---

## Panduan Instalasi & Menjalankan Secara Lokal

### 1. Prasyarat
- Node.js 20+ (atau Node.js LTS terbaru)
- Kunci API Google Gemini (`GEMINI_API_KEY`)

### 2. Instalasi Dependensi
```bash
npm install
```

### 3. Konfigurasi Environment Variable
Salin `.env.example` menjadi `.env.local`:
```bash
cp .env.example .env.local
```
Isi nilai wajib pada `.env.local`:
- `GEMINI_API_KEY`: API Key Google Gemini Anda.
- `AUTH_SECRET`: String acak minimal 32 karakter (wajib untuk mode produksi).
- `ADMIN_USERNAME` & `ADMIN_PASSWORD`: Kredensial akun Administrator.
- `ASN_USERNAME` & `ASN_PASSWORD`: Kredensial akun ASN untuk Mode Internal.

> **Catatan Pengembangan Lokal**: Apabila `ADMIN_PASSWORD` / `ASN_PASSWORD` tidak diisi pada mode non-produksi (`NODE_ENV !== 'production'`), aplikasi menggunakan kredensial default pengembangan (`admin` / `BappedaAdmin#2026` dan `asn` / `BappedaASN#2026`). Pada mode produksi (`NODE_ENV=production`), seluruh rahasia wajib diset via environment variables.

### 4. Validasi & Build Knowledge Base
```bash
# Validasi manifest & struktur dokumen
npm run kb:validate

# Uji ekstraksi & chunking tanpa memanggil API Gemini
npx tsx scripts/build-knowledge-base.ts --dry-run

# Bangun indeks embedding (membutuhkan GEMINI_API_KEY aktif)
npm run kb:build
```

### 5. Verifikasi Kualitas & Jalankan Server
```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser.

---

## Dokumentasi Lanjutan

- [Panduan Pengelolaan Dokumen & OCR](docs/DOCUMENT_MANAGEMENT.md)
- [Panduan Deployment ke Vercel](docs/VERCEL_DEPLOYMENT.md)
