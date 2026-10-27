import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { coverageQuery } from "@/lib/queries";
import { CoverageFields } from "@/components/care/CoverageFields";
import { isSupportedCoverage, UNSUPPORTED_COVERAGE } from "@/lib/coverage";

export const Route = createFileRoute("/_authenticated/cases/new")({
  head: () => ({
    meta: [
      { title: "Create case — ClaimRight AI" },
      { name: "description", content: "Start a new cashless pre-authorisation case." },
      { property: "og:title", content: "Create case — ClaimRight AI" },
      { property: "og:description", content: "Start a new cashless pre-authorisation case." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(coverageQuery),
  component: NewCase,
});

const fields = [
  { k: "patient_name", label: "Patient name", required: true },
  { k: "hospital", label: "Hospital", required: true, placeholder: "e.g. Max Healthcare" },
  { k: "policy_number", label: "Policy number" },
  { k: "admission_date", label: "Planned admission date", type: "date" },
  { k: "estimated_cost", label: "Estimated cost (₹)", type: "number" },
] as const;

function NewCase() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: coverage } = useSuspenseQuery(coverageQuery);
  const [form, setForm] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!isSupportedCoverage(coverage, form)) { toast.error(UNSUPPORTED_COVERAGE); return; }
    setBusy(true);
    const { data, error } = await supabase
      .from("cases")
      .insert({
        patient_user_id: user.id,
        patient_name: form["patient_name"] ?? "",
        hospital: form["hospital"] ?? "",
        insurer: form["insurer"] ?? "",
        tpa: form["tpa"] || null,
        policy_number: form["policy_number"] || null,
        admission_date: form["admission_date"] || null,
        procedure_name: form["procedure_name"] || null,
        estimated_cost: form["estimated_cost"] ? Number(form["estimated_cost"]) : null,
      })
      .select()
      .single();
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    await supabase.from("activity_log").insert({ case_id: data.id, actor_id: user.id, kind: "case", message: `Case created for ${data.patient_name}` });
    qc.invalidateQueries();
    toast.success("Case created");
    navigate({ to: "/upload", search: { caseId: data.id } });
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="text-2xl font-bold">Create a case</h1>
      <p className="text-sm text-muted-foreground">Tell us about the planned admission. You'll upload documents next.</p>
      <Card className="mt-6 p-6 shadow-card">
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          {fields.map((f) => (
            <div key={f.k} className="space-y-1.5">
              <Label htmlFor={f.k}>{f.label}</Label>
              <Input
                id={f.k}
                type={"type" in f ? f.type : "text"}
                placeholder={"placeholder" in f ? f.placeholder : undefined}
                required={"required" in f && f.required}
                value={form[f.k] ?? ""}
                onChange={(e) => setForm({ ...form, [f.k]: e.target.value })}
              />
            </div>
          ))}
          <div className="sm:col-span-2"><CoverageFields rows={coverage} value={{ tpa: form["tpa"] ?? "", insurer: form["insurer"] ?? "", procedure_name: form["procedure_name"] ?? "" }} onChange={(v) => setForm((f) => ({ ...f, ...v }))} /></div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={busy || !isSupportedCoverage(coverage, form)} className="w-full sm:w-auto">Create case</Button>
          </div>
        </form>
      </Card>
    </main>
  );
}
