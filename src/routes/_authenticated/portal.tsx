import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { CalendarDays, ListChecks, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DemoBadge, Disclaimer } from "@/components/care/badges";
import { supabase } from "@/integrations/supabase/client";
import { casesQuery, checklistsQuery, coverageQuery } from "@/lib/queries";
import { CoverageFields } from "@/components/care/CoverageFields";
import { isSupportedCoverage, UNSUPPORTED_COVERAGE } from "@/lib/coverage";
import { isOptionalDocType, mergeChecklists } from "@/lib/readiness";
import { useAuth } from "@/lib/auth";
import { CaseIdCell } from "@/components/care/CaseId";

export const Route = createFileRoute("/_authenticated/portal")({
  head: () => ({
    meta: [
      { title: "Claims Hub — ClaimRight AI" },
      { name: "description", content: "Enter your insurance details and admission dates to get your document checklist." },
      { property: "og:title", content: "Claims Hub — ClaimRight AI" },
      { property: "og:description", content: "Your personalised cashless pre-authorisation checklist." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(casesQuery), context.queryClient.ensureQueryData(checklistsQuery), context.queryClient.ensureQueryData(coverageQuery)]),
  component: Portal,
});

const schema = z
  .object({
    patient_name: z.string().trim().min(1, "Enter the patient's name").max(100),
    patient_email: z
      .string()
      .trim()
      .max(120)
      .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), { message: "Enter a valid email id" }),
    hospital: z.string().trim().min(1, "Choose a hospital").max(100),
    insurer: z.string().trim().min(1, "Choose an insurer").max(100),
    tpa: z.string().trim().max(100),
    patient_relation: z.union([z.literal(""), z.literal("Self"), z.literal("Dependent"), z.literal("Caregiver")]),
    policy_number: z.string().trim().max(50),
    admission_date: z.string().min(1, "Enter the admission date"),
    discharge_date: z.string(),
    procedure_name: z.string().trim().max(200),
    estimated_cost: z
      .string()
      .trim()
      .max(15)
      .refine((v) => v === "" || (/^\d+(\.\d{1,2})?$/.test(v) && Number(v) >= 0), {
        message: "Enter a valid amount in rupees",
      }),
  })
  .refine((v) => !v.discharge_date || v.discharge_date >= v.admission_date, { message: "Discharge must be on or after admission", path: ["discharge_date"] });

type Form = z.input<typeof schema>;
const blank: Form = { patient_name: "", patient_email: "", patient_relation: "Self", hospital: "", insurer: "", tpa: "", policy_number: "", admission_date: "", discharge_date: "", procedure_name: "", estimated_cost: "" };

