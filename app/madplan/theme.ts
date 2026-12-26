export const mp = {
  page: "mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 sm:px-6 sm:py-8",
  card: "rounded-2xl border border-[#E8E3D9] bg-white shadow-[0_8px_24px_rgba(62,48,28,0.05)]",
  cardPad: "rounded-2xl border border-[#E8E3D9] bg-white p-4 shadow-[0_8px_24px_rgba(62,48,28,0.05)]",
  title: "text-[1.65rem] font-semibold tracking-tight text-[#2A2722] sm:text-3xl",
  heading: "text-lg font-semibold tracking-tight text-[#2A2722]",
  muted: "text-sm leading-6 text-[#6B645A]",
  label: "text-xs font-medium uppercase tracking-[0.14em] text-[#8A8175]",
  input:
    "min-h-11 w-full rounded-xl border border-[#E8E3D9] bg-white px-3 text-sm text-[#2A2722] outline-none ring-[#1E7A56]/20 placeholder:text-[#A39A8C] focus:border-[#1E7A56] focus:ring-4",
  btnPrimary:
    "inline-flex min-h-11 items-center justify-center rounded-xl bg-[#1E7A56] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#166547] disabled:opacity-60",
  btnSecondary:
    "inline-flex min-h-11 items-center justify-center rounded-xl border border-[#E8E3D9] bg-white px-4 py-2 text-sm font-medium text-[#2A2722] transition hover:bg-[#FAF8F3]",
  btnGhost:
    "inline-flex min-h-11 items-center justify-center rounded-xl px-3 py-2 text-sm font-medium text-[#5C564C] transition hover:bg-[#F3EFE6]",
  btnWarm:
    "inline-flex min-h-11 items-center justify-center rounded-xl bg-[#D96B38] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#C45C2C]",
  btnIce:
    "inline-flex min-h-11 items-center justify-center rounded-xl bg-[#1E6B87] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#18586F]",
  pill: "inline-flex min-h-11 items-center rounded-full px-3.5 py-2 text-sm font-medium transition",
  pillIdle:
    "border border-[#E8E3D9] bg-white text-[#3F3A33] hover:bg-[#FAF8F3]",
  pillActive: "bg-[#1E7A56] text-white shadow-sm",
  chip: "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium",
} as const;
