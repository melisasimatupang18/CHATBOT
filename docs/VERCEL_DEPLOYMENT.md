# Panduan Deployment ke Vercel

Aplikasi ini dirancang 100% kompatibel dengan **Vercel Serverless (Node.js runtime)** tanpa menulis data permanen ke filesystem runtime dan tanpa database eksternal.

## 1. Ketentuan Arsitektur Vercel

- Indeks pengetahuan (`src/generated/kb-index.json`) dibundel bersama fungsi serverless melalui `outputFileTracingIncludes` di `next.config.ts`.
- Dokumen sumber mentah di `knowledge-base/internal/**/*` dikecualikan dari bundle runtime publik melalui `outputFileTracingExcludes` di `next.config.ts`.
- Tidak ada fitur upload dokumen palsu pada UI; pembaruan dokumen dilakukan via Git -> `npm run kb:build` -> push -> redeploy Vercel.

## 2. Mode Deployment Publik vs Internal + Publik

### Opsi A: Deployment Khusus Publik (Dokumen Internal Tidak Masuk Indeks)
Jika Anda men-deploy instance publik terbuka dan ingin memastikan dokumen `INTERNAL` sama sekali tidak masuk ke artefak deployment:
1. Jalankan build indeks khusus publik sebelum push/deploy:
   ```bash
   npm run kb:build:public
   ```
2. Set Environment Variable di Vercel:
   ```text
   KB_PUBLIC_ONLY=true
   ```
3. Pada mode ini, `src/generated/kb-index.json` hanya memuat dokumen `PUBLIC` dan mode chat `INTERNAL` dinonaktifkan.

### Opsi B: Deployment Penuh (Public + Internal Terautentikasi)
1. Bangun indeks lengkap:
   ```bash
   npm run kb:build
   ```
2. Pastikan seluruh Environment Variables di Vercel Dashboard terisi aman (Production & Preview):
   - `GEMINI_API_KEY`
   - `GEMINI_CHAT_MODEL` (default: `gemini-2.5-flash`)
   - `GEMINI_EMBEDDING_MODEL` (default: `gemini-embedding-001`)
   - `GEMINI_EMBEDDING_DIMENSIONS` (`768`)
   - `AUTH_SECRET` (wajib minimal 32 karakter acak)
   - `ADMIN_USERNAME` & `ADMIN_PASSWORD`
   - `ASN_USERNAME` & `ASN_PASSWORD`
   - `KB_PUBLIC_ONLY=false`

## 3. Langkah Deploy

1. Commit seluruh kode beserta `src/generated/kb-index.json` ke GitHub/GitLab/Bitbucket.
2. Import repository ke Vercel Dashboard.
3. Konfigurasikan Environment Variables di atas.
4. Klik **Deploy**.
5. Verifikasi endpoint `/api/health` setelah deployment selesai.