function Portal() {
  const { user } = useAuth();
  const { data: cases } = useSuspenseQuery(casesQuery);
  const { data: lists } = useSuspenseQuery(checklistsQuery);
  const { data: coverage } = useSuspenseQuery(coverageQuery);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const mine = cases.filter((c) => (c.patient_user_id === user?.id && !c.is_demo) || c.is_demo);
  const [editing, setEditing] = useState<string>("new");
  const isDemoSelected = !!mine.find((c) => c.id === editing)?.is_demo;
  const [form, setForm] = useState<Form>(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const byType = (t: string) => [...new Set(lists.filter((l) => l.scope_type === t).map((l) => l.entity_name))];
  const checklist = useMemo(() => mergeChecklists(lists.filter((l) => l.scope_type === "insurer"), [form.insurer]).filter((i) => i.required || isOptionalDocType(i.doc_type)), [lists, form.insurer]);
  const usedLists = lists.filter((l) => l.scope_type === "insurer" && l.entity_name.toLowerCase() === form.insurer.toLowerCase());

  function pick(id: string) {
    setEditing(id);
    setErrors({});
    const c = mine.find((x) => x.id === id);
    setForm(
      c
        ? { patient_name: c.patient_name, patient_email: c.patient_email ?? "", patient_relation: (c.patient_relation ?? "") as Form["patient_relation"], hospital: c.hospital, insurer: c.insurer, tpa: c.tpa ?? "", policy_number: c.policy_number ?? "", admission_date: c.admission_date ?? "", discharge_date: c.discharge_date ?? "", procedure_name: c.procedure_name ?? "", estimated_cost: c.estimated_cost == null ? "" : String(c.estimated_cost) }
        : blank,
    );
  }
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  function viewChecklist() {
    document.getElementById("portal-checklist")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!isSupportedCoverage(coverage, form)) { setErrors({ coverage: UNSUPPORTED_COVERAGE }); return; }
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    setBusy(true);
    const v = parsed.data;
    const row = { ...v, patient_relation: v.patient_relation || null, tpa: v.tpa || null, policy_number: v.policy_number || null, discharge_date: v.discharge_date || null, procedure_name: v.procedure_name || null, estimated_cost: v.estimated_cost ? Number(v.estimated_cost) : null };
    const res =
      editing === "new"
        ? await supabase.from("cases").insert({ ...row, patient_user_id: user.id }).select("id").single()
        : await supabase.from("cases").update(row).eq("id", editing).select("id").single();
    setBusy(false);
    if (res.error) {
      toast.error(res.error.message);
      return;
    }
    await supabase.from("activity_log").insert({ case_id: res.data.id, actor_id: user.id, kind: "case", message: editing === "new" ? `Claims Hub: case created for ${v.patient_name}` : "Claims Hub: details updated" });
    qc.invalidateQueries();
    toast.success("Saved — your checklist is ready");
    navigate({ to: "/readiness", search: { caseId: res.data.id } });
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      <div className="rounded-2xl bg-hero p-6 text-primary-foreground shadow-card">
        <h1 className="text-2xl font-bold md:text-3xl">Let's get your documents ready.</h1>
        <p className="mt-2 md:whitespace-nowrap text-sm opacity-90">Enter your insurance details and admission dates. Your document checklist fills in automatically from{"\u00A0"}your{"\u00A0"}insurer.</p>
      </div>

      {mine.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Working on:</span>
          <Select value={editing} onValueChange={pick}>
              <SelectTrigger className="w-full sm:w-auto sm:min-w-72 sm:max-w-full bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="new" className="bg-primary/15 font-semibold text-primary data-[highlighted]:bg-primary data-[highlighted]:text-primary-foreground">+ New Case</SelectItem>
              {mine.map((c) => <SelectItem key={c.id} value={c.id}>{c.is_demo ? "Demo · " : ""}{c.case_code} · {c.patient_name} · {c.hospital} · {c.admission_date ?? "no date"}</SelectItem>)}
            </SelectContent>
          </Select>
          {editing !== "new" && <CaseIdCell code={mine.find((c) => c.id === editing)?.case_code ?? null} />}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card className="p-6 shadow-card">
          <form onSubmit={save} noValidate className="space-y-6">
            <section className="space-y-4">
              <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4 text-primary" /> Insurance details</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Patient name" error={errors["patient_name"]}><Input placeholder="Full name as on your health card" value={form.patient_name} onChange={(e) => set("patient_name")(e.target.value)} /></Field>
                <Field label="Email id" error={errors["patient_email"]}><Input type="email" placeholder="e.g. rahul@gmail.com" value={form.patient_email} onChange={(e) => set("patient_email")(e.target.value)} /></Field>
                <Field label="Relation">
                  <Select {...(form.patient_relation ? { value: form.patient_relation } : {})} onValueChange={(v) => set("patient_relation")(v)}>
                    <SelectTrigger aria-label="Relation" className="bg-card"><SelectValue placeholder="Select relation" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Self">Self</SelectItem>
                      <SelectItem value="Dependent">Dependent</SelectItem>
                      <SelectItem value="Caregiver">Caregiver</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Policy number" error={errors["policy_number"]}><Input placeholder="As on your health card" value={form.policy_number} onChange={(e) => set("policy_number")(e.target.value)} /></Field>
              </div>
              <CoverageFields rows={coverage} value={form} onChange={(v) => { setForm((f) => ({ ...f, ...v })); setErrors({}); }} />
              {errors["coverage"] && <p role="alert" className="text-sm text-danger">{errors["coverage"]}</p>}
            </section>
            <section className="space-y-4">
              <h2 className="flex items-center gap-2 font-semibold"><CalendarDays className="h-4 w-4 text-primary" /> Admission</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Hospital" error={errors["hospital"]}><Combo value={form.hospital} options={byType("hospital")} onChange={set("hospital")} placeholder="Hospital name" /></Field>
                <Field label="Admission date" error={errors["admission_date"]}><Input type="date" value={form.admission_date} onChange={(e) => set("admission_date")(e.target.value)} /></Field>
                <Field label="Expected discharge (optional)" error={errors["discharge_date"]}><Input type="date" min={form.admission_date || undefined} value={form.discharge_date} onChange={(e) => set("discharge_date")(e.target.value)} /></Field>
                <Field label="Estimated cost (₹)" error={errors["estimated_cost"]}>
                  <Input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    placeholder="e.g. 65000"
                    className="[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    value={form.estimated_cost}
                    onChange={(e) => set("estimated_cost")(e.target.value)}
                  />
                </Field>
              </div>
            </section>
            {editing === "new" ? (
              <div className="flex flex-wrap gap-3">
                <Button type="button" onClick={viewChecklist}>View Checklist</Button>
                <Button type="submit" disabled={busy || !isSupportedCoverage(coverage, form)}>Create Case</Button>
              </div>
            ) : isDemoSelected ? (
              <p className="text-sm text-muted-foreground">This is the shared demo case — you can view its details and checklist, but it can't be changed.</p>
            ) : (
              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={busy || !isSupportedCoverage(coverage, form)}>Update details</Button>
                <Button type="button" className="bg-primary-bright text-primary-foreground hover:bg-primary-bright/90" onClick={() => navigate({ to: "/readiness", search: { caseId: editing } })}>Readiness Check</Button>
              </div>
            )}
          </form>
        </Card>

        <Card id="portal-checklist" className="h-fit scroll-mt-20 p-6 shadow-card">
          <h2 className="flex items-center gap-2 font-semibold"><ListChecks className="h-4 w-4 text-primary" /> Your document checklist</h2>
          {checklist.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">We don't have a checklist for this insurer yet. Ask your insurer for their list.</p>
          ) : (
            <ol className="mt-3 space-y-2">
              {checklist.map((i, n) => (
                <li key={i.doc_type} className="flex gap-3 rounded-lg border bg-background p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">{n + 1}</span>
                  <div>
                    <p className="text-sm font-medium">{i.label} {isOptionalDocType(i.doc_type) && <span className="ml-1 text-[10px] font-semibold uppercase text-muted-foreground">Optional</span>}</p>
                    {i.guidance && <p className="mt-0.5 text-xs text-muted-foreground">{i.guidance}</p>}
                  </div>
                </li>
              ))}
            </ol>
          )}
          <div className="mt-4 space-y-1 border-t pt-3">
            {usedLists.map((l) => (
              <p key={l.id} className="text-[11px] text-muted-foreground">
                {l.is_demo && <DemoBadge label="Demo" />} {l.name} — {l.source} · dated {l.source_date}
              </p>
            ))}
          </div>
          {form.admission_date && <p className="mt-3 text-xs text-muted-foreground">Tip: hospitals usually need pre-authorisation papers a few days before {form.admission_date}. Check with your hospital desk.</p>}
          <Button asChild variant="link" className="px-0"><Link to="/readiness">Already have documents? Upload them on the Readiness page →</Link></Button>
        </Card>
      </div>
      <Disclaimer />
    </main>
  );
}

function Field({ label, error, children }: { label: string; error?: string | undefined; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

/** Free text with suggestions from configured checklists. */
function Combo({ value, options, onChange, placeholder }: { value: string; options: string[]; onChange: (v: string) => void; placeholder: string }) {
  const id = `opts-${placeholder.replace(/\W/g, "")}`;
  return (
    <>
      <Input list={id} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      <datalist id={id}>{options.map((o) => <option key={o} value={o} />)}</datalist>
    </>
  );
}
