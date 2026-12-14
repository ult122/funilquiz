"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { parseQuizMedia } from "@/lib/quiz/media";

export function isVideoMediaUrl(url: string) {
  return /\.(mp4|webm)(?:$|[?#])/i.test(url);
}

export function QuizMedia({
  url,
  alt,
  className,
}: {
  url: string;
  alt: string;
  className?: string;
}) {
  const carousel = parseQuizMedia(url);
  const [index, setIndex] = React.useState(0);
  React.useEffect(() => setIndex(0), [url]);
  React.useEffect(() => {
    if (!carousel || carousel.mode !== "automatic") return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % carousel.images.length), carousel.intervalSeconds * 1000);
    return () => window.clearInterval(timer);
  }, [carousel?.mode, carousel?.intervalSeconds, carousel?.images.length]);

  if (carousel) {
    const change = (delta: number) => setIndex((current) => (current + delta + carousel.images.length) % carousel.images.length);
    return (
      <div className="relative overflow-hidden">
        <img src={carousel.images[index]} alt={`${alt} ${index + 1} de ${carousel.images.length}`} className={className} />
        <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-2 py-1 text-xs text-white" aria-live="polite">{index + 1} / {carousel.images.length}</span>
        {carousel.mode === "manual" && <>
          <button type="button" aria-label="Imagem anterior" onClick={() => change(-1)} className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1.5 text-white"><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" aria-label="Próxima imagem" onClick={() => change(1)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/55 p-1.5 text-white"><ChevronRight className="h-5 w-5" /></button>
        </>}
      </div>
    );
  }

  if (isVideoMediaUrl(url)) {
    return (
      <video
        src={url}
        aria-label={alt}
        controls
        playsInline
        preload="metadata"
        className={className}
      />
    );
  }

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} className={className} />;
}
