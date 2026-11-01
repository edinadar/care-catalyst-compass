import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DemoBadge } from "@/components/care/badges";
import { supabase } from "@/integrations/supabase/client";
import { casesQuery, checklistsQuery, profilesQuery } from "@/lib/queries";
import { DOC_TYPES, docTypeLabel } from "@/lib/readiness";
import { useAuth, type Role } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin — ClaimRight AI" },
      { name: "description", content: "Manage users, roles, checklists and case assignments." },
      { property: "og:title", content: "Admin — ClaimRight AI" },
      { property: "og:description", content: "ClaimRight AI administration." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { isAdmin, loading } = useAuth();
  if (loading) return null;
  if (!isAdmin) return <main className="p-8 text-sm text-muted-foreground">Admins only.</main>;
  return (
    <main className="mx-auto max-w-6xl space-y-4 px-4 py-6">
      <h1 className="text-2xl font-bold">Admin</h1>
      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">Users & roles</TabsTrigger>
          <TabsTrigger value="cases">Case assignment</TabsTrigger>
          <TabsTrigger value="checklists">Checklists</TabsTrigger>
        </TabsList>
        <TabsContent value="users"><Users /></TabsContent>
        <TabsContent value="cases"><Assign /></TabsContent>
        <TabsContent value="checklists"><Checklists /></TabsContent>
      </Tabs>
    </main>
  );
}

function Users() {
  const { data } = useSuspenseQuery(profilesQuery);
  const { user } = useAuth();
  const qc = useQueryClient();
  async function toggle(uid: string, role: Role, on: boolean) {
    const r = on
      ? await supabase.from("user_roles").insert({ user_id: uid, role })
      : await supabase.from("user_roles").delete().eq("user_id", uid).eq("role", role);
    if (r.error) { toast.error(r.error.message); return; }
    qc.invalidateQueries({ queryKey: ["profiles"] });
  }
  return (
    <Card className="divide-y p-0 shadow-card">
      {data.map((u) => (
        <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div><p className="font-medium">{u.full_name}</p><p className="text-xs text-muted-foreground">{u.email}</p></div>
          <div className="flex gap-4">
            {(["patient", "reviewer", "admin"] as Role[]).map((r) => (
              <label key={r} className="flex items-center gap-2 text-sm capitalize">
                <Switch checked={u.roles.includes(r)} disabled={r === "admin" && u.id === user?.id} onCheckedChange={(v) => toggle(u.id, r, v)} /> {r}
              </label>
            ))}
          </div>
        </div>
      ))}
    </Card>
  );
}

