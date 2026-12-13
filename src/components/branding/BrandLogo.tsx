import Image from "next/image";
import Link from "next/link";

export function BrandLogo({
  href = "/",
  className = "",
  iconSize = 38,
}: {
  href?: string;
  className?: string;
  iconSize?: number;
}) {
  return (
    <Link href={href} aria-label="Quiz Viral — início" className={`inline-flex shrink-0 items-center gap-2.5 ${className}`}>
      <span
        className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[13px] border border-black/[0.07] bg-white p-1 shadow-[0_5px_14px_-8px_rgba(0,0,0,0.28)]"
        style={{ width: iconSize, height: iconSize }}
      >
        <Image
          src="/quiz-viral-logo.png"
          alt=""
          width={iconSize - 8}
          height={iconSize - 8}
          className="h-full w-full object-contain"
          priority
        />
      </span>
      <span className="brand-wordmark whitespace-nowrap text-[#171717]">Quiz Viral</span>
    </Link>
  );
}
