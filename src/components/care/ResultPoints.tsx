import { toResultPoints } from "@/lib/document-analysis";
import { cn } from "@/lib/utils";

/** Renders a document check message as short bullet points instead of one dense paragraph. */
export function ResultPoints({ text, className }: { text: string | null | undefined; className?: string }) {
  const points = toResultPoints(text);
  if (points.length === 0) return null;
  return (
    <ul className={cn("mt-1 space-y-1", className)}>
      {points.map((point, index) => (
        <li key={index} className="flex items-start gap-2">
          <span aria-hidden className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-primary" />
          <span className="min-w-0">{point}</span>
        </li>
      ))}
    </ul>
  );
}
