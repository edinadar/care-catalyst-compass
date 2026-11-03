import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Activity, ArrowDown, ArrowUp, ArrowUpDown, ClipboardCheck, FileWarning, Search, Trash2, UserRoundSearch, FolderOpen } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { CaseStatusBadge, DemoBadge, Disclaimer, StatusBadge } from "@/components/care/badges";
import { CaseIdCell } from "@/components/care/CaseId";
import { CaseStatusChart, ReadinessCategoryChart } from "@/components/care/charts";
import { allNotesQuery, allValidationsQuery, casesQuery, checklistsQuery, creatorsQuery } from "@/lib/queries";
import { CASE_STATUS_LABEL, docTypeLabel, evaluateChecklist, STATUS_LABEL } from "@/lib/readiness";
import { useAuth } from "@/lib/auth";
import { sortTableRows } from "@/lib/table-sort";
import { canDeleteDashboardCase, dashboardSelection } from "@/lib/dashboard-selection";

const sortColumns = [
  { key: "case_code", label: "Case ID" },
  { key: "patient_name", label: "Patient" },
  { key: "creator", label: "Created by" },
  { key: "hospital", label: "Hospital" },
  { key: "insurer", label: "Insurer" },
  { key: "tpa", label: "TPA" },
  { key: "admission_date", label: "Admission" },
  { key: "readiness_score", label: "Readiness" },
  { key: "note", label: "Latest note" },
] as const;
type SortKey = (typeof sortColumns)[number]["key"];

type Search = { q?: string | undefined; hospital?: string | undefined; insurer?: string | undefined; tpa?: string | undefined; status?: string | undefined };

export const Route = createFileRoute("/_authenticated/dashboard")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    q: typeof s["q"] === "string" ? s["q"] : undefined,
    hospital: typeof s["hospital"] === "string" ? s["hospital"] : undefined,
    insurer: typeof s["insurer"] === "string" ? s["insurer"] : undefined,
    tpa: typeof s["tpa"] === "string" ? s["tpa"] : undefined,
    status: typeof s["status"] === "string" ? s["status"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Dashboard — ClaimRight AI" },
      { name: "description", content: "Your cashless pre-authorisation cases, document readiness and recent activity." },
      { property: "og:title", content: "Dashboard — ClaimRight AI" },
      { property: "og:description", content: "Track case readiness and documents." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(casesQuery),
      context.queryClient.ensureQueryData(allValidationsQuery),
      context.queryClient.ensureQueryData(checklistsQuery),
      context.queryClient.ensureQueryData(allNotesQuery),
      context.queryClient.ensureQueryData(creatorsQuery),
    ]),
  component: Dashboard,
  errorComponent: ({ error }) => <div className="p-8 text-danger">{(error as Error).message}</div>,
});

