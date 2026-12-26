export type BuiltinRecipeDetails = {
  prepMinutes: number;
  steps: string[];
};

export const BUILTIN_RECIPE_DETAILS: Record<string, BuiltinRecipeDetails> = {
  "boef-bloede-loeg": {
    prepMinutes: 40,
    steps: [
      "Skræl kartoflerne, skær dem i både, og kog dem møre i letsaltet vand.",
      "Pil løgene, skær dem i ringe, og steg dem bløde og gyldne i smør på en pande ved middel varme.",
      "Form 4 hakkebøffer af det hakkede oksekød, krydr med salt og peber, og steg dem 3–4 minutter på hver side.",
      "Lav en hurtig brun sovs af pandens stegesky, lidt mel og vand eller mælk.",
      "Varm ærterne, og server hakkebøfferne med kartofler, bløde løg, sovs og ærter.",
    ],
  },
  bolognese: {
    prepMinutes: 35,
    steps: [
      "Hak løg og gulerødder fint. Sæt en gryde med vand over til spaghetti.",
      "Brun det hakkede oksekød i lidt olie, til det er gennemstegt, og tilsæt løg og gulerødder.",
      "Hæld hakkede tomater og de halverede blommetomater i, krydr med salt, peber og evt. oregano, og lad sovsen simre 15–20 minutter.",
      "Kog spaghetti efter pakken, og gem lidt pastavand.",
      "Vend pastaen med sovsen, spæd evt. med pastavand, og server med revet ost.",
    ],
  },
  burgere: {
    prepMinutes: 35,
    steps: [
      "Tænd ovnen på 220 °C, og bred pommes frites ud på en bageplade.",
      "Form 4 bøffer af det hakkede oksekød, krydr med salt og peber, og steg dem på en varm pande.",
      "Bag fritterne, til de er gyldne, og vend dem undervejs.",
      "Skyl salat, agurk og tomat, og lun burgerbollerne kort.",
      "Saml burgerne med bøf og grønt, og server med ovnfritterne.",
    ],
  },
  "kylling-karry": {
    prepMinutes: 30,
    steps: [
      "Kog ris efter pakken. Skær kyllingefileten i mundrette stykker.",
      "Hak løg, og skær æble og gulerod i små tern.",
      "Brun kyllingen i lidt olie, tilsæt løg, æble, gulerod og mild karry, og steg et par minutter.",
      "Hæld fløde i, lad retten simre 8–10 minutter, og smag til med salt.",
      "Server den cremede kylling over risene.",
    ],
  },
  "kylling-ovn": {
    prepMinutes: 40,
    steps: [
      "Tænd ovnen på 200 °C. Skær kartoflerne i både, og læg dem i et fad.",
      "Læg kyllingefileterne ovenpå, dryp med lidt olie eller smør, og krydr med salt og peber.",
      "Bag fadet 20 minutter, tilsæt broccoli i buketter, og bag 12–15 minutter mere, til kyllingen er gennemstegt.",
      "Tjek, at kartoflerne er møre, og lad fadet hvile et par minutter.",
      "Server direkte fra fadet.",
    ],
  },
  "kyllingefars-pasta": {
    prepMinutes: 25,
    steps: [
      "Kog pasta efter pakken. Riv squash og gulerod groft.",
      "Brun det hakkede kyllingekød på en pande, til det er gennemstegt.",
      "Tilsæt squash, gulerod og majs, og steg 4–5 minutter, til grøntsagerne er møre.",
      "Vend pastaen i panden med lidt pastavand, og smag til med salt og peber.",
      "Server med det samme.",
    ],
  },
  frikadeller: {
    prepMinutes: 40,
    steps: [
      "Kog kartoflerne møre. Riv løget fint, og rør det sammen med farsen, salt og peber.",
      "Form frikadeller med en ske, og steg dem gyldne i smør på en pande, ca. 4 minutter på hver side.",
      "Tag frikadellerne af panden, og lav brun sovs af stegeskyen, lidt mel og vand eller mælk.",
      "Smag sovsen til, og varm den godt igennem.",
      "Server frikadeller med kartofler og brun sovs.",
    ],
  },
  millionboef: {
    prepMinutes: 35,
    steps: [
      "Kog kartoflerne, og mos dem med lidt mælk, smør, salt og peber.",
      "Hak løget, og brun det sammen med det hakkede kalv/gris på en pande.",
      "Drys lidt mel over, rør rundt, og tilsæt bouillon lidt ad gangen, til sovsen er jævn.",
      "Lad millionbøffen simre 8–10 minutter, og smag til.",
      "Server med kartoffelmos.",
    ],
  },
  koteletter: {
    prepMinutes: 35,
    steps: [
      "Kog kartoflerne møre. Dup koteletterne tørre, og krydr med salt og peber.",
      "Steg koteletterne i smør på en pande, 4–5 minutter på hver side, til de er gennemstegte.",
      "Varm ærterne, og rør dem med en smørklat eller lidt mælk, så de bliver stuvede.",
      "Lad koteletterne hvile et par minutter.",
      "Server med kartofler og stuvede ærter.",
    ],
  },
  fiskenuggets: {
    prepMinutes: 25,
    steps: [
      "Tænd ovnen efter pakken på fiskenuggets og evt. pommes frites. Skær ellers kartofler i både.",
      "Bag fiskenuggets og kartofler/fritter, til de er gyldne og gennemvarme.",
      "Kog eller damp ærterne de sidste minutter.",
      "Sæt remoulade frem.",
      "Server fiskenuggets med ovnkartofler, ærter og remoulade.",
    ],
  },
  "fish-chips": {
    prepMinutes: 25,
    steps: [
      "Tænd ovnen, og bag Fish & Chips efter anvisningen på pakken.",
      "Kog eller damp ærterne, mens fisken bager.",
      "Skær citron i både.",
      "Tjek, at fisken er gennemvarm og sprød.",
      "Server Fish & Chips med ærter og citron.",
    ],
  },
  "rejer-pasta": {
    prepMinutes: 20,
    steps: [
      "Kog pasta efter pakken. Tø rejerne, hvis de er frosne, og dup dem tørre.",
      "Hak hvidløg og persille, og skær citronen i både.",
      "Smelt smør på en pande, steg hvidløget kort, og tilsæt rejerne i 1–2 minutter.",
      "Vend pastaen i panden med citronsaft, lidt pastavand og persille.",
      "Smag til med salt og peber, og server straks.",
    ],
  },
  laks: {
    prepMinutes: 35,
    steps: [
      "Tænd ovnen på 200 °C. Halver babykartoflerne, og læg dem i et fad med lidt olie og salt.",
      "Bag kartoflerne 15 minutter, læg laksen ved siden af, og bag 12–15 minutter mere.",
      "Damp broccoli, mens laksen bager.",
      "Rør creme fraiche med citron, dild, salt og peber.",
      "Server laks med kartofler, broccoli og dressingen.",
    ],
  },
  torsk: {
    prepMinutes: 35,
    steps: [
      "Tænd ovnen på 200 °C. Skær kartoflerne i både, og læg dem i et fad.",
      "Bag kartoflerne 15 minutter, læg torskefileterne ved, og bag 10–12 minutter mere, til fisken flager.",
      "Læg asparges i fadet de sidste 6–8 minutter.",
      "Smelt smør, og dryp fisken med citron.",
      "Server torsk med kartofler, asparges og citronsmør.",
    ],
  },
  kyllingewok: {
    prepMinutes: 25,
    steps: [
      "Kog ris efter pakken. Skær kyllingen i strimler.",
      "Varm en wok eller stor pande, og brun kyllingen i lidt olie, til den er gennemstegt.",
      "Tilsæt wokgrønt, og steg 4–5 minutter, så grøntsagerne stadig har bid.",
      "Smag til med salt, peber og evt. lidt soja.",
      "Server wokken over ris.",
    ],
  },
  "pita-kylling": {
    prepMinutes: 25,
    steps: [
      "Skær kyllingefileten i strimler, krydr med salt og peber, og steg den gennemstegt på en pande.",
      "Skyl salat og agurk, og skær agurken i stave eller tern.",
      "Rør en hurtig yoghurtdressing med salt og evt. lidt citron.",
      "Lun pitaerne kort.",
      "Fyld pitaerne med kylling, salat, agurk og yoghurt.",
    ],
  },
  lasagne: {
    prepMinutes: 60,
    steps: [
      "Tænd ovnen på 200 °C. Hak et løg, og brun det med det hakkede oksekød.",
      "Tilsæt hakkede tomater, krydr, og lad kødsovsen simre 10 minutter.",
      "Læg lag af kødsovs, lasagneplader og ost i et fad, og slut med ost.",
      "Bag lasagnen 30–35 minutter, til den er gylden og boblende.",
      "Lad den hvile 5 minutter, og server med en enkel grøn salat.",
    ],
  },
  chili: {
    prepMinutes: 35,
    steps: [
      "Kog ris efter pakken. Hak et løg, hvis I har et.",
      "Brun det hakkede oksekød på en pande, og tilsæt løg.",
      "Hæld kidneybønner, majs og hakkede tomater i, krydr mildt med salt, peber og paprika, og lad chilien simre 15 minutter.",
      "Smag til, så retten er mild nok til børnene.",
      "Server chili con carne med ris.",
    ],
  },
  tortilla: {
    prepMinutes: 25,
    steps: [
      "Brun det hakkede kyllingekød på en pande, til det er gennemstegt, og smag til med salt og mild paprika.",
      "Skyl salat og tomat, og hæld majsen i en skål.",
      "Lun tortillas på en tør pande eller i ovnen.",
      "Sæt kylling, majs, salat og tomat frem, så alle kan bygge selv.",
      "Server med det samme, mens tortillas er lune.",
    ],
  },
  "groent-farsbroed": {
    prepMinutes: 55,
    steps: [
      "Tænd ovnen på 200 °C. Riv gulerod og pastinak groft.",
      "Rør farsen med de revne rodfrugter, salt og peber, og form et farsbrød i et fad.",
      "Læg kartofler og resten af rodfrugterne omkring, og dryp med lidt olie.",
      "Bag 40–45 minutter, til farsbrødet er gennemstegt, og grøntsagerne er møre.",
      "Lad farsbrødet hvile 5 minutter, skær det i skiver, og server.",
    ],
  },
  "rejer-karry": {
    prepMinutes: 25,
    steps: [
      "Kog ris efter pakken. Tø rejerne, hvis de er frosne, og dup dem tørre.",
      "Varm en pande, tilsæt mild karry, og rør kokosmælk i.",
      "Lad saucen simre 5 minutter, tilsæt rejer og ærter, og varm 3–4 minutter, til rejerne er lyserøde.",
      "Smag til med salt, og hold retten mild.",
      "Server rejkarryen over ris.",
    ],
  },
  fiskefrikadeller: {
    prepMinutes: 30,
    steps: [
      "Tilbered fisk eller fiskenuggets efter pakken, eller form og steg fiskefrikadeller, til de er gennemvarme.",
      "Kog kartofler, eller rist rugbrød, alt efter hvad I har.",
      "Riv en hurtig råkost af gulerod eller kål.",
      "Sæt remoulade frem.",
      "Server fisken med rugbrød eller kartofler, råkost og remoulade.",
    ],
  },
  "kylling-pita-ovn": {
    prepMinutes: 45,
    steps: [
      "Tænd ovnen på 200 °C. Skræl rodfrugterne, og skær dem i grove stykker.",
      "Læg kylling og rodfrugter på en bradepande, dryp med olie, og krydr med salt og peber.",
      "Bag 30–35 minutter, til kyllingen er gennemstegt, og rodfrugterne er møre.",
      "Vend rodfrugterne undervejs, så de bager jævnt.",
      "Lad kyllingen hvile et par minutter, og server fra bradepanden.",
    ],
  },
  "tomatsuppe-toast": {
    prepMinutes: 20,
    steps: [
      "Hæld hakkede tomater og bouillon i en gryde, og lad suppen simre 10 minutter.",
      "Smag til med salt og peber, og blend evt. suppen glat.",
      "Rist rugbrød eller toast, smør med smør, og læg ost på.",
      "Lun osten, til den er smeltet.",
      "Server tomatsuppen med ostehaps og brød.",
    ],
  },
};

export function withBuiltinRecipeDetails<T extends { id: string }>(
  dish: T,
): T & Partial<BuiltinRecipeDetails> {
  const details = BUILTIN_RECIPE_DETAILS[dish.id];
  return details ? { ...dish, ...details } : dish;
}
