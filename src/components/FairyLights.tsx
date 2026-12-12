export function FairyLights() {
  const bulbs = [
    { color: "bg-amber-300 shadow-[0_0_12px_#fcd34d]", cls: "fairy-light-warm" },
    { color: "bg-rose-500 shadow-[0_0_12px_#f43f5e]", cls: "fairy-light-red" },
    { color: "bg-emerald-400 shadow-[0_0_12px_#34d399]", cls: "fairy-light-warm" },
    { color: "bg-amber-200 shadow-[0_0_12px_#fde68a]", cls: "fairy-light-red" },
    { color: "bg-rose-400 shadow-[0_0_12px_#fb7185]", cls: "fairy-light-warm" },
    { color: "bg-amber-300 shadow-[0_0_12px_#fcd34d]", cls: "fairy-light-red" },
    { color: "bg-emerald-300 shadow-[0_0_12px_#6ee7b7]", cls: "fairy-light-warm" },
    { color: "bg-rose-500 shadow-[0_0_12px_#f43f5e]", cls: "fairy-light-red" },
    { color: "bg-amber-200 shadow-[0_0_12px_#fde68a]", cls: "fairy-light-warm" },
  ];

  return (
    <div
      aria-hidden="true"
      className="relative z-10 mx-auto flex max-w-2xl items-center justify-between px-6 pt-3 pb-1"
    >
      <div className="pointer-events-none absolute inset-x-4 top-[14px] h-px bg-gradient-to-r from-transparent via-amber-200/35 to-transparent" />
      {bulbs.map((b, i) => (
        <span key={i} className={`fairy-light relative ${b.color} ${b.cls}`} />
      ))}
    </div>
  );
}
