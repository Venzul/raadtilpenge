import type { Metadata } from "next";
import { Suspense } from "react";
import MadplanApp from "./MadplanApp";
import { mealPlan } from "./plan";

export const metadata: Metadata = {
  title: mealPlan.title,
  description: `${mealPlan.period}. Vælg retter og se en samlet indkøbsliste.`,
  robots: {
    index: false,
    follow: false,
  },
};

export default function MadplanPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
          <p className="text-zinc-600">Indlæser madplan…</p>
        </main>
      }
    >
      <MadplanApp />
    </Suspense>
  );
}
