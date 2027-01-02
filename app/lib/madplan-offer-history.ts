export const MIN_HISTORY_OBSERVATIONS = 3;
export const MIN_HISTORY_WEEKS = 3;
export const GOOD_DEAL_RATIO = 0.9;
export const EXPENSIVE_RATIO = 1.1;

export type HistoryVerdict =
  | "godt tilbud"
  | "normalt tilbud"
  | "dyrere end normalt";

export type HistoryObservation = {
  storeId: string;
  normalizedName: string;
  unitPrice: number;
  unitPriceUnit: string;
  observedAt: string;
  catalogId: string;
  offerId: string;
};

export type OfferHistoryJudgement = {
  lowestUnitPrice: number;
  lowestUnitPriceAt: string;
  typicalUnitPrice: number;
  unit: string;
  observationCount: number;
  weekCount: number;
  scope: "store" | "all-stores";
  verdict: HistoryVerdict;
};

export type CurrentOfferForHistory = {
  storeId: string;
  normalizedName: string;
  unitPrice: number | null;
  unitPriceUnit: string | null;
  catalogId: string;
  offerId: string;
  observedAt: string;
};

function isoWeekKey(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const utc = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] ?? null;
  const left = sorted[mid - 1];
  const right = sorted[mid];
  if (left === undefined || right === undefined) return null;
  return Math.round(((left + right) / 2) * 100) / 100;
}

function comparableEarlier(
  current: CurrentOfferForHistory,
  observations: HistoryObservation[],
  storeOnly: boolean,
): HistoryObservation[] {
  const currentTime = Date.parse(current.observedAt);
  return observations.filter((observation) => {
    if (observation.normalizedName !== current.normalizedName) return false;
    if (observation.unitPriceUnit !== current.unitPriceUnit) return false;
    if (storeOnly && observation.storeId !== current.storeId) return false;
    if (
      observation.catalogId === current.catalogId &&
      observation.offerId === current.offerId
    ) {
      return false;
    }
    const observed = Date.parse(observation.observedAt);
    if (!Number.isFinite(observed) || !Number.isFinite(currentTime)) return false;
    return observed < currentTime;
  });
}

function weeksCovered(observations: HistoryObservation[]): number {
  const weeks = new Set<string>();
  for (const observation of observations) {
    const key = isoWeekKey(observation.observedAt);
    if (key) weeks.add(key);
  }
  return weeks.size;
}

function verdictFor(current: number, typical: number): HistoryVerdict {
  if (current <= typical * GOOD_DEAL_RATIO) return "godt tilbud";
  if (current >= typical * EXPENSIVE_RATIO) return "dyrere end normalt";
  return "normalt tilbud";
}

function judgeFromObservations(
  currentPrice: number,
  unit: string,
  observations: HistoryObservation[],
  scope: "store" | "all-stores",
): OfferHistoryJudgement | null {
  if (observations.length < MIN_HISTORY_OBSERVATIONS) return null;
  const weekCount = weeksCovered(observations);
  if (weekCount < MIN_HISTORY_WEEKS) return null;

  const typical = median(observations.map((observation) => observation.unitPrice));
  if (typical === null || typical <= 0) return null;

  let lowest = observations[0];
  if (!lowest) return null;
  for (const observation of observations) {
    if (observation.unitPrice < lowest.unitPrice) lowest = observation;
  }

  return {
    lowestUnitPrice: lowest.unitPrice,
    lowestUnitPriceAt: lowest.observedAt,
    typicalUnitPrice: typical,
    unit,
    observationCount: observations.length,
    weekCount,
    scope,
    verdict: verdictFor(currentPrice, typical),
  };
}

export function indexHistoryObservations(
  observations: HistoryObservation[],
): Map<string, HistoryObservation[]> {
  const index = new Map<string, HistoryObservation[]>();
  for (const observation of observations) {
    const key = `${observation.normalizedName}\0${observation.unitPriceUnit}`;
    const list = index.get(key) ?? [];
    list.push(observation);
    index.set(key, list);
  }
  return index;
}

export function judgeOfferAgainstHistory(
  current: CurrentOfferForHistory,
  observations: HistoryObservation[],
  indexed?: Map<string, HistoryObservation[]>,
): OfferHistoryJudgement | null {
  if (
    current.unitPrice === null ||
    current.unitPrice <= 0 ||
    !current.unitPriceUnit
  ) {
    return null;
  }

  const pool = indexed
    ? (indexed.get(`${current.normalizedName}\0${current.unitPriceUnit}`) ?? [])
    : observations;
  const sameStore = comparableEarlier(current, pool, true);
  const storeJudgement = judgeFromObservations(
    current.unitPrice,
    current.unitPriceUnit,
    sameStore,
    "store",
  );
  if (storeJudgement) return storeJudgement;

  const acrossStores = comparableEarlier(current, pool, false);
  return judgeFromObservations(
    current.unitPrice,
    current.unitPriceUnit,
    acrossStores,
    "all-stores",
  );
}

export function formatHistoryMonth(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("da-DK", {
    timeZone: "Europe/Copenhagen",
    month: "short",
  })
    .format(date)
    .replace(".", "");
}

export function formatLowestSeenHint(
  judgement: OfferHistoryJudgement,
): string | null {
  const month = formatHistoryMonth(judgement.lowestUnitPriceAt);
  if (!month) return null;
  const amount = new Intl.NumberFormat("da-DK", {
    maximumFractionDigits: 2,
  }).format(judgement.lowestUnitPrice);
  return `Laveste set: ${amount} kr/${judgement.unit} (${month}.)`;
}
