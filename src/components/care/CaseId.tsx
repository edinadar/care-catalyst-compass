import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function CaseIdCell({ code, className }: { code: string | null; className?: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success("Case ID copied", { description: code });
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy the case ID", { description: code });
    }
  };

  return (
    <Button
      variant="ghost"
      type="button"
      onClick={copy}
      disabled={!code}
      title={code ?? "Case ID unavailable"}
      aria-label={`Copy case ID ${code ?? "unavailable"}`}
      className={cn(
        "group h-auto inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-left hover:bg-primary-soft",
        className,
      )}
    >
      <span className="font-mono text-xs font-semibold tabular-nums text-primary">{code ?? "—"}</span>
      {copied ? (
        <Check className="h-3.5 w-3.5 shrink-0 text-success" />
      ) : (
        <Copy className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-primary" />
      )}
    </Button>
  );
}
