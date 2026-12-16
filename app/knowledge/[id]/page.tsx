import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  FileText,
  Layers,
  ShieldAlert,
} from "lucide-react";
import { isPublicOnlyDeployment } from "@/lib/config";
import {
  canAccessKnowledgeDashboard,
  canViewDocumentRecord,
  resolveRole,
} from "@/lib/knowledge/access-control";
import { loadKnowledgeIndex } from "@/lib/knowledge/loader";
import { getServerSession } from "@/lib/security/auth";
import { Navbar } from "@/components/Navbar";

export const dynamic = "force-dynamic";

export default async function DocumentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession();
  const role = resolveRole(session);

  if (!session || !canAccessKnowledgeDashboard(role)) {
    redirect("/login");
  }

  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const index = loadKnowledgeIndex();

  const doc = index.documents.find((d) => d.id === decodedId);
  if (!doc) {
    notFound();
  }

  if (!canViewDocumentRecord(role, doc)) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar
          session={{
            authenticated: true,
            username: session.username,
            role,
            displayName: session.displayName,
            publicOnlyDeployment: isPublicOnlyDeployment(),
          }}
        />
        <main className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
          <ShieldAlert className="w-12 h-12 text-rose-600 mx-auto" />
          <h1 className="text-xl font-bold text-[#0b1f3a]">Akses Ditolak</h1>
          <p className="text-sm text-slate-600">
            Dokumen ini tidak tersedia untuk peran akun Anda ({role}).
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

  const chunks = index.chunks.filter((c) => c.documentId === doc.id);
  const processing =
    role === "admin"
      ? index.processingReport.find((r) => r.documentId === doc.id)
      : undefined;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        session={{
          authenticated: true,
          username: session.username,
          role,
          displayName: session.displayName,
          publicOnlyDeployment: isPublicOnlyDeployment(),
        }}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div>
          <Link
            href="/knowledge"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1a4073] hover:text-[#0b1f3a]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Dashboard Knowledge Base</span>
          </Link>
        </div>

        {/* Metadata Card */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                  {doc.id}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-xs font-semibold ${
                    doc.accessMode === "INTERNAL"
                      ? "bg-[#0b1f3a] text-white"
                      : "bg-sky-100 text-sky-800"
                  }`}
                >
                  {doc.accessMode}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-xs font-semibold ${
                    doc.status === "Published"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : doc.status === "Draft"
                      ? "bg-amber-50 text-amber-700 border border-amber-200"
                      : "bg-slate-100 text-slate-600 border border-slate-200"
                  }`}
                >
                  {doc.status}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#0b1f3a] flex items-start gap-2">
                <FileText className="w-6 h-6 text-[#1a4073] shrink-0 mt-1" />
                <span>{doc.title}</span>
              </h1>
              {doc.description && (
                <p className="text-sm text-slate-600">{doc.description}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4 border-t border-slate-200 text-sm">
            <div>
              <div className="text-xs text-slate-500">Nomor Dokumen</div>
              <div className="font-semibold text-slate-800">
                {doc.documentNumber}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Versi &amp; Berlaku</div>
              <div className="font-semibold text-slate-800">
                v{doc.version} (Berlaku: {doc.effectiveDate})
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Kategori &amp; Format</div>
              <div className="font-semibold text-slate-800 capitalize">
                {doc.category} ({doc.format.toUpperCase()})
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Unit Kerja</div>
              <div className="font-semibold text-slate-800">{doc.workUnit}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Jumlah Chunks / Token</div>
              <div className="font-semibold text-slate-800">
                {doc.chunkCount} chunks (~{doc.estimatedTokens} token)
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Terakhir Diproses</div>
              <div className="font-semibold text-slate-800">
                {new Date(doc.processedAt).toLocaleString("id-ID", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </div>
            </div>
          </div>

          {doc.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-800 uppercase">
                <AlertTriangle className="w-4 h-4" />
                <span>Catatan Pemrosesan</span>
              </div>
              <ul className="list-disc pl-5 text-xs text-amber-900 space-y-1">
                {doc.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {processing && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <span className="text-slate-500 block">Status Pipeline:</span>
                <strong className="text-[#0b1f3a]">
                  {processing.processingState}
                </strong>
              </div>
              <div>
                <span className="text-slate-500 block">OCR Offline:</span>
                <strong>{processing.ocrUsed ? "Ya" : "Tidak"}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">SHA-256 Hash:</span>
                <strong className="font-mono break-all">
                  {processing.contentHash?.slice(0, 16) ?? "-"}...
                </strong>
              </div>
            </div>
          )}
        </section>

        {/* Chunks Section */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-bold text-[#0b1f3a] flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#1a4073]" />
              <span>Daftar Chunks Terindeks ({chunks.length})</span>
            </h2>
          </div>

          {chunks.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              Dokumen ini tidak memiliki chunk aktif pada indeks (misalnya
              berstatus Draft/Archived atau indeks belum dibangun).
            </p>
          ) : (
            <div className="space-y-3">
              {chunks.map((chunk) => (
                <article
                  key={chunk.chunkId}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-[#0b1f3a] bg-white px-2 py-0.5 rounded border border-slate-200">
                        {chunk.chunkId}
                      </span>
                      {chunk.pageNumber !== undefined && (
                        <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-medium">
                          Halaman {chunk.pageNumber}
                        </span>
                      )}
                      {chunk.sectionOrArticle && (
                        <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-800 font-medium">
                          {chunk.sectionOrArticle}
                        </span>
                      )}
                    </div>
                    <span className="text-slate-500 font-mono">
                      ~{chunk.tokenCount} token
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                    {chunk.content}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
