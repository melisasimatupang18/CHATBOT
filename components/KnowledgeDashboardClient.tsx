"use client";

import React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileStack,
  Search,
} from "lucide-react";
import type { KnowledgeBaseBuildStats, KnowledgeDocumentRecord } from "@/types";
import { Navbar, type NavbarSessionInfo } from "@/components/Navbar";

interface Props {
  session: NavbarSessionInfo;
  generatedAt: string;
  stats: KnowledgeBaseBuildStats;
  documents: KnowledgeDocumentRecord[];
}

function StatusBadge({ status }: { status: KnowledgeDocumentRecord["status"] }) {
  if (status === "Published") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
        <CheckCircle2 className="w-3 h-3" />
        Published
      </span>
    );
  }
  if (status === "Draft") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
        <Clock className="w-3 h-3" />
        Draft
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
      Archived
    </span>
  );
}

export function KnowledgeDashboardClient({
  session,
  generatedAt,
  stats,
  documents,
}: Props) {
  const [search, setSearch] = React.useState("");
  const [modeFilter, setModeFilter] = React.useState<string>("ALL");
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("ALL");

  const categories = React.useMemo(() => {
    return Array.from(new Set(documents.map((d) => d.category))).sort();
  }, [documents]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((doc) => {
      if (modeFilter !== "ALL" && doc.accessMode !== modeFilter) return false;
      if (statusFilter !== "ALL" && doc.status !== statusFilter) return false;
      if (categoryFilter !== "ALL" && doc.category !== categoryFilter)
        return false;
      if (!q) return true;
      return (
        doc.id.toLowerCase().includes(q) ||
        doc.title.toLowerCase().includes(q) ||
        doc.documentNumber.toLowerCase().includes(q) ||
        doc.workUnit.toLowerCase().includes(q)
      );
    });
  }, [documents, search, modeFilter, statusFilter, categoryFilter]);

  const indexMissing =
    documents.length === 0 && generatedAt === new Date(0).toISOString();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar session={session} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#0b1f3a] flex items-center gap-2.5">
              <BookOpen className="w-6 h-6 text-[#1a4073]" />
              <span>Dashboard Knowledge Management</span>
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Inventaris dokumen, metadata, versi, status publikasi, dan jumlah
              chunk terindeks.
            </p>
          </div>

          {session.role === "admin" && (
            <Link
              href="/knowledge/status"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0b1f3a] hover:bg-[#163a63] text-white text-sm font-semibold transition-colors shadow-sm"
            >
              <Activity className="w-4 h-4 text-amber-400" />
              <span>Lihat Status Pemrosesan</span>
            </Link>
          )}
        </div>

        {/* Notice if index not built yet */}
        {indexMissing && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
            <div>
              <p className="font-semibold">
                Knowledge Index (<code>src/generated/kb-index.json</code>) belum
                dibangun.
              </p>
              <p className="mt-1 text-xs text-amber-800">
                Jalankan <code>npm run kb:validate</code> dan{" "}
                <code>npm run kb:build</code> secara lokal dengan{" "}
                <code>GEMINI_API_KEY</code> aktif, lalu commit dan redeploy ke
                Vercel.
              </p>
            </div>
          </div>
        )}

        {/* KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Dokumen Terlihat
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-[#0b1f3a]">
                {documents.length}
              </span>
              <span className="text-xs text-slate-500">
                dari {stats.totalManifestDocuments} manifest
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Status Published
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-emerald-700">
                {documents.filter((d) => d.status === "Published").length}
              </span>
              <span className="text-xs text-slate-500">aktif untuk RAG</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Total Chunks Vector
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-[#1a4073]">
                {documents.reduce((acc, d) => acc + d.chunkCount, 0)}
              </span>
              <span className="text-xs text-slate-500">
                {stats.embeddingDimensions} dims
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              Pembaruan Indeks
            </div>
            <div className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
              <FileStack className="w-4 h-4 text-[#1a4073]" />
              <span>
                {indexMissing
                  ? "Belum dibuild"
                  : new Date(generatedAt).toLocaleString("id-ID", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
              </span>
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari ID, judul, nomor, unit..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1a4073]"
            />
          </div>

          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4073]"
          >
            <option value="ALL">Semua Mode Akses</option>
            <option value="PUBLIC">PUBLIC</option>
            <option value="INTERNAL">INTERNAL</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4073]"
          >
            <option value="ALL">Semua Status</option>
            <option value="Published">Published</option>
            <option value="Draft">Draft</option>
            <option value="Archived">Archived</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1a4073]"
          >
            <option value="ALL">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </section>

        {/* Table */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-[#0b1f3a] text-white text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Dokumen</th>
                  <th className="px-4 py-3 text-left font-semibold">
                    Kategori / Mode
                  </th>
                  <th className="px-4 py-3 text-left font-semibold">
                    Versi &amp; Berlaku
                  </th>
                  <th className="px-4 py-3 text-left font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Chunks</th>
                  <th className="px-4 py-3 text-left font-semibold">
                    Diperbarui
                  </th>
                  <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      Tidak ada dokumen yang cocok dengan filter saat ini.
                    </td>
                  </tr>
                ) : (
                  filtered.map((doc) => (
                    <tr
                      key={doc.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-4 py-3.5 align-top">
                        <div className="font-semibold text-[#0b1f3a]">
                          {doc.title}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                            {doc.id}
                          </span>
                          <span>{doc.documentNumber}</span>
                          <span className="uppercase">{doc.format}</span>
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          {doc.workUnit}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-col gap-1 items-start">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                              doc.accessMode === "INTERNAL"
                                ? "bg-[#0b1f3a] text-white"
                                : "bg-sky-100 text-sky-800"
                            }`}
                          >
                            {doc.accessMode}
                          </span>
                          <span className="text-xs text-slate-600 capitalize">
                            {doc.category}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top text-xs text-slate-700">
                        <div className="font-semibold">v{doc.version}</div>
                        <div className="text-slate-500 mt-0.5">
                          Berlaku: {doc.effectiveDate}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <StatusBadge status={doc.status} />
                      </td>

                      <td className="px-4 py-3.5 align-top text-right font-mono text-xs text-slate-800">
                        {doc.chunkCount}
                      </td>

                      <td className="px-4 py-3.5 align-top text-xs text-slate-600">
                        {new Date(doc.updatedAt).toLocaleDateString("id-ID", {
                          dateStyle: "medium",
                        })}
                      </td>

                      <td className="px-4 py-3.5 align-top text-right">
                        <Link
                          href={`/knowledge/${encodeURIComponent(doc.id)}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-[#0b1f3a] hover:text-white hover:border-[#0b1f3a] text-xs font-semibold text-[#0b1f3a] transition-colors"
                        >
                          <span>Detail</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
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
