"use client";

type BetaToggleProps = {
  active: boolean;
  onToggle: () => void;
};

export default function BetaToggle({ active, onToggle }: BetaToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      aria-label="Beta"
      onClick={onToggle}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition ${
        active
          ? "border-[#1E7A56] bg-[#ECF7F1] text-[#1E7A56] shadow-[0_0_0_3px_rgba(30,122,86,0.12)]"
          : "border-[#E8E3D9] bg-white text-[#6B645A] hover:bg-[#FAF8F3]"
      }`}
    >
      <span>Beta</span>
      <span
        className={`relative h-5 w-9 rounded-full transition ${
          active ? "bg-[#1E7A56]" : "bg-[#D9D1C3]"
        }`}
        aria-hidden="true"
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition ${
            active ? "left-4" : "left-0.5"
          }`}
        />
      </span>
    </button>
  );
}
