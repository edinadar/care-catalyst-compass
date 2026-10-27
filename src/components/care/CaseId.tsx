import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

// Short, human-readable form of a case id; the full id stays available on hover and when copying.
export function caseIdCode(id: string) {
  return id.replace(/-/g, "").slice(0, 8).toUpperCase();
}

export function CaseIdCell({ id, className }: { id: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      toast.success("Case ID copied", { description: id });
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy the case ID", { description: id });
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      title={id}
      aria-label={`Copy case ID ${id}`}
      className={cn(
        "group inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-left hover:bg-primary-soft",
        className,
      )}
    >
      <span className="font-mono text-xs font-semibold tabular-nums text-primary">{caseIdCode(id)}</span>
      {copied ? (
        <Check className="h-3.5 w-3.5 shrink-0 text-success" />
      ) : (
        <Copy className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-primary" />
      )}
    </button>
  );
}
