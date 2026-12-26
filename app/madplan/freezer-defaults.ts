import type { FreezerItem, FreezerUnit } from "./types";

function item(
  id: string,
  name: string,
  qty: number,
  unit: string,
  freezerKey: string,
  category: string,
): FreezerItem {
  return { id, name, qty, unit, freezerKey, category };
}

export const COMMON_FREEZER_ITEMS: Array<{
  name: string;
  unit: string;
  freezerKey: string;
  category: string;
}> = [
  { name: "Hakket oksekød", unit: "pk.", freezerKey: "hakket-okse", category: "Kød" },
  { name: "Hakket kylling", unit: "pk.", freezerKey: "hakket-kylling", category: "Kød" },
  { name: "Hakket kalv/gris", unit: "pk.", freezerKey: "hakket-kalvgris", category: "Kød" },
  { name: "Kyllingefilet", unit: "pk.", freezerKey: "kyllingefilet", category: "Kød" },
  { name: "Kyllingebryst", unit: "pk.", freezerKey: "kyllingefilet", category: "Kød" },
  { name: "Koteletter", unit: "pk.", freezerKey: "koteletter", category: "Kød" },
  { name: "Laks", unit: "pk.", freezerKey: "laks", category: "Fisk" },
  { name: "Rejer", unit: "pk.", freezerKey: "rejer", category: "Fisk" },
  { name: "Fiske nuggets", unit: "pk.", freezerKey: "fiske-nuggets", category: "Fisk" },
  { name: "Fish & Chips", unit: "pk.", freezerKey: "fish-chips", category: "Fisk" },
  { name: "Pommes frites", unit: "pk.", freezerKey: "pommes", category: "Grønt" },
  { name: "Ærter", unit: "pk.", freezerKey: "aerter", category: "Grønt" },
  { name: "Bær", unit: "pk.", freezerKey: "baer", category: "Bær" },
  { name: "Rugbrød", unit: "pk.", freezerKey: "rugbroed", category: "Brød" },
  { name: "Boller", unit: "pk.", freezerKey: "boller", category: "Brød" },
  { name: "Smør", unit: "pk.", freezerKey: "smoer", category: "Mejeri" },
  { name: "Is", unit: "pk.", freezerKey: "is", category: "Is" },
  { name: "Fryseret", unit: "pk.", freezerKey: "fryseret", category: "Færdigret" },
  { name: "Sorbet", unit: "pk.", freezerKey: "sorbet", category: "Is" },
];

export const DEFAULT_FREEZERS: FreezerUnit[] = [
  {
    id: "1",
    name: "Fryser 1",
    drawers: [
      {
        id: "f1-s1",
        name: "Blandet",
        items: [
          item("f1-s1-1", "Fiske nuggets 180g", 3, "pk.", "fiske-nuggets", "Fisk"),
          item("f1-s1-2", "Fryseret", 2, "pk.", "fryseret", "Færdigret"),
          item("f1-s1-3", "Smør", 3, "pk.", "smoer", "Mejeri"),
          item("f1-s1-4", "Sorbet", 1, "pk.", "sorbet", "Is"),
        ],
      },
      { id: "f1-s2", name: "Blandet", items: [] },
      {
        id: "f1-s3",
        name: "Kød",
        items: [
          item("f1-s3-1", "Fish & Chips 480g", 1, "pk.", "fish-chips", "Fisk"),
          item("f1-s3-2", "Hakket oksekød 300g", 3, "pk.", "hakket-okse", "Kød"),
          item("f1-s3-3", "Hakket kylling 300g", 2, "pk.", "hakket-kylling", "Kød"),
          item("f1-s3-4", "Hakket kalv/gris 300g", 2, "pk.", "hakket-kalvgris", "Kød"),
          item("f1-s3-5", "Kyllingefilet 350g", 2, "pk.", "kyllingefilet", "Kød"),
          item("f1-s3-6", "Koteletter 350g", 1, "pk.", "koteletter", "Kød"),
          item("f1-s3-7", "Rejer 300g", 1, "pk.", "rejer", "Fisk"),
        ],
      },
      { id: "f1-s4", name: "Brød", items: [] },
      { id: "f1-s5", name: "Bær", items: [] },
      { id: "f1-s6", name: "Grøntsager", items: [] },
    ],
  },
  {
    id: "2",
    name: "Fryser 2",
    drawers: [
      {
        id: "f2-s1",
        name: "Smør",
        items: [item("f2-s1-1", "Smør", 12, "pk.", "smoer", "Mejeri")],
      },
      {
        id: "f2-s2",
        name: "Is",
        items: [item("f2-s2-1", "Is", 3, "pk.", "is", "Is")],
      },
      { id: "f2-s3", name: "Brød", items: [] },
      { id: "f2-s4", name: "Blandet", items: [] },
      { id: "f2-s5", name: "Fastfood", items: [] },
      { id: "f2-s6", name: "Diverse", items: [] },
    ],
  },
];
