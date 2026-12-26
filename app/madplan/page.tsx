import type { Metadata } from "next";
import { Suspense } from "react";
import MadplanApp from "./MadplanApp";

export const metadata: Metadata = {
  title: "Madplan, tilbud og fryser",
  description:
    "Vælg butikker, ret fryseren, gem familieopskrifter og planlæg ugens aftensmad.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function MadplanPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
          <p className="text-zinc-600">Indlæser madplan…</p>
        </main>
      }
    >
      <MadplanApp />
    </Suspense>
  );
}
