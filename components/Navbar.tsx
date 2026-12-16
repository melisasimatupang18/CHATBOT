"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Building2,
  Activity,
  LogIn,
  LogOut,
  MessageSquare,
  ShieldCheck,
  User,
} from "lucide-react";
import type { UserRole } from "@/types";

export interface NavbarSessionInfo {
  authenticated: boolean;
  username?: string;
  role: UserRole;
  displayName?: string;
  publicOnlyDeployment?: boolean;
}

interface NavbarProps {
  session: NavbarSessionInfo;
  onSessionChange?: () => void;
}

export function Navbar({ session, onSessionChange }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = React.useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      onSessionChange?.();
      router.refresh();
      if (pathname.startsWith("/knowledge")) {
        router.push("/");
      }
    } finally {
      setLoggingOut(false);
    }
  };

  const navLinkClass = (active: boolean) =>
    `inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      active
        ? "bg-white/15 text-white shadow-sm"
        : "text-slate-200 hover:bg-white/10 hover:text-white"
    }`;

  return (
    <header className="sticky top-0 z-30 bg-[#0b1f3a] text-white border-b border-[#1a4073] shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 py-3">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1e4d80] to-[#0f294a] border border-[#3b76b8]/50 flex items-center justify-center shadow-inner">
              <Building2 className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="text-sm sm:text-base font-bold tracking-wide text-white leading-tight">
                BAPPEDALITBANG ASSISTANT
              </div>
              <div className="text-[11px] text-slate-300 leading-tight">
                Sistem Asisten Cerdas ASN &amp; Informasi Pelayanan Publik
              </div>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav className="flex items-center gap-1.5 flex-wrap">
            <Link href="/" className={navLinkClass(pathname === "/")}>
              <MessageSquare className="w-4 h-4" />
              <span>Chatbot</span>
            </Link>

            {session.authenticated && (
              <Link
                href="/knowledge"
                className={navLinkClass(
                  pathname === "/knowledge" ||
                    (pathname.startsWith("/knowledge/") &&
                      pathname !== "/knowledge/status")
                )}
              >
                <BookOpen className="w-4 h-4" />
                <span>Knowledge Base</span>
              </Link>
            )}

            {session.authenticated && session.role === "admin" && (
              <Link
                href="/knowledge/status"
                className={navLinkClass(pathname === "/knowledge/status")}
              >
                <Activity className="w-4 h-4" />
                <span>Status Pemrosesan</span>
              </Link>
            )}
          </nav>

          {/* Auth Controls */}
          <div className="flex items-center gap-2">
            {session.authenticated ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#112d52] border border-[#235596]/60 text-xs">
                  {session.role === "admin" ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  ) : (
                    <User className="w-3.5 h-3.5 text-sky-300" />
                  )}
                  <span className="font-semibold text-white uppercase">
                    {session.role}
                  </span>
                  <span className="text-slate-300">
                    ({session.username})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-rose-600/80 text-xs font-medium text-white transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#071529] text-xs sm:text-sm font-semibold transition-colors shadow-sm"
              >
                <LogIn className="w-4 h-4" />
                <span>Login ASN / Admin</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
