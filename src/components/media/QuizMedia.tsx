"use client";

import * as React from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { parseQuizMedia, parseQuizMediaAsset } from "@/lib/quiz/media";

export function isVideoMediaUrl(url: string) {
  return /\.(mp4|webm)(?:$|[?#])/i.test(url);
}

export function QuizMedia({
  url,
  alt,
  className,
  autoPlay = false,
}: {
  url: string;
  alt: string;
  className?: string;
  autoPlay?: boolean;
}) {
  const carousel = React.useMemo(() => parseQuizMedia(url), [url]);
  const asset = parseQuizMediaAsset(url);
  const mediaUrl = asset?.url ?? url;
  const direction = carousel?.direction ?? asset?.direction ?? "horizontal";
  const width = carousel?.width ?? asset?.width ?? null;
  const height = carousel?.height ?? asset?.height ?? null;
  const hasCustomSize = width !== null || height !== null;
  const mediaStyle: React.CSSProperties | undefined = direction === "vertical" || hasCustomSize
    ? {
        ...(direction === "vertical" && !hasCustomSize ? { aspectRatio: "9 / 16", maxWidth: "20rem", marginInline: "auto" } : {}),
        ...(width !== null ? { width: `${width}px` } : height !== null ? { width: "auto" } : {}),
        ...(height !== null ? { height: `${height}px` } : width !== null ? { height: "auto" } : {}),
        ...(hasCustomSize ? { marginInline: "auto" } : {}),
        objectFit: direction === "vertical" ? "contain" : "cover",
        maxWidth: "100%",
        maxHeight: hasCustomSize ? "min(55vh, 28rem)" : undefined,
      }
    : undefined;
  const [slide, setSlide] = React.useState({ url, index: 0 });
  const index = slide.url === url ? slide.index : 0;
  React.useEffect(() => {
    if (!carousel || carousel.mode !== "automatic") return;
    const timer = window.setInterval(() => setSlide((current) => ({
      url,
      index: ((current.url === url ? current.index : 0) + 1) % carousel.images.length,
    })), carousel.intervalSeconds * 1000);
    return () => window.clearInterval(timer);
  }, [carousel, url]);

  if (carousel) {
    const change = (delta: number) => setSlide((current) => ({
      url,
      index: ((current.url === url ? current.index : 0) + delta + carousel.images.length) % carousel.images.length,
    }));
    const PreviousIcon = carousel.direction === "vertical" ? ChevronUp : ChevronLeft;
    const NextIcon = carousel.direction === "vertical" ? ChevronDown : ChevronRight;
    return (
      <div className="relative mx-auto w-full overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={carousel.images[index]} alt={`${alt} ${index + 1} de ${carousel.images.length}`} className={className} style={mediaStyle} />
        <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-2 py-1 text-xs text-white" aria-live="polite">{index + 1} / {carousel.images.length}</span>
        {carousel.mode === "manual" && <>
          <button type="button" aria-label="Imagem anterior" onClick={() => change(-1)} className={`absolute ${carousel.direction === "vertical" ? "left-1/2 top-2 -translate-x-1/2" : "left-2 top-1/2 -translate-y-1/2"} rounded-full bg-black/55 p-2 text-white`}><PreviousIcon className="h-5 w-5" /></button>
          <button type="button" aria-label="Próxima imagem" onClick={() => change(1)} className={`absolute ${carousel.direction === "vertical" ? "bottom-2 left-1/2 -translate-x-1/2" : "right-2 top-1/2 -translate-y-1/2"} rounded-full bg-black/55 p-2 text-white`}><NextIcon className="h-5 w-5" /></button>
        </>}
      </div>
    );
  }

  if (isVideoMediaUrl(mediaUrl)) {
    return (
      <video
        src={mediaUrl}
        aria-label={alt}
        controls
        autoPlay={autoPlay}
        muted={autoPlay}
        playsInline
        preload={autoPlay ? "auto" : "metadata"}
        className={className}
        style={mediaStyle}
      />
    );
  }

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={mediaUrl} alt={alt} className={className} style={mediaStyle} />;
}
