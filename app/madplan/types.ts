export type MealIngredient = {
  name: string;
  amount: string;
  store?: string;
  offerPrice?: string;
  numericOffer?: number;
};

export type MealDish = {
  id: number;
  title: string;
  offerSummary: string;
  stores: string;
  ingredients: MealIngredient[];
};

export type VerifiedOffer = {
  store: string;
  item: string;
  price: string;
};

export type MealPlan = {
  title: string;
  period: string;
  servings: string;
  offersValid: string;
  defaultSelectedIds: number[];
  dishes: MealDish[];
  verifiedOffers: VerifiedOffer[];
};

export type ShoppingListItem = {
  name: string;
  amounts: string[];
  dishIds: number[];
  stores: string[];
  offerPrices: string[];
  numericOffer: number | null;
  isOffer: boolean;
};
