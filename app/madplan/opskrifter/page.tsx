import type { Metadata } from "next";
import RecipesApp from "../RecipesApp";

export const metadata: Metadata = {
  title: "Opskriftskartotek",
  description:
    "Gem familiens egne opskrifter, så madplanen kan foreslå retter, I kan lide.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function MadplanRecipesPage() {
  return <RecipesApp />;
}