function Assign() {
  const { data: cases } = useSuspenseQuery(casesQuery);
  const { data: users } = useSuspenseQuery(profilesQuery);
  const qc = useQueryClient();
  const reviewers = users.filter((u) => u.roles.includes("reviewer"));
  const creatorOf = (uid: string | null) => {
    if (!uid) return "—";
    const u = users.find((x) => x.id === uid);
    return u?.full_name?.trim() || u?.email || "—";
  };
  async function assign(id: string, rid: string) {
    const { error } = await supabase.from("cases").update({ assigned_reviewer_id: rid === "none" ? null : rid }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries();
    toast.success("Reviewer assigned");
  }
  return (
    <Card className="divide-y p-0 shadow-card">
      {reviewers.length === 0 && <p className="p-4 text-sm text-muted-foreground">Give someone the reviewer role first.</p>}
      {cases.map((c) => (
        <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div><p className="font-medium">{c.patient_name} {c.is_demo && <DemoBadge label="Demo" />}</p><p className="text-xs text-muted-foreground">{c.hospital} · {c.insurer}</p><p className="text-xs text-muted-foreground">Created by {creatorOf(c.patient_user_id)}</p></div>
          <Select value={c.assigned_reviewer_id ?? "none"} onValueChange={(v) => assign(c.id, v)}>
            <SelectTrigger className="w-60"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Unassigned</SelectItem>
              {reviewers.map((r) => <SelectItem key={r.id} value={r.id}>{r.full_name ?? r.email}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      ))}
    </Card>
  );
}

function Checklists() {
  const { data } = useSuspenseQuery(checklistsQuery);
  const qc = useQueryClient();
  const [newList, setNewList] = useState({ entity_name: "", scope_type: "insurer", source: "" });
  const [newItem, setNewItem] = useState<Record<string, { doc_type: string; label: string }>>({});
  const refresh = () => qc.invalidateQueries({ queryKey: ["checklists"] });

  async function addList() {
    if (!newList.entity_name || !newList.source) { toast.error("Name and source are required"); return; }
    const { error } = await supabase.from("checklists").insert({
      name: `${newList.entity_name} checklist`,
      entity_name: newList.entity_name,
      scope_type: newList.scope_type,
      source: newList.source,
      source_date: new Date().toISOString().slice(0, 10),
      is_demo: false,
    });
    if (error) { toast.error(error.message); return; }
    setNewList({ entity_name: "", scope_type: "insurer", source: "" });
    refresh();
  }
  async function addItem(listId: string) {
    const it = newItem[listId];
    if (!it?.label) return;
    const { error } = await supabase.from("checklist_items").insert({ checklist_id: listId, doc_type: it.doc_type || "reports", label: it.label, sort_order: 99 });
    if (error) { toast.error(error.message); return; }
    setNewItem({ ...newItem, [listId]: { doc_type: "reports", label: "" } });
    refresh();
  }
  async function del(id: string) {
    const { error } = await supabase.from("checklist_items").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    refresh();
  }

  return (
    <div className="space-y-4">
      <Card className="grid gap-2 p-4 shadow-card sm:grid-cols-[1fr_160px_1fr_auto]">
        <Input placeholder="Hospital / insurer / TPA name" value={newList.entity_name} onChange={(e) => setNewList({ ...newList, entity_name: e.target.value })} />
        <Select value={newList.scope_type} onValueChange={(v) => setNewList({ ...newList, scope_type: v })}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="insurer">Insurer</SelectItem></SelectContent>
        </Select>
        <Input placeholder="Source (e.g. insurer document checklist)" value={newList.source} onChange={(e) => setNewList({ ...newList, source: e.target.value })} />
        <Button onClick={addList}>Add checklist</Button>
      </Card>
      {data.map((l) => (
        <Card key={l.id} className="p-4 shadow-card">
          <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{l.name}</h3><span className="text-xs uppercase text-muted-foreground">{l.scope_type}</span>{l.is_demo && <DemoBadge label="Demo" />}</div>
          <p className="text-xs text-muted-foreground">Source: {l.source} · Dated {l.source_date}</p>
          <ul className="mt-2 divide-y">
            {l.checklist_items.map((i) => (
              <li key={i.id} className="flex items-center justify-between py-2 text-sm">
                <span>{i.label} <span className="text-xs text-muted-foreground">({docTypeLabel(i.doc_type)})</span></span>
                <Button size="icon" variant="ghost" onClick={() => del(i.id)} aria-label="Remove"><Trash2 className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap gap-2">
            <Select value={newItem[l.id]?.doc_type ?? "reports"} onValueChange={(v) => setNewItem({ ...newItem, [l.id]: { label: newItem[l.id]?.label ?? "", doc_type: v } })}>
              <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
              <SelectContent>{DOC_TYPES.map((d) => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}</SelectContent>
            </Select>
            <Input className="flex-1" placeholder="Item label" value={newItem[l.id]?.label ?? ""} onChange={(e) => setNewItem({ ...newItem, [l.id]: { doc_type: newItem[l.id]?.doc_type ?? "reports", label: e.target.value } })} />
            <Button variant="outline" onClick={() => addItem(l.id)}>Add item</Button>
          </div>
        </Card>
      ))}
    </div>
  );
}
