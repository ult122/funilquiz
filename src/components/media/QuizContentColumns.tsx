import type { QuizColumnLayoutBlock } from "@/lib/quiz/types";
import { QuizMedia } from "@/components/media/QuizMedia";

export function QuizContentColumns({
  block,
  mutedTextColor,
  textClassName = "text-sm leading-6",
  transformText = (text) => text,
}: {
  block: QuizColumnLayoutBlock;
  mutedTextColor: string;
  textClassName?: string;
  transformText?: (text: string) => string;
}) {
  const gridColumns = block.direction === "vertical" ? "grid-cols-1" : block.columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2";
  return (
    <div className={`grid grid-cols-1 ${gridColumns} gap-3`}>
      {block.items.slice(0, block.columns).map((item) => (
        <div key={item.id} className="min-w-0">
          {item.type === "image" ? item.imageUrl ? (
            <QuizMedia url={item.imageUrl} alt="Imagem do conteúdo" className="h-full max-h-64 min-h-24 w-full rounded-xl object-cover" />
          ) : null : item.text ? (
            <p className={`whitespace-pre-wrap ${textClassName}`} style={{ color: mutedTextColor }}>
              {transformText(item.text)}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
