import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { changeCoverage, insurerOptions, isSupportedCoverage, procedureOptions, uniqueOptions, UNSUPPORTED_COVERAGE, type CoverageRow, type CoverageSelection } from "@/lib/coverage";

export function CoverageFields({ rows, value, onChange }: { rows: CoverageRow[]; value: CoverageSelection; onChange: (value: CoverageSelection) => void }) {
  const fields = [
    { key: "tpa", label: "TPA", options: uniqueOptions(rows.map((r) => r.tpa)), disabled: false },
    { key: "insurer", label: "Insurer", options: insurerOptions(rows, value.tpa), disabled: !value.tpa },
    { key: "procedure_name", label: "Procedure / treatment", options: procedureOptions(rows, value.tpa, value.insurer), disabled: !value.insurer },
  ] as const;
  const unsupported = Boolean(value.tpa || value.insurer || value.procedure_name) && (
    !fields[0].options.includes(value.tpa) ||
    (Boolean(value.insurer) && !fields[1].options.includes(value.insurer)) ||
    (Boolean(value.procedure_name) && !isSupportedCoverage(rows, value))
  );
  return <div className="space-y-3">
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((f) => <div key={f.key} className="min-w-0 space-y-1.5">
        <Label htmlFor={`coverage-${f.key}`}>{f.label}</Label>
        <Select value={value[f.key]} disabled={f.disabled} onValueChange={(v) => { if (v) onChange(changeCoverage(value, f.key, v)); }}>
          <SelectTrigger id={`coverage-${f.key}`} aria-label={f.label} title={value[f.key] || undefined}><SelectValue placeholder={`Choose ${f.label.toLowerCase()}`}>{value[f.key] || undefined}</SelectValue></SelectTrigger>
          <SelectContent>{f.options.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent>
        </Select>
      </div>)}
    </div>
    {unsupported && <p role="alert" className="text-sm text-danger">{UNSUPPORTED_COVERAGE} Existing selection: {value.tpa || "No TPA"} · {value.insurer || "No insurer"} · {value.procedure_name || "No procedure"}.</p>}
    {rows.length === 0 && <p role="alert" className="text-sm text-danger">No supported combinations are available. Claim requests cannot be saved.</p>}
    <p className="text-xs text-muted-foreground">Source: TPA_Insurer_Procedure_Coverage_Table.xlsx · Sample mappings, not confirmed insurer coverage. “Group policies only” applies where shown. No claim approval or payment is guaranteed.</p>
  </div>;
}