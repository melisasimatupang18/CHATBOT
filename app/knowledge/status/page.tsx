import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  ShieldAlert,
  Terminal,
} from "lucide-react";
import { isPublicOnlyDeployment } from "@/lib/config";
import {
  canViewProcessingStatus,
  resolveRole,
} from "@/lib/knowledge/access-control";
import { loadKnowledgeIndex } from "@/lib/knowledge/loader";
import { getServerSession } from "@/lib/security/auth";
import { Navbar } from "@/components/Navbar";

export const dynamic = "force-dynamic";

export default async function ProcessingStatusPage() {
  const session = await getServerSession();
  const role = resolveRole(session);

  if (!session) {
    redirect("/login");
  }

  const sessionInfo = {
    authenticated: true,
    username: session.username,
    role,
    displayName: session.displayName,
    publicOnlyDeployment: isPublicOnlyDeployment(),
  };

  if (!canViewProcessingStatus(role)) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar session={sessionInfo} />
        <main className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
          <ShieldAlert className="w-12 h-12 text-amber-600 mx-auto" />
          <h1 className="text-xl font-bold text-[#0b1f3a]">
            Khusus Administrator
          </h1>
          <p className="text-sm text-slate-600">
            Halaman Status Pemrosesan Knowledge Base hanya dapat diakses oleh
            akun dengan peran <strong>admin</strong>.
          </p>
          <Link
            href="/knowledge"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0b1f3a] text-white text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Dashboard</span>
          </Link>
        </main>
      </div>
    );
  }

  const index = loadKnowledgeIndex();
  const { stats, processingReport, generatedAt } = index;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar session={sessionInfo} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <Link
              href="/knowledge"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1a4073] hover:text-[#0b1f3a] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Dashboard Knowledge Base</span>
            </Link>
            <h1 className="text-xl sm:text-2xl font-bold text-[#0b1f3a] flex items-center gap-2.5">
              <Activity className="w-6 h-6 text-[#1a4073]" />
              <span>Status Pemrosesan &amp; Pipeline Embedding</span>
            </h1>
          </div>
        </div>

        {/* Config & Stats */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs text-slate-500 font-medium">
              Model Embedding
            </div>
            <div className="mt-1.5 flex items-center gap-2 font-bold text-[#0b1f3a]">
              <Cpu className="w-4 h-4 text-[#1a4073]" />
              <span>{stats.embeddingModel}</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Dimensi: {stats.embeddingDimensions}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs text-slate-500 font-medium">
              Konfigurasi Chunking
            </div>
            <div className="mt-1.5 font-bold text-[#0b1f3a]">
              ~{stats.targetChunkTokens} token / chunk
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Overlap: ~{stats.chunkOverlapTokens} token
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs text-slate-500 font-medium">
              Hasil Pemrosesan
            </div>
            <div className="mt-1.5 font-bold text-emerald-700">
              {stats.indexedDocuments} berhasil / {stats.failedDocuments} gagal
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Dilewati (non-Published): {stats.skippedUnpublished} | OCR:{" "}
              {stats.needsOcrDocuments}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs text-slate-500 font-medium">
              Waktu Build Terakhir
            </div>
            <div className="mt-1.5 font-bold text-slate-800 text-sm">
              {generatedAt === new Date(0).toISOString()
                ? "Belum pernah dibuild"
                : new Date(generatedAt).toLocaleString("id-ID", {
                    dateStyle: "medium",
                    timeStyle: "medium",
                  })}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Durasi: {stats.buildDurationMs} ms
            </div>
          </div>
        </section>

        {/* Vercel Read-Only Notice & Git Workflow */}
        <section className="rounded-2xl border border-[#1a4073]/30 bg-[#0b1f3a] text-white p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-400">
            <Terminal className="w-4 h-4" />
            <span>Alur Pembaruan Knowledge Base (Git + Vercel)</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
            Aplikasi ini kompatibel dengan arsitektur serverless Vercel tanpa
            database eksternal dan tidak menulis file permanen saat runtime.
            Untuk menambah atau memperbarui dokumen: perbarui file pada{" "}
            <code className="px-1.5 py-0.5 rounded bg-white/10">
              knowledge-base/
            </code>{" "}
            dan{" "}
            <code className="px-1.5 py-0.5 rounded bg-white/10">
              manifest.json
            </code>
            , jalankan{" "}
            <code className="px-1.5 py-0.5 rounded bg-white/10">
              npm run kb:validate
            </code>{" "}
            dan{" "}
            <code className="px-1.5 py-0.5 rounded bg-white/10">
              npm run kb:build
            </code>{" "}
            di lingkungan lokal/CI, lalu commit{" "}
            <code className="px-1.5 py-0.5 rounded bg-white/10">
              src/generated/kb-index.json
            </code>{" "}
            ke Git dan lakukan deployment ulang ke Vercel.
          </p>
        </section>

        {/* Processing Report Table */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-[#0b1f3a]">
              Log Pemrosesan per Dokumen ({processingReport.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">ID</th>
                  <th className="px-4 py-3 text-left font-semibold">Dokumen</th>
                  <th className="px-4 py-3 text-left font-semibold">Status</th>
                  <th className="px-4 py-3 text-left font-semibold">
                    State Pipeline
                  </th>
                  <th className="px-4 py-3 text-right font-semibold">Chunks</th>
                  <th className="px-4 py-3 text-right font-semibold">
                    Token Est.
                  </th>
                  <th className="px-4 py-3 text-left font-semibold">
                    Peringatan / Error
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {processingReport.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      Belum ada laporan pemrosesan. Jalankan{" "}
                      <code>npm run kb:build</code> terlebih dahulu.
                    </td>
                  </tr>
                ) : (
                  processingReport.map((item) => (
                    <tr key={item.documentId} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs text-slate-700 align-top">
                        {item.documentId}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="font-semibold text-[#0b1f3a]">
                          {item.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {item.accessMode} | {item.format.toUpperCase()} | v
                          {item.version}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs align-top">
                        {item.status}
                      </td>
                      <td className="px-4 py-3 text-xs align-top">
                        {item.processingState === "success" ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            success
                          </span>
                        ) : item.processingState === "failed" ? (
                          <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                            <AlertCircle className="w-3.5 h-3.5" />
                            failed
                          </span>
                        ) : (
                          <span className="text-amber-700 font-semibold">
                            {item.processingState}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs align-top">
                        {item.chunkCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs align-top">
                        {item.estimatedTokens}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 align-top max-w-xs">
                        {item.error ? (
                          <span className="text-rose-700 font-medium">
                            {item.error}
                          </span>
                        ) : item.warnings.length > 0 ? (
                          <ul className="list-disc pl-4 space-y-0.5">
                            {item.warnings.map((w, idx) => (
                              <li key={idx}>{w}</li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
