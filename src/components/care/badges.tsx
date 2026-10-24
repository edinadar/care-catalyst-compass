import { cva } from "class-variance-authority";
import { FlaskConical, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { STATUS_LABEL, CASE_STATUS_LABEL, type DocStatus } from "@/lib/readiness";

const statusVariants = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", {
  variants: {
    status: {
      present: "bg-success-soft text-success",
      missing: "bg-danger-soft text-danger",
      needs_attention: "bg-warning-soft text-warning",
      unclear: "bg-unclear-soft text-unclear",
    },
  },
});

export function StatusBadge({ status }: { status: DocStatus }) {
  return <span className={statusVariants({ status })}>{STATUS_LABEL[status]}</span>;
}

export function CaseStatusBadge({ status }: { status: string }) {
  const tone =
    status === "ready_for_review" || status === "review_complete"
      ? "bg-success-soft text-success"
      : status === "under_review"
        ? "bg-primary-soft text-primary"
        : status === "needs_info"
          ? "bg-warning-soft text-warning"
          : "bg-muted text-muted-foreground";
  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", tone)}>
      {CASE_STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function DemoBadge({ label = "Fictional demo data" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-demo-soft px-2 py-0.5 text-[11px] font-semibold text-demo">
      <FlaskConical className="h-3 w-3" /> {label}
    </span>
  );
}

export function Disclaimer({ className }: { className?: string }) {
  return (
    <p className={cn("flex items-start gap-2 rounded-lg border bg-card px-3 py-2 text-xs text-muted-foreground", className)}>
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      Care Catalyst helps you prepare documents only. It does not guarantee claim approval or payment, and it does not
      show live insurer or TPA status — no insurer integration is connected.
    </p>
  );
}
