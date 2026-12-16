"use client";

import React from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bot,
  ChevronDown,
  ChevronUp,
  FileText,
  Globe,
  Lock,
  PlusCircle,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import type { AccessMode, ChatResponsePayload, SourceReference } from "@/types";
import { Navbar, type NavbarSessionInfo } from "@/components/Navbar";
import { FormattedMessage } from "@/components/FormattedMessage";

interface ChatItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode: AccessMode;
  sources?: SourceReference[];
  model?: string;
  timestamp: string;
}

const STORAGE_KEY = "bappedalitbang_chat_history_v1";

const PUBLIC_SUGGESTIONS = [
  "Apa saja persyaratan mengurus surat rekomendasi penelitian?",
  "Berapa biaya dan waktu penyelesaian layanan permohonan data RPJMD?",
  "Kapan jam operasional dan kontak resmi PPID BAPPEDALITBANG?",
  "Bagaimana cara mengajukan permohonan magang atau PKL mahasiswa?",
];

const INTERNAL_SUGGESTIONS = [
  "Jelaskan tahapan dan batas waktu penyusunan Renja sesuai SOP terbaru.",
  "Apa saja kelengkapan berkas SPJ perjalanan dinas (SPPD) dan batas waktunya?",
  "Bagaimana aturan paraf hierarki dan TTE pada Pedoman Tata Naskah Dinas?",
  "Tunjukkan template resmi Nota Dinas internal ASN.",
];

function SourceReferenceCard({ source }: { source: SourceReference }) {
  const [expanded, setExpanded] = React.useState(false);

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/90 p-3 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center flex-wrap gap-1.5">
            <FileText className="w-3.5 h-3.5 text-[#1a4073] shrink-0" />
            <span className="font-semibold text-[#0b1f3a]">
              {source.documentTitle}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[#0b1f3a]/10 text-[#0b1f3a] font-mono text-[10px]">
              {source.documentNumber}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px]">
              v{source.version}
            </span>
          </div>
          <div className="text-slate-600 flex flex-wrap gap-x-3 gap-y-0.5">
            <span>
              Mode:{" "}
              <strong className="text-slate-800">{source.accessMode}</strong>
            </span>
            {source.pageNumber !== undefined && (
              <span>
                Halaman:{" "}
                <strong className="text-slate-800">{source.pageNumber}</strong>
              </span>
            )}
            {source.sectionOrArticle && (
              <span>
                Bagian:{" "}
                <strong className="text-slate-800">
                  {source.sectionOrArticle}
                </strong>
              </span>
            )}
            <span>
              Relevansi:{" "}
              <strong className="text-emerald-700">
                {(source.similarity * 100).toFixed(1)}%
              </strong>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-medium shrink-0 cursor-pointer"
        >
          <span>{expanded ? "Tutup" : "Kutipan"}</span>
          {expanded ? (
            <ChevronUp className="w-3 h-3" />
          ) : (
            <ChevronDown className="w-3 h-3" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="mt-2 pt-2 border-t border-slate-200 text-slate-700 leading-relaxed whitespace-pre-wrap">
          {source.excerpt}
        </div>
      )}
    </div>
  );
}

