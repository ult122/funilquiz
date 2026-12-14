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
