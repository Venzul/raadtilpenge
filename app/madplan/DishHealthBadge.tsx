"use client";

import HealthInfo, { NutritionGrid } from "./HealthInfo";
import { dishHealthExplanation, dishHealthScore, healthGrade } from "./logic";
import { nutritionForDish } from "./nutrition";
import type { Dish } from "./types";

type DishHealthBadgeProps = {
  dish: Dish;
  showScore?: boolean;
  fullWidth?: boolean;
};

export default function DishHealthBadge({
  dish,
  showScore = false,
  fullWidth = false,
}: DishHealthBadgeProps) {
  const score = dishHealthScore(dish);
  const grade = healthGrade(score);

  return (
    <span
      className={`inline-flex max-w-full flex-wrap items-center font-medium text-[#1E7A56] ${
        fullWidth ? "w-full" : ""
      }`}
      onClick={(event) => event.stopPropagation()}
    >
      {showScore ? `${score}/10 · ${grade}` : grade}
      <HealthInfo title={`Sundhed for ${dish.title}`}>
        {(() => {
          const explanation = dishHealthExplanation(dish);
          const nutrition = nutritionForDish(dish);
          return (
            <>
              <p className="font-medium">
                {explanation.score}/10 · {explanation.grade}
              </p>
              <ul className="mt-1 grid grid-cols-2 gap-1 text-xs">
                {explanation.pillars.map((pillar) => (
                  <li key={pillar.label}>
                    {pillar.label}: {pillar.value}/10 ({pillar.level})
                  </li>
                ))}
              </ul>
              <p className="mt-2">{explanation.reason}</p>
              <NutritionGrid
                label="Ca. pr. portion"
                kcal={nutrition.kcal}
                protein={nutrition.protein}
                carbs={nutrition.carbs}
                fat={nutrition.fat}
                fiber={nutrition.fiber}
                note={nutrition.sourceNote}
              />
            </>
          );
        })()}
      </HealthInfo>
    </span>
  );
}