export function ChatWorkspace({
  initialSession,
}: {
  initialSession: NavbarSessionInfo;
}) {
  const [session, setSession] = React.useState<NavbarSessionInfo>(initialSession);
  const [mode, setMode] = React.useState<AccessMode>("PUBLIC");
  const [messages, setMessages] = React.useState<ChatItem[]>([]);
  const [input, setInput] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const messagesEndRef = React.useRef<HTMLDivElement | null>(null);

  const canUseInternal =
    !session.publicOnlyDeployment &&
    session.authenticated &&
    (session.role === "admin" || session.role === "asn");

  // Load riwayat percakapan sementara dari sessionStorage
  React.useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ChatItem[];
        if (Array.isArray(parsed)) {
          setMessages(parsed.slice(-20));
        }
      }
    } catch {
      // Abaikan error storage browser
    }
  }, []);

  React.useEffect(() => {
    try {
      window.sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(messages.slice(-20))
      );
    } catch {
      // Abaikan
    }
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const refreshSession = async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as NavbarSessionInfo;
        setSession(data);
        if (!data.authenticated && mode === "INTERNAL") {
          setMode("PUBLIC");
        }
      }
    } catch {
      // Abaikan
    }
  };

  const handleModeSelect = (targetMode: AccessMode) => {
    setError(null);
    if (targetMode === "INTERNAL" && !canUseInternal) {
      setError(
        session.publicOnlyDeployment
          ? "Mode INTERNAL dinonaktifkan pada deployment khusus publik."
          : "Mode INTERNAL hanya tersedia untuk ASN dan Administrator. Silakan login terlebih dahulu."
      );
      return;
    }
    setMode(targetMode);
  };

  const handleNewConversation = () => {
    setMessages([]);
    setError(null);
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Abaikan
    }
  };

  const sendMessage = async (questionText?: string) => {
    const text = (questionText ?? input).trim();
    if (!text || loading) return;

    setError(null);
    const userMsg: ChatItem = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
      mode,
      timestamp: new Date().toISOString(),
    };

    const historyPayload = messages
      .filter((m) => m.mode === mode)
      .slice(-6)
      .map((m) => ({
        role: m.role,
        content: m.content.slice(0, 1400),
      }));

    setMessages((prev) => [...prev, userMsg]);
    if (!questionText) {
      setInput("");
    }
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          mode,
          history: historyPayload,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal memproses pertanyaan.");
        return;
      }

      const payload = data as ChatResponsePayload;
      const assistantMsg: ChatItem = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: payload.answer,
        mode: payload.mode,
        sources: payload.sources,
        model: payload.model,
        timestamp: payload.timestamp,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setError(
        "Koneksi ke server terganggu. Periksa jaringan Anda dan coba lagi."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  const suggestions =
    mode === "INTERNAL" ? INTERNAL_SUGGESTIONS : PUBLIC_SUGGESTIONS;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar session={session} onSessionChange={refreshSession} />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5">
        {/* Top Mode & Action Bar */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#0b1f3a] text-white">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                RAG Berbasis Dokumen Resmi
              </span>
              <span className="text-xs text-slate-500">
                Tanpa Database Eksternal
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-[#0b1f3a]">
              Asisten Cerdas BAPPEDALITBANG
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              {mode === "PUBLIC"
                ? "Mode PUBLIC: Informasi layanan publik, persyaratan, alur, biaya, waktu layanan, dan kontak instansi."
                : "Mode INTERNAL: SOP ASN, tata naskah dinas, SPPD, penyusunan laporan, dan template administrasi."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Switcher */}
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
              <button
                type="button"
                onClick={() => handleModeSelect("PUBLIC")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  mode === "PUBLIC"
                    ? "bg-[#0b1f3a] text-white shadow-sm"
                    : "text-slate-700 hover:text-[#0b1f3a]"
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>PUBLIC</span>
              </button>

              {!session.publicOnlyDeployment && (
                <button
                  type="button"
                  onClick={() => handleModeSelect("INTERNAL")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    mode === "INTERNAL"
                      ? "bg-[#0b1f3a] text-white shadow-sm"
                      : canUseInternal
                      ? "text-slate-700 hover:text-[#0b1f3a]"
                      : "text-slate-400 hover:text-slate-600"
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>INTERNAL ASN</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleNewConversation}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0b1f3a] transition-colors cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Percakapan Baru</span>
            </button>
          </div>
        </section>

        {/* Error Alert */}
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-start justify-between gap-3 text-sm text-rose-800">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-600" />
              <div>
                <p className="font-medium">{error}</p>
                {!session.authenticated &&
                  error.includes("INTERNAL") &&
                  !session.publicOnlyDeployment && (
                    <Link
                      href="/login"
                      className="inline-block mt-1 text-xs font-semibold underline text-[#0b1f3a]"
                    >
                      Masuk sebagai ASN / Administrator &rarr;
                    </Link>
                  )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs font-semibold text-rose-700 hover:text-rose-900 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Chat Container */}
        <section className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden min-h-[460px]">
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4">
                <div className="w-14 h-14 rounded-2xl bg-[#0b1f3a] text-white flex items-center justify-center shadow-md mb-4">
                  <Bot className="w-7 h-7 text-amber-400" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-[#0b1f3a]">
                  Selamat Datang di BAPPEDALITBANG ASSISTANT
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 max-w-xl mt-1.5">
                  Ajukan pertanyaan terkait{" "}
                  {mode === "PUBLIC"
                    ? "layanan rekomendasi penelitian, permohonan data perencanaan, regulasi daerah, atau kontak instansi."
                    : "SOP Renja, tata naskah dinas, SPPD ASN, atau template administrasi internal."}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-6 max-w-2xl w-full text-left">
                  {suggestions.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => void sendMessage(item)}
                      disabled={loading}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-[#0b1f3a]/5 hover:border-[#1a4073]/40 text-xs sm:text-sm text-slate-700 transition-colors cursor-pointer"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {msg.role === "assistant" && (
                    <div className="w-8 h-8 rounded-lg bg-[#0b1f3a] text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-4 h-4 text-amber-400" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 ${
                      msg.role === "user"
                        ? "bg-[#0b1f3a] text-white rounded-br-sm"
                        : "bg-slate-50 border border-slate-200 text-slate-800 rounded-bl-sm"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1.5 text-[11px] opacity-80">
                      <span className="font-semibold">
                        {msg.role === "user"
                          ? "Anda"
                          : "BAPPEDALITBANG ASSISTANT"}
                      </span>
                      <span
                        className={`px-1.5 py-0.2 rounded text-[10px] font-medium ${
                          msg.role === "user"
                            ? "bg-white/15 text-white"
                            : "bg-[#0b1f3a]/10 text-[#0b1f3a]"
                        }`}
                      >
                        {msg.mode}
                      </span>
                    </div>

                    {msg.role === "user" ? (
                      <p className="text-sm whitespace-pre-wrap leading-relaxed">
                        {msg.content}
                      </p>
                    ) : (
                      <FormattedMessage content={msg.content} />
                    )}

                    {/* Referensi Sumber */}
                    {msg.role === "assistant" &&
                      msg.sources &&
                      msg.sources.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-slate-200 space-y-2">
                          <div className="text-xs font-bold text-[#0b1f3a] uppercase tracking-wider">
                            Referensi Sumber Resmi ({msg.sources.length})
                          </div>
                          <div className="space-y-2">
                            {msg.sources.map((src) => (
                              <SourceReferenceCard
                                key={src.chunkId}
                                source={src}
                              />
                            ))}
                          </div>
                        </div>
                      )}
                  </div>

                  {msg.role === "user" && (
                    <div className="w-8 h-8 rounded-lg bg-slate-200 text-[#0b1f3a] flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                </div>
              ))
            )}

            {loading && (
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#0b1f3a] text-white flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4 text-amber-400" />
                </div>
                <div className="rounded-2xl rounded-bl-sm bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-600 flex items-center gap-2">
                  <span className="inline-flex gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#0b1f3a] animate-bounce [animation-delay:-0.3s]" />
                    <span className="w-2 h-2 rounded-full bg-[#0b1f3a] animate-bounce [animation-delay:-0.15s]" />
                    <span className="w-2 h-2 rounded-full bg-[#0b1f3a] animate-bounce" />
                  </span>
                  <span>
                    Menelusuri dokumen resmi ({mode}) dan menyusun jawaban...
                  </span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Composer */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-slate-200 bg-slate-50/70 p-3 sm:p-4"
          >
            <div className="flex items-end gap-2.5">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  mode === "PUBLIC"
                    ? "Tulis pertanyaan layanan publik BAPPEDALITBANG..."
                    : "Tulis pertanyaan administrasi ASN, SOP, atau regulasi internal..."
                }
                rows={2}
                maxLength={2000}
                disabled={loading}
                className="flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1a4073] focus:border-transparent disabled:bg-slate-100"
              />
              <button
                type="submit"
                disabled={loading || input.trim().length < 2}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-[#0b1f3a] hover:bg-[#163a63] text-white text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shrink-0 shadow-sm"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Kirim</span>
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>
                Tekan <kbd className="px-1 py-0.5 rounded bg-slate-200">Enter</kbd>{" "}
                untuk kirim,{" "}
                <kbd className="px-1 py-0.5 rounded bg-slate-200">
                  Shift+Enter
                </kbd>{" "}
                baris baru.
              </span>
              <span>
                Jawaban bersumber dari dokumen berstatus Published pada indeks
                resmi.
              </span>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
