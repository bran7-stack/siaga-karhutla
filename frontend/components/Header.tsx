"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Flame, Map } from "lucide-react";
import LanguageToggle from "@/components/LanguageToggle";
import { useLanguage } from "@/lib/language-context";

export default function Header() {
  const pathname = usePathname();
  const { t } = useLanguage();

  const links = [
    { href: "/map", label: t.nav.map, icon: Map },
    { href: "/notifications", label: t.nav.notifications, icon: Bell },
  ];

  return (
    <header className="sticky top-0 z-[1100] border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
        <Link href="/map" className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-red-500 to-orange-500 text-white shadow-sm shadow-red-500/30">
            <Flame className="h-5 w-5" strokeWidth={2.2} />
          </span>
          <span className="hidden min-w-0 min-[420px]:block">
            <span className="block truncate text-sm font-bold tracking-tight text-slate-900">
              {t.brand.name}
            </span>
            <span className="hidden truncate text-[11px] text-slate-500 sm:block">
              {t.brand.tagline}
            </span>
          </span>
        </Link>

        <nav className="ml-1 flex items-center gap-0.5 rounded-xl bg-slate-100/80 p-1 sm:ml-6 sm:gap-1">
          {links.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 sm:text-sm ${
                  active
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 lg:inline-flex">
            <span className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-emerald-500" />
            {t.brand.prototype}
          </span>
          <LanguageToggle />
        </div>
      </div>
    </header>
  );
}
