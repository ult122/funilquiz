export function BreakdownLoadingIndicator({ color, progress, showProgressBar = true }: { color: string; progress: number; showProgressBar?: boolean }) {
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
      {showProgressBar && <div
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
      </div>}
      <p className="mt-2 text-xs font-medium opacity-70">
        {progress >= 100 ? "Informações prontas" : "Preparando seu resultado..."}
        {showProgressBar ? ` ${progress}%` : ""}
      </p>
    </div>
  );
}
