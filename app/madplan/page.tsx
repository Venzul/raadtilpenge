import type { Metadata } from "next";
import { Suspense } from "react";
import MadplanApp from "./MadplanApp";

export const metadata: Metadata = {
  title: "Madplan",
  description:
    "Vælg butikker, ret fryser og tørlager, gem familieopskrifter og planlæg ugens aftensmad.",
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
          <p className="text-[#6B645A]">Indlæser madplan…</p>
        </main>
      }
    >
      <MadplanApp />
    </Suspense>
  );
}
