import { RECIPE_TAGS, type RecipeTag } from "./types";

const FETCH_TIMEOUT_MS = 8000;
const MAX_BYTES = 1_500_000;
const MAX_REDIRECTS = 3;

export type ImportedRecipeDraft = {
  title: string;
  ingredients: string[];
  prepMinutes: number | null;
  link: string;
  notes: string;
  tags: RecipeTag[];
};

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".").map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return null;
  }
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

function isPrivateIpv4(ip: string): boolean {
  const value = ipv4ToInt(ip);
  if (value === null) return false;
  const ranges: Array<[number, number]> = [
    [ipv4ToInt("0.0.0.0")!, ipv4ToInt("0.255.255.255")!],
    [ipv4ToInt("10.0.0.0")!, ipv4ToInt("10.255.255.255")!],
    [ipv4ToInt("100.64.0.0")!, ipv4ToInt("100.127.255.255")!],
    [ipv4ToInt("127.0.0.0")!, ipv4ToInt("127.255.255.255")!],
    [ipv4ToInt("169.254.0.0")!, ipv4ToInt("169.254.255.255")!],
    [ipv4ToInt("172.16.0.0")!, ipv4ToInt("172.31.255.255")!],
    [ipv4ToInt("192.168.0.0")!, ipv4ToInt("192.168.255.255")!],
  ];
  return ranges.some(([start, end]) => value >= start && value <= end);
}

function isPrivateIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === "::1" || normalized === "::") return true;
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
  if (normalized.startsWith("fe80:")) return true;
  if (normalized.startsWith("::ffff:")) {
    return isPrivateIpv4(normalized.slice(7));
  }
  return isPrivateIpv4(normalized);
}

function hostnameLooksPrivate(hostname: string): boolean {
  const host = hostname.replace(/\.$/, "").toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal"
  ) {
    return true;
  }
  if (isPrivateIp(host)) return true;
  return false;
}

export async function assertPublicHttpUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Linket er ugyldigt.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Kun http- og https-links kan importeres.");
  }
  if (url.username || url.password) {
    throw new Error("Links med login kan ikke importeres.");
  }
  if (hostnameLooksPrivate(url.hostname)) {
    throw new Error("Lokale og private adresser kan ikke importeres.");
  }

  const { lookup } = await import("node:dns/promises");
  const results = await lookup(url.hostname, { all: true });
  if (results.length === 0 || results.some((entry) => isPrivateIp(entry.address))) {
    throw new Error("Lokale og private adresser kan ikke importeres.");
  }
  return url;
}

