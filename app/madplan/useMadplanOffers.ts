"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  getMadplanOffersServerSnapshot,
  getMadplanOffersSnapshot,
  pullMadplanOffers,
  subscribeMadplanOffers,
  type MadplanOffersState,
} from "./live-offers";

export function useMadplanOffers(): MadplanOffersState {
  const state = useSyncExternalStore(
    subscribeMadplanOffers,
    getMadplanOffersSnapshot,
    getMadplanOffersServerSnapshot,
  );
  useEffect(() => {
    void pullMadplanOffers();
  }, []);
  return state;
}
