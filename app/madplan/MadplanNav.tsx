"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type MadplanNavProps = {
  recipeCount: number;
};

export default function MadplanNav({ recipeCount }: MadplanNavProps) {
  const pathname = usePathname();
  const recipesActive = pathname.startsWith("/madplan/opskrifter");
  const recipeLabel =
    recipeCount === 1 ? "1 opskrift" : `${recipeCount} opskrifter`;

  return (
    <nav
      aria-label="Madplan"
      className="mb-4 flex gap-2 rounded-xl border border-zinc-200 bg-white p-1"
    >
      <Link
        href="/madplan"
        className={`flex min-h-11 flex-1 items-center justify-center rounded-lg px-3 text-sm font-medium ${
          recipesActive
            ? "text-zinc-600"
            : "bg-emerald-800 text-white"
        }`}
      >
        Madplan
      </Link>
      <Link
        href="/madplan/opskrifter"
        className={`flex min-h-11 flex-1 items-center justify-center rounded-lg px-3 text-center text-sm font-medium ${
          recipesActive
            ? "bg-emerald-800 text-white"
            : "text-zinc-600"
        }`}
      >
        Opskriftskartotek ({recipeLabel})
      </Link>
    </nav>
  );
}
