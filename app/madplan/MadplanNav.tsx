"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type MadplanNavProps = {
  recipeCount: number;
  className?: string;
};

export default function MadplanNav({ recipeCount, className }: MadplanNavProps) {
  const pathname = usePathname();
  const recipesActive = pathname.startsWith("/madplan/opskrifter");
  const recipeLabel =
    recipeCount === 1 ? "1 opskrift" : `${recipeCount} opskrifter`;

  return (
    <nav
      aria-label="Madplan"
      className={`mb-5 flex min-w-0 gap-1 rounded-full border border-[#E8E3D9] bg-white p-1 shadow-[0_6px_18px_rgba(62,48,28,0.04)] ${className ?? ""}`}
    >
      <Link
        href="/madplan"
        className={`flex min-h-11 flex-1 items-center justify-center rounded-full px-3 text-sm font-semibold transition ${
          recipesActive
            ? "text-[#6B645A] hover:bg-[#FAF8F3]"
            : "bg-[#1E7A56] text-white shadow-sm"
        }`}
      >
        Madplan
      </Link>
      <Link
        href="/madplan/opskrifter"
        className={`flex min-h-11 flex-1 items-center justify-center rounded-full px-3 text-center text-sm font-semibold transition ${
          recipesActive
            ? "bg-[#1E7A56] text-white shadow-sm"
            : "text-[#6B645A] hover:bg-[#FAF8F3]"
        }`}
      >
        Opskrifter
        <span
          className={`ml-2 hidden rounded-full px-2 py-0.5 text-[11px] font-medium sm:inline ${
            recipesActive ? "bg-white/15 text-white" : "bg-[#ECF7F1] text-[#1E7A56]"
          }`}
        >
          {recipeLabel}
        </span>
      </Link>
    </nav>
  );
}
