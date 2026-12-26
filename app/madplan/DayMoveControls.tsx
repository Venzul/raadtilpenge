"use client";

import type { DragEvent, MouseEvent, PointerEvent } from "react";
import { WEEKDAYS } from "./logic";
import type { WeekdayId } from "./types";

type DayMoveControlsProps = {
  dayId: WeekdayId;
  dayLabel: string;
  days?: Array<{ id: WeekdayId; label: string }>;
  onMove: (to: WeekdayId) => void;
};

function stopMoveEvent(
  event: MouseEvent | PointerEvent | DragEvent,
) {
  event.stopPropagation();
}

export default function DayMoveControls({
  dayId,
  dayLabel,
  days = WEEKDAYS,
  onMove,
}: DayMoveControlsProps) {
  const index = days.findIndex((day) => day.id === dayId);
  const previousDay = index > 0 ? days[index - 1] : null;
  const nextDay = index >= 0 && index < days.length - 1 ? days[index + 1] : null;

  return (
    <div
      className="flex min-w-0 flex-1 items-center justify-end gap-1.5"
      onClick={stopMoveEvent}
      onPointerDown={stopMoveEvent}
      onDragStart={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      <button
        type="button"
        aria-label={`Flyt ${dayLabel}s ret op`}
        disabled={!previousDay}
        onClick={(event) => {
          event.stopPropagation();
          if (previousDay) onMove(previousDay.id);
        }}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[#E8E3D9] bg-white text-base font-semibold text-[#2A2722] disabled:cursor-not-allowed disabled:opacity-40"
      >
        ↑
      </button>
      <button
        type="button"
        aria-label={`Flyt ${dayLabel}s ret ned`}
        disabled={!nextDay}
        onClick={(event) => {
          event.stopPropagation();
          if (nextDay) onMove(nextDay.id);
        }}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[#E8E3D9] bg-white text-base font-semibold text-[#2A2722] disabled:cursor-not-allowed disabled:opacity-40"
      >
        ↓
      </button>
      <label className="min-w-[5.75rem] flex-1 sm:min-w-[7.5rem] sm:flex-none">
        <span className="sr-only">Flyt {dayLabel}s ret til en anden dag</span>
        <select
          aria-label={`Flyt ${dayLabel}s ret til en anden dag`}
          className="min-h-11 w-full rounded-xl border border-[#E8E3D9] bg-white px-2 text-sm text-[#2A2722] sm:px-3"
          value=""
          onClick={stopMoveEvent}
          onPointerDown={stopMoveEvent}
          onChange={(event) => {
            event.stopPropagation();
            const target = event.target.value as WeekdayId | "";
            if (target) onMove(target);
          }}
        >
          <option value="">Flyt til…</option>
          {days.filter((day) => day.id !== dayId).map((day) => (
            <option key={day.id} value={day.id}>
              {day.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