function Dashboard() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/dashboard" });
  const queryClient = useQueryClient();
  const { user, isAdmin, isReviewer } = useAuth();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; direction: "asc" | "desc" } | null>(null);
  const { data: cases } = useSuspenseQuery(casesQuery);
  const { data: validations } = useSuspenseQuery(allValidationsQuery);
  const { data: checklists } = useSuspenseQuery(checklistsQuery);
  const { data: notes } = useSuspenseQuery(allNotesQuery);
  const { data: creators } = useSuspenseQuery(creatorsQuery);
  // Notes arrive latest-first, so the first entry per case is the most recent.
  const latestNote = new Map(notes.map((n) => [n.case_id, n] as const).reverse());
  const toggleSort = (key: SortKey) => setSort(previous => ({
    key,
    direction: previous?.key === key && previous.direction === "asc" ? "desc" : "asc",
  }));

  const set = (k: keyof Search, v: string | undefined) => {
    setSelected(new Set());
    return navigate({ search: (p) => ({ ...p, [k]: v && v !== "all" ? v : undefined }) });
  };

  const uniq = (k: "hospital" | "insurer" | "tpa") => [...new Set(cases.map((c) => c[k]).filter(Boolean) as string[])];

  const q = search.q?.trim().toLowerCase();
  const filtered = cases.filter(
    (c) =>
      (!q || c.patient_name.toLowerCase().includes(q) || c.case_code?.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)) &&
      (!search.hospital || c.hospital === search.hospital) &&
      (!search.insurer || c.insurer === search.insurer) &&
      (!search.tpa || c.tpa === search.tpa) &&
      (!search.status || c.status === search.status),
  );

  // Per-case readiness from that case's matching checklists.
  const perCase = useMemo(
    () =>
      filtered.map((c) => {
        const items = checklists.filter((l) => l.scope_type === "insurer" && l.entity_name === c.insurer).flatMap((l) => l.checklist_items);
        const uniqueItems = [...new Map(items.map((i) => [i.doc_type, i])).values()];
        return { c, rows: evaluateChecklist(uniqueItems, validations.filter((v) => v.case_id === c.id) as never) };
      }),
    [filtered, checklists, validations],
  );

  const sortedCases = sort ? sortTableRows(perCase, ({ c }) => {
    if (sort.key === "creator") return c.patient_user_id ? creators.get(c.patient_user_id) : null;
    if (sort.key === "note") return latestNote.get(c.id)?.note;
    return c[sort.key];
  }, sort.direction) : perCase;

  const { selectedRows: selectedDetails, scope } = dashboardSelection(perCase, selected, ({ c }) => c.id);
  const scopedCases = scope.map(({ c }) => c);
  const selectedCases = selectedDetails.map(({ c }) => c);

  // Missing optional documents never hold a case back.
  const notReady = (r: { status: string; optional?: boolean }) => r.status !== "present" && !(r.optional && r.status === "missing");
  const docsPending = scope.reduce((n, p) => n + p.rows.filter(notReady).length, 0);
  const problemTypes = Object.entries(
    scope.flatMap((p) => p.rows).filter(notReady)
      .reduce<Record<string, number>>((counts, row) => ({ ...counts, [row.doc_type]: (counts[row.doc_type] ?? 0) + 1 }), {}),
  ).sort((a, b) => b[1] - a[1]);
  const cards = [
    { label: "Total cases", value: scopedCases.length, icon: FolderOpen },
    { label: "Documents pending", value: docsPending, icon: FileWarning },
    { label: "Ready for review", value: scopedCases.filter((c) => c.status === "ready_for_review").length, icon: ClipboardCheck },
    { label: "Human reviews pending", value: scopedCases.filter((c) => c.needs_human_review && c.status !== "review_complete").length, icon: UserRoundSearch },
  ];

  // The shared demo case is excluded from deletion; owners delete their own cases, admins any (enforced in the database too).
  const canDelete = (c: (typeof filtered)[number]) => canDeleteDashboardCase(c, user?.id, isAdmin);
  const showSelect = filtered.length > 0;
  const canDeleteSelection = selectedCases.length > 0 && selectedCases.every(canDelete);
  const toggleCase = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const toggleAll = (on: boolean) => setSelected(on ? new Set(filtered.map((c) => c.id)) : new Set());

  const deleteSelected = async () => {
    if (!canDeleteSelection) return;
    setDeleting(true);
    try {
      const ids = selectedCases.map(c => c.id);
      const { data: docs } = await supabase.from("documents").select("storage_path").in("case_id", ids);
      const paths = (docs ?? []).map((d) => d.storage_path).filter(Boolean) as string[];
      if (paths.length > 0) await supabase.storage.from("case-documents").remove(paths);
      const { error } = await supabase.from("cases").delete().in("id", ids);
      if (error) throw error;
      toast.success(`${ids.length} case${ids.length === 1 ? "" : "s"} deleted.`);
      setSelected(new Set());
      setConfirmOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["cases"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete the selected cases.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold md:text-3xl">{isAdmin ? "All cases" : isReviewer ? "Assigned cases" : "My cases"}</h1>
          <p className="text-sm text-muted-foreground">
            {isAdmin ? "Admins see every case." : isReviewer ? "Cases assigned to you, plus the shared demo case." : "Only your own cases, plus the shared demo case."}
          </p>
        </div>
        <div className="flex items-center gap-3" aria-live="polite">
          <span className="text-sm text-muted-foreground">{selectedCases.length ? `${selectedCases.length} selected case${selectedCases.length === 1 ? "" : "s"}` : `${filtered.length} cases`}</span>
          {selectedCases.length > 0 && <Button variant="outline" size="sm" onClick={() => setSelected(new Set())}>Clear selection</Button>}
        </div>
      </div>

      <section aria-label="Case summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label} className="p-4 text-center shadow-card">
            <div className="flex items-center justify-center gap-2 text-muted-foreground">
              <c.icon className="h-4 w-4 text-primary" />
              <span className="text-xs font-medium sm:text-sm">{c.label}</span>
            </div>
            <div className="mt-2 font-display text-3xl font-bold">{c.value}</div>
          </Card>
        ))}
      </section>

      <Card className="p-4 shadow-card">
        <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search patient or case ID" className="pl-8" value={search.q ?? ""} onChange={(e) => set("q", e.target.value)} />
          </div>
          <FilterSelect label="Hospital" allLabel="All hospitals" value={search.hospital} options={uniq("hospital")} onChange={(v) => set("hospital", v)} />
          <FilterSelect label="Insurer" allLabel="All insurers" value={search.insurer} options={uniq("insurer")} onChange={(v) => set("insurer", v)} />
          <FilterSelect label="TPA" allLabel="All TPAs" value={search.tpa} options={uniq("tpa")} onChange={(v) => set("tpa", v)} />
          <FilterSelect label="Status" allLabel="All statuses" value={search.status} options={Object.keys(CASE_STATUS_LABEL)} labels={CASE_STATUS_LABEL} onChange={(v) => set("status", v)} />
        </div>
        {selectedCases.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-primary/30 bg-primary-soft px-3 py-2">
            <span className="text-sm font-medium">{selectedCases.length} case{selectedCases.length === 1 ? "" : "s"} selected</span>
            <Button size="sm" variant="destructive" className="bg-destructive-light hover:bg-destructive-light/90" disabled={!canDeleteSelection} title={!canDeleteSelection ? "Demo cases and cases you do not own cannot be deleted." : undefined} onClick={() => setConfirmOpen(true)}>
              <Trash2 className="mr-1.5 h-4 w-4" /> Delete selected
            </Button>
          </div>
        )}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {showSelect && (
                  <TableHead className="w-10">
                    <Checkbox
                      aria-label="Select all cases"
                      checked={selectedCases.length === filtered.length ? true : selectedCases.length > 0 ? "indeterminate" : false}
                      onCheckedChange={(v) => toggleAll(v === true)}
                    />
                  </TableHead>
                )}
                {sortColumns.map(column => {
                  const active = sort?.key === column.key;
                  const Icon = active ? (sort.direction === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
                  return (
                    <TableHead key={column.key} aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : "none"}>
                      <Button variant="ghost" size="sm" className="h-8 gap-1 px-0 hover:bg-transparent" onClick={() => toggleSort(column.key)}
                        aria-label={`Sort by ${column.label}`} title={`Sort by ${column.label}`}>
                        {column.label}<Icon className={active ? "h-3.5 w-3.5 text-primary" : "h-3.5 w-3.5 text-muted-foreground"} />
                      </Button>
                    </TableHead>
                  );
                })}
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {perCase.length === 0 && (
                <TableRow><TableCell colSpan={showSelect ? 11 : 10} className="py-8 text-center text-muted-foreground">No cases match these filters.</TableCell></TableRow>
              )}
              {sortedCases.map(({ c }) => (
                <TableRow key={c.id} className="cursor-pointer" data-state={selected.has(c.id) ? "selected" : undefined} onClick={(event) => {
                  if (event.target instanceof Element && event.target.closest("button, a, input, [role=checkbox]")) return;
                  toggleCase(c.id, !selected.has(c.id));
                }}>
                  {showSelect && (
                    <TableCell>
                      <Checkbox
                        aria-label={`Select case ${c.patient_name}`}
                        checked={selected.has(c.id)}
                        onCheckedChange={(v) => toggleCase(c.id, v === true)}
                      />
                    </TableCell>
                  )}
                  <TableCell className="whitespace-nowrap"><CaseIdCell code={c.case_code} /></TableCell>
                  <TableCell className="font-medium">
                    <div>{c.patient_name}</div>
                    {c.is_demo && <DemoBadge label="Demo case" />}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">{c.patient_user_id ? creators.get(c.patient_user_id) || "—" : "—"}</TableCell>
                  <TableCell>{c.hospital}</TableCell>
                  <TableCell>{c.insurer}</TableCell>
                  <TableCell>{c.tpa ?? "—"}</TableCell>
                  <TableCell>{c.admission_date ?? "—"}</TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <span className="text-sm font-semibold">{c.readiness_score}%</span>
                      <CaseStatusBadge status={c.status} />
                    </div>
                  </TableCell>
                  <TableCell className="max-w-56">
                    {latestNote.get(c.id) ? (
                      <div className="text-xs">
                        <p className="line-clamp-2" title={latestNote.get(c.id)?.note}>{latestNote.get(c.id)?.note}</p>
                        <p className="mt-0.5 text-[10px] text-muted-foreground">{latestNote.get(c.id)?.reviewer_name ?? "Team"} · {new Date(latestNote.get(c.id)?.created_at ?? "").toLocaleDateString()}</p>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button asChild size="sm" variant="outline"><Link to="/readiness" search={{ caseId: c.id }}>Check</Link></Button>
                      <Button asChild size="sm" variant="outline"><Link to="/readiness" search={{ caseId: c.id }}>Upload</Link></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>


      <section className="grid gap-4 lg:grid-cols-3">
        <CaseStatusChart cases={scopedCases} />
        <ReadinessCategoryChart statuses={scope.flatMap((p) => p.rows.filter(r => !(r.optional && r.status === "missing")).map((r) => r.status))} />
        <Card className="p-5 shadow-card">
          <h3 className="font-semibold">Documents most often not ready</h3>
          <ul className="mt-3 space-y-2">
            {problemTypes.length === 0 && <li className="text-sm text-muted-foreground">Everything is in order.</li>}
            {problemTypes.map(([type, count]) => <li key={type} className="flex justify-between gap-3 text-sm"><span>{docTypeLabel(type)}</span><b>{count}</b></li>)}
          </ul>
          <p className="mt-3 text-[11px] text-muted-foreground">Includes fictional demo data. Categories: {Object.values(STATUS_LABEL).join(", ")}.</p>
        </Card>
      </section>

      {selectedDetails.length > 0 && (
        <section aria-label="Selected case details" className="space-y-4 border-t pt-5">
          <h2 className="text-xl font-semibold">Selected case details</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {selectedDetails.map(({ c, rows }) => (
              <Card key={c.id} className="min-w-0 space-y-4 p-5 shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CaseIdCell code={c.case_code} />
                    <h3 className="mt-1 break-words font-semibold">{c.patient_name}</h3>
                    {c.is_demo && <DemoBadge label="Demo case" />}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-2xl font-bold text-primary">{c.readiness_score}%</span>
                    <CaseStatusBadge status={c.status} />
                  </div>
                </div>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  {[
                    ["Created by", c.patient_user_id ? creators.get(c.patient_user_id) : null],
                    ["Hospital", c.hospital], ["Insurer", c.insurer], ["TPA", c.tpa],
                    ["Admission", c.admission_date], ["Human review", c.needs_human_review ? "Required" : "Not required"],
                  ].map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words">{value || "—"}</dd></div>)}
                </dl>
                <ul className="divide-y border-y">
                  {rows.map(r => <li key={r.doc_type} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span>{r.label}</span>{r.optional && r.status === "missing" ? <span className="text-xs text-muted-foreground">Optional</span> : <StatusBadge status={r.status} />}</li>)}
                  {rows.length === 0 && <li className="py-2 text-sm text-muted-foreground">No matching insurer checklist.</li>}
                </ul>
                {latestNote.get(c.id) && <div className="text-sm"><p className="text-xs text-muted-foreground">Latest note</p><p className="whitespace-pre-wrap break-words">{latestNote.get(c.id)?.note}</p></div>}
                <Button asChild size="sm"><Link to="/readiness" search={{ caseId: c.id }}>Readiness Check</Link></Button>
              </Card>
            ))}
          </div>
        </section>
      )}

      <Disclaimer />
      <div className="border-t pt-3">
          <Link
            to="/activity"
            aria-label="Recent activity"
            className="inline-flex items-center gap-2 text-sm underline-offset-4 hover:underline"
          >
            <Activity className="h-4 w-4" /> Recent activity
          </Link>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={(o) => !deleting && setConfirmOpen(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selectedCases.length} case{selectedCases.length === 1 ? "" : "s"}?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {selectedCases.length === 1 ? "this case record" : "these case records"}? This permanently removes
              {selectedCases.length === 1 ? " the case" : " the cases"}
              {selectedCases.length > 0 && ` for ${selectedCases.map((c) => c.patient_name).join(", ")}`}, including uploaded documents, validation results and notes. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={(e) => { e.preventDefault(); void deleteSelected(); }} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting ? "Deleting…" : "Yes, delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

function FilterSelect({ label, allLabel, value, options, labels, onChange }: { label: string; allLabel: string; value?: string | undefined; options: string[]; labels?: Record<string, string> | undefined; onChange: (v: string) => void }) {
  return (
    <Select value={value ?? "all"} onValueChange={onChange}>
      <SelectTrigger><SelectValue placeholder={label} /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{allLabel}</SelectItem>
        {options.map((o) => <SelectItem key={o} value={o}>{labels?.[o] ?? o}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
