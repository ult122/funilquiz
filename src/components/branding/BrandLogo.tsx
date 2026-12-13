import Image from "next/image";
import Link from "next/link";

export function BrandLogo({
  href = "/",
  className = "",
  iconSize = 46,
}: {
  href?: string;
  className?: string;
  iconSize?: number;
}) {
  return (
    <Link href={href} aria-label="Quiz Viral — início" className={`inline-flex shrink-0 items-center gap-2.5 ${className}`}>
      <span
        className="inline-flex shrink-0 items-center justify-center overflow-hidden"
        style={{ width: iconSize, height: iconSize }}
      >
        <Image
          src="/quiz-viral-logo.png"
          alt=""
          width={iconSize}
          height={iconSize}
          className="h-full w-full object-contain"
          priority
        />
      </span>
      <span className="whitespace-nowrap font-sans text-[inherit] font-semibold tracking-[-0.035em] text-[#1d1d1f]">Quiz Viral</span>
    </Link>
  );
}
