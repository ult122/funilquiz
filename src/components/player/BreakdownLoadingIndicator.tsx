type LoadingStyle = "linear" | "circular" | "segmented" | "dots";
type PercentagePosition = "above" | "below" | "inside" | "left" | "right" | "hidden";

export function BreakdownLoadingIndicator({
  color,
  progress,
  style = "linear",
  width = 320,
  barHeight = 6,
  trackColor = "rgba(15, 23, 42, 0.12)",
  showGraphic = true,
  percentagePosition = "below",
  showLabel = true,
  message,
}: {
  color: string;
  progress: number;
  style?: LoadingStyle;
  width?: number;
  barHeight?: number;
  trackColor?: string;
  showGraphic?: boolean;
  percentagePosition?: PercentagePosition;
  showLabel?: boolean;
  message?: string;
}) {
  const safeProgress = Math.min(100, Math.max(0, progress));
  const clampedWidth = Math.min(640, Math.max(160, width));
  const clampedBarHeight = Math.min(24, Math.max(2, barHeight));
  const percentage = <span className="shrink-0 text-xs font-semibold tabular-nums" style={{ color }}>{safeProgress}%</span>;
  const label = showLabel ? <p className="text-xs font-medium opacity-70">{safeProgress >= 100 ? "Informações prontas" : message || "Preparando seu resultado..."}</p> : null;

  const visual = style === "circular" ? (() => {
    const diameter = Math.min(112, Math.max(48, Math.round(clampedWidth * 0.28)));
    const stroke = Math.max(3, Math.min(10, Math.round(diameter / 10)));
    const radius = 21;
    const circumference = 2 * Math.PI * radius;
    return <div className="relative mx-auto shrink-0" style={{ width: diameter, height: diameter }} aria-hidden="true"><svg viewBox="0 0 52 52" className="h-full w-full -rotate-90"><circle cx="26" cy="26" r={radius} fill="none" stroke={trackColor} strokeWidth={stroke} /><circle cx="26" cy="26" r={radius} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - safeProgress / 100)} className="transition-[stroke-dashoffset] duration-100 ease-linear" /></svg>{percentagePosition === "inside" && <span className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold tabular-nums" style={{ color }}>{safeProgress}%</span>}</div>;
  })() : style === "dots" ? <div className="relative flex min-h-8 items-center justify-center gap-2" role="progressbar" aria-label="Carregamento das informações" aria-valuemin={0} aria-valuemax={100} aria-valuenow={safeProgress}>{Array.from({ length: 7 }, (_, index) => <span key={index} className="h-3 w-3 rounded-full transition-opacity" style={{ backgroundColor: color, opacity: safeProgress >= ((index + 1) / 7) * 100 ? 1 : 0.2 }} />)}{percentagePosition === "inside" && <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold tabular-nums" style={{ color }}>{safeProgress}%</span>}</div> : style === "segmented" ? <div className="relative flex gap-1" role="progressbar" aria-label="Carregamento das informações" aria-valuemin={0} aria-valuemax={100} aria-valuenow={safeProgress}>{Array.from({ length: 12 }, (_, index) => <span key={index} className="min-w-0 flex-1 rounded-full" style={{ height: clampedBarHeight, backgroundColor: safeProgress >= ((index + 1) / 12) * 100 ? color : trackColor }} />)}{percentagePosition === "inside" && <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold tabular-nums" style={{ color: safeProgress > 45 ? "white" : color, textShadow: "0 1px 2px rgba(0,0,0,.25)" }}>{safeProgress}%</span>}</div> : <div className="relative" role="progressbar" aria-label="Carregamento das informações" aria-valuemin={0} aria-valuemax={100} aria-valuenow={safeProgress}>{showGraphic && <div className="mb-3 flex h-10 items-end justify-center gap-1.5" aria-hidden="true">{[15, 25, 18, 32, 23, 36, 27].map((height, index) => <span key={index} className={`w-2 rounded-t-sm opacity-65 ${safeProgress < 100 ? "animate-pulse" : ""}`} style={{ height: Math.max(4, height * (clampedWidth / 320)), maxHeight: 56, backgroundColor: color, animationDelay: `${index * 90}ms` }} />)}</div>}<div className="relative overflow-hidden rounded-full" style={{ height: clampedBarHeight, backgroundColor: trackColor }}><span className="block h-full rounded-full transition-[width] duration-100 ease-linear" style={{ backgroundColor: color, width: `${safeProgress}%` }} />{percentagePosition === "inside" && <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold leading-none tabular-nums" style={{ color: safeProgress > 50 ? "white" : color, textShadow: "0 1px 2px rgba(0,0,0,.25)" }}>{safeProgress}%</span>}</div></div>;

  const showSidePercentage = percentagePosition === "left" || percentagePosition === "right";

  return <div role="status" aria-live="polite" className="mx-auto rounded-xl border border-black/[0.06] bg-black/[0.025] px-4 py-3" style={{ width: "100%", maxWidth: clampedWidth }}>
    {percentagePosition === "above" && <div className="mb-2 flex justify-center">{percentage}</div>}
    <div className={showSidePercentage ? `flex items-center gap-3 ${percentagePosition === "left" ? "flex-row" : "flex-row-reverse"}` : ""}>
      {showSidePercentage && percentage}
      <div className="min-w-0 flex-1">{visual}</div>
    </div>
    {percentagePosition === "below" && <div className="mt-2 flex justify-center">{percentage}</div>}
    {label && <div className={`${percentagePosition === "below" ? "mt-1" : "mt-2"} text-center`}>{label}</div>}
  </div>;
}
