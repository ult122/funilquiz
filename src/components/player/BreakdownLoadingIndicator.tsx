export function BreakdownLoadingIndicator({ color }: { color: string }) {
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
            className="w-2 rounded-t-sm opacity-65 animate-pulse"
            style={{ height, backgroundColor: color, animationDelay: `${index * 90}ms` }}
          />
        ))}
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-black/10" aria-hidden="true">
        <span
          className="block h-full w-2/5 rounded-full breakdown-loading-bar"
          style={{ backgroundColor: color }}
        />
      </div>
      <p className="mt-2 text-xs font-medium opacity-70">Preparando seu resultado...</p>
    </div>
  );
}
