import type { PantryShelf } from "./types";

export type PantryTemplate = {
  name: string;
  unit: string;
  pantryKey: string;
  category: string;
  shelfId: string;
  aliases: string[];
};

export const COMMON_PANTRY_ITEMS: PantryTemplate[] = [
  {
    name: "Hakkede tomater (dåse)",
    unit: "dåse",
    pantryKey: "hakkede-tomater",
    category: "Dåsemad",
    shelfId: "p-s1",
    aliases: ["hakkede tomater", "tomater på dåse", "dåsetomater", "flåede tomater"],
  },
  {
    name: "Kokosmælk",
    unit: "dåse",
    pantryKey: "kokosmaelk",
    category: "Dåsemad",
    shelfId: "p-s1",
    aliases: ["kokosmælk", "kokos mælk"],
  },
  {
    name: "Tun på dåse",
    unit: "dåse",
    pantryKey: "tun",
    category: "Dåsemad",
    shelfId: "p-s1",
    aliases: ["tun på dåse", "tun"],
  },
  {
    name: "Majs",
    unit: "dåse",
    pantryKey: "majs",
    category: "Dåsemad",
    shelfId: "p-s1",
    aliases: ["majs", "majskerner"],
  },
  {
    name: "Kidneybønner",
    unit: "dåse",
    pantryKey: "kidneyboenner",
    category: "Dåsemad",
    shelfId: "p-s1",
    aliases: ["kidneybønner", "bønner"],
  },
  {
    name: "Tomatpuré",
    unit: "dåse",
    pantryKey: "tomatpure",
    category: "Dåsemad",
    shelfId: "p-s1",
    aliases: ["tomatpuré", "tomatpure"],
  },
  {
    name: "Hvedemel",
    unit: "pk.",
    pantryKey: "hvedemel",
    category: "Bagning",
    shelfId: "p-s2",
    aliases: ["hvedemel", "mel"],
  },
  {
    name: "Sukker",
    unit: "pk.",
    pantryKey: "sukker",
    category: "Bagning",
    shelfId: "p-s2",
    aliases: ["sukker"],
  },
  {
    name: "Spaghetti/pasta",
    unit: "pk.",
    pantryKey: "pasta",
    category: "Pasta",
    shelfId: "p-s3",
    aliases: ["spaghetti", "pasta", "lasagneplader"],
  },
  {
    name: "Ris",
    unit: "pk.",
    pantryKey: "ris",
    category: "Pasta",
    shelfId: "p-s3",
    aliases: ["ris"],
  },
  {
    name: "Tortillas",
    unit: "pk.",
    pantryKey: "tortillas",
    category: "Pasta",
    shelfId: "p-s3",
    aliases: ["tortillas", "tortilla"],
  },
  {
    name: "Ketchup",
    unit: "flaske",
    pantryKey: "ketchup",
    category: "Saucer",
    shelfId: "p-s4",
    aliases: ["ketchup"],
  },
  {
    name: "Remoulade",
    unit: "glas",
    pantryKey: "remoulade",
    category: "Saucer",
    shelfId: "p-s4",
    aliases: ["remoulade"],
  },
  {
    name: "Soya",
    unit: "flaske",
    pantryKey: "soya",
    category: "Saucer",
    shelfId: "p-s4",
    aliases: ["soya", "sojasauce", "soya sauce"],
  },
  {
    name: "Olivenolie",
    unit: "flaske",
    pantryKey: "olivenolie",
    category: "Saucer",
    shelfId: "p-s4",
    aliases: ["olivenolie", "olie"],
  },
  {
    name: "Syltede agurker",
    unit: "glas",
    pantryKey: "syltede-agurker",
    category: "Syltet",
    shelfId: "p-s5",
    aliases: ["syltede agurker", "syltet agurk", "asier"],
  },
  {
    name: "Ristede løg",
    unit: "pk.",
    pantryKey: "ristede-loeg",
    category: "Syltet",
    shelfId: "p-s5",
    aliases: ["ristede løg"],
  },
  {
    name: "Karry",
    unit: "glas",
    pantryKey: "karry",
    category: "Syltet",
    shelfId: "p-s5",
    aliases: ["karry"],
  },
  {
    name: "Oksebouillon",
    unit: "pk.",
    pantryKey: "oksebouillon",
    category: "Syltet",
    shelfId: "p-s5",
    aliases: ["oksebouillon", "bouillon"],
  },
  {
    name: "Hønsebouillon",
    unit: "pk.",
    pantryKey: "hoensebouillon",
    category: "Syltet",
    shelfId: "p-s5",
    aliases: ["hønsebouillon", "hønse bouillon", "bouillon"],
  },
];

export const DEFAULT_PANTRY: PantryShelf[] = [
  { id: "p-s1", name: "Dåsemad & konserves", items: [] },
  { id: "p-s2", name: "Mel, sukker & bagning", items: [] },
  { id: "p-s3", name: "Pasta, ris & tortillas", items: [] },
  { id: "p-s4", name: "Ketchup, saucer & tilbehør", items: [] },
  { id: "p-s5", name: "Syltede varer & krydderier", items: [] },
  { id: "p-s6", name: "Diverse", items: [] },
];

export function pantryTemplateForName(name: string): PantryTemplate | undefined {
  const needle = name.trim().toLowerCase();
  return COMMON_PANTRY_ITEMS.find(
    (item) =>
      item.name.toLowerCase() === needle ||
      item.aliases.some((alias) => alias === needle),
  );
}

export function slugPantryKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "oe")
    .replace(/å/g, "aa")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "vare";
}