async function fetchPublicHtml(startUrl: URL): Promise<{ url: string; html: string }> {
  let current = startUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const response = await fetch(current, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          Accept: "text/html,application/xhtml+xml",
          "User-Agent": "raadtilpenge-madplan/1.0",
        },
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) throw new Error("Siden omdirigerede uden nyt link.");
        current = await assertPublicHttpUrl(new URL(location, current).toString());
        continue;
      }
      if (!response.ok) {
        throw new Error("Opskriften kunne ikke hentes.");
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.byteLength > MAX_BYTES) {
        throw new Error("Siden er for stor til at importere.");
      }
      return { url: current.toString(), html: buffer.toString("utf8") };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("For mange omdirigeringer.");
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function metaContent(html: string, key: string): string | null {
  const property = new RegExp(
    `<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`,
    "i",
  );
  const contentFirst = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`,
    "i",
  );
  return decodeHtml(html.match(property)?.[1] ?? html.match(contentFirst)?.[1] ?? "") || null;
}

function pageTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match ? decodeHtml(match[1]) : null;
}

function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function collectJsonLd(html: string): unknown[] {
  const blocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const nodes: unknown[] = [];
  for (const block of blocks) {
    try {
      const parsed = JSON.parse(block[1] ?? "") as unknown;
      const queue = asArray(parsed);
      for (const node of queue) {
        if (node && typeof node === "object" && "@graph" in node) {
          nodes.push(...asArray((node as { "@graph": unknown })["@graph"]));
        } else {
          nodes.push(node);
        }
      }
    } catch {
      // Ignore broken JSON-LD blocks and keep looking.
    }
  }
  return nodes;
}

function isRecipeNode(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const type = (value as { "@type"?: unknown })["@type"];
  return asArray(type).some((entry) => String(entry).toLowerCase() === "recipe");
}

function textValue(value: unknown): string {
  if (typeof value === "string") return decodeHtml(value);
  if (value && typeof value === "object" && "name" in value) {
    return textValue((value as { name: unknown }).name);
  }
  return "";
}

function ingredientList(value: unknown): string[] {
  return asArray(value)
    .map((entry) => textValue(entry))
    .map((entry) => entry.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

export function parsePrepMinutes(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value);
  if (typeof value !== "string") return null;
  const iso = value.trim().toUpperCase();
  const match = iso.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (match) {
    const days = Number(match[1] ?? 0);
    const hours = Number(match[2] ?? 0);
    const minutes = Number(match[3] ?? 0);
    return days * 24 * 60 + hours * 60 + minutes;
  }
  const numeric = iso.match(/(\d+)\s*(MIN|MINUT)/);
  if (numeric) return Number(numeric[1]);
  return null;
}

export function suggestRecipeTags(input: {
  title: string;
  ingredients: string[];
  prepMinutes: number | null;
  extra?: string;
}): RecipeTag[] {
  const haystack = `${input.title} ${input.ingredients.join(" ")} ${input.extra ?? ""}`.toLowerCase();
  const tags = new Set<RecipeTag>();
  if ((input.prepMinutes !== null && input.prepMinutes <= 20) || /hurtig|15 min|20 min/.test(haystack)) {
    tags.add("Hurtig");
  }
  if (/pasta|spaghetti|lasagne|bolognese/.test(haystack)) tags.add("Pasta");
  if (/ovn|fad|lasagne|bage/.test(haystack)) tags.add("Ovnret");
  if (/fisk|torsk|laks|reje/.test(haystack)) tags.add("Fisk");
  if (/kylling/.test(haystack)) tags.add("Kylling");
  if (/okse|hakkebøf|bøf|burger/.test(haystack)) tags.add("Oksekød");
  if (/vegetar|vegansk|uden kød/.test(haystack)) tags.add("Vegetar");
  if (/børne|mild/.test(haystack)) tags.add("Børnevenlig");
  if (/karry|wok|asiat/.test(haystack)) tags.add("Asiatisk");
  if (/frikadelle|brun sovs|kotelet|farsbrød/.test(haystack)) tags.add("Dansk klassisk");
  return RECIPE_TAGS.filter((tag) => tags.has(tag));
}

export async function importRecipeFromUrl(rawUrl: string): Promise<ImportedRecipeDraft> {
  const url = await assertPublicHttpUrl(rawUrl.trim());
  const { url: finalUrl, html } = await fetchPublicHtml(url);
  const recipeNode = collectJsonLd(html).find(isRecipeNode);
  const title =
    textValue(recipeNode?.name) ||
    metaContent(html, "og:title") ||
    pageTitle(html) ||
    "";
  if (!title) {
    throw new Error("Kunne ikke finde en opskriftstitel på siden.");
  }
  const ingredients = ingredientList(recipeNode?.recipeIngredient);
  const prepMinutes =
    parsePrepMinutes(recipeNode?.totalTime) ??
    parsePrepMinutes(recipeNode?.cookTime) ??
    parsePrepMinutes(recipeNode?.prepTime);
  const extra = [
    textValue(recipeNode?.recipeCategory),
    textValue(recipeNode?.keywords),
    textValue(recipeNode?.recipeCuisine),
    metaContent(html, "og:description") ?? "",
  ].join(" ");
  const notes = [
    prepMinutes ? `Ca. ${prepMinutes} min.` : null,
    metaContent(html, "og:description"),
  ]
    .filter(Boolean)
    .join(" ");

  return {
    title,
    ingredients,
    prepMinutes,
    link: finalUrl,
    notes,
    tags: suggestRecipeTags({ title, ingredients, prepMinutes, extra }),
  };
}
