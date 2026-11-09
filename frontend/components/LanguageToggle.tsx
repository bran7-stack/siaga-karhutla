"use client";

import { Languages } from "lucide-react";
import type { Language } from "@/lib/dictionary";
import { useLanguage } from "@/lib/language-context";

const options: Array<{ value: Language; label: string; title: string }> = [
  { value: "id", label: "ID", title: "Bahasa Indonesia" },
  { value: "en", label: "EN", title: "English" },
];

export default function LanguageToggle() {
  const { language, setLanguage } = useLanguage();

  return (
    <div
      className="flex items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
      role="group"
      aria-label="Language / Bahasa"
    >
      <Languages
        className="ml-1 mr-0.5 h-3.5 w-3.5 text-slate-400"
        aria-hidden
      />
      {options.map((option) => {
        const active = language === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => setLanguage(option.value)}
            title={option.title}
            aria-pressed={active}
            className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
              active
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
