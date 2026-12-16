export function BreakdownLoadingIndicator({ color, progress, style = "linear" }: { color: string; progress: number; style?: "linear" | "circular" }) {
  if (style === "circular") {
    const radius = 21;
    const circumference = 2 * Math.PI * radius;
    return (
      <div role="status" aria-live="polite" className="mx-auto flex w-fit flex-col items-center rounded-xl border border-black/[0.06] bg-black/[0.025] px-5 py-4">
        <div className="relative h-14 w-14" aria-hidden="true">
          <svg viewBox="0 0 52 52" className="h-full w-full -rotate-90">
            <circle cx="26" cy="26" r={radius} fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="5" />
            <circle cx="26" cy="26" r={radius} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress / 100)} className="transition-[stroke-dashoffset] duration-100 ease-linear" />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold">{progress}%</span>
        </div>
        <p className="mt-2 text-xs font-medium opacity-70">{progress >= 100 ? "Informações prontas" : "Preparando seu resultado..."}</p>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto w-full max-w-xs rounded-xl border border-black/[0.06] bg-black/[0.025] px-4 py-3"
    >
      <div className="mb-3 flex h-10 items-end justify-center gap-1.5" aria-hidden="true">
        {[15, 25, 18, 32, 23, 36, 27].map((height, index) => (
          <span
            key={index}
            className={`w-2 rounded-t-sm opacity-65 ${progress < 100 ? "animate-pulse" : ""}`}
            style={{ height, backgroundColor: color, animationDelay: `${index * 90}ms` }}
          />
        ))}
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-black/10"
        role="progressbar"
        aria-label="Carregamento das informações"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >
        <span
          className="block h-full rounded-full transition-[width] duration-100 ease-linear"
          style={{ backgroundColor: color, width: `${progress}%` }}
        />
      </div>
      <p className="mt-2 text-xs font-medium opacity-70">
        {progress >= 100 ? "Informações prontas" : "Preparando seu resultado..."}
        {` ${progress}%`}
      </p>
    </div>
  );
}
