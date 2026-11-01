import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { currentActionItems } from "./action-checklist";

export const coverageQuery = queryOptions({
  queryKey: ["coverage"],
  queryFn: async () => {
    const { data, error } = await supabase.from("coverage_mappings").select("*, coverage_procedures(name), coverage_sources(*)").order("tpa");
    if (error) throw error;
    return data;
  },
});

// RLS decides what each signed-in user can see; these queries never filter by role themselves.
export const casesQuery = queryOptions({
  queryKey: ["cases"],
  queryFn: async () => {
    const { data, error } = await supabase.from("cases").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

// Case creators (the owning user) keyed by user id for "Created by" columns.
// RLS limits what each viewer can read; names simply stay blank for users they cannot see.
export const creatorsQuery = queryOptions({
  queryKey: ["case-creators"],
  queryFn: async () => {
    const { data, error } = await supabase.from("profiles").select("id, full_name, email");
    if (error) throw error;
    return new Map((data ?? []).map((p) => [p.id, (p.full_name?.trim() || p.email || "").trim()] as const));
  },
});

export const caseQuery = (id: string) =>
  queryOptions({
    queryKey: ["case", id],
    queryFn: async () => {
      const [c, docs, vr, actions, notes] = await Promise.all([
        supabase.from("cases").select("*").eq("id", id).maybeSingle(),
        supabase.from("documents").select("*").eq("case_id", id).order("created_at", { ascending: false }),
        supabase.from("validation_results").select("*").eq("case_id", id).order("created_at", { ascending: false }),
        supabase.from("action_items").select("*").eq("case_id", id).order("created_at"),
        supabase.from("reviewer_notes").select("*").eq("case_id", id).order("created_at", { ascending: false }),
      ]);
      if (c.error) throw c.error;
      if (actions.error) throw actions.error;
      return {
        case: c.data,
        documents: docs.data ?? [],
        validations: vr.data ?? [],
        actions: currentActionItems(actions.data ?? [], docs.data ?? []),
        notes: notes.data ?? [],
      };
    },
  });

// Latest-first notes across every case the signed-in user can see (RLS decides visibility).
export const allNotesQuery = queryOptions({
  queryKey: ["notes"],
  queryFn: async () => {
    const { data, error } = await supabase.from("reviewer_notes").select("case_id, note, reviewer_name, created_at").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const checklistsQuery = queryOptions({
  queryKey: ["checklists"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("checklists")
      .select("*, checklist_items(*)")
      .order("scope_type");
    if (error) throw error;
    return data.map((l) => ({ ...l, checklist_items: [...l.checklist_items].sort((a, b) => a.sort_order - b.sort_order) }));
  },
});

export const allValidationsQuery = queryOptions({
  queryKey: ["validations"],
  queryFn: async () => {
    const { data, error } = await supabase.from("validation_results").select("case_id, doc_type, status, created_at");
    if (error) throw error;
    return data;
  },
});

export const activityQuery = queryOptions({
  queryKey: ["activity"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("activity_log")
      .select("*, cases(patient_name, is_demo)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const profilesQuery = queryOptions({
  queryKey: ["profiles"],
  queryFn: async () => {
    const [p, r] = await Promise.all([
      supabase.from("profiles").select("*").order("created_at"),
      supabase.from("user_roles").select("*"),
    ]);
    if (p.error) throw p.error;
    return (p.data ?? []).map((u) => ({ ...u, roles: (r.data ?? []).filter((x) => x.user_id === u.id).map((x) => x.role) }));
  },
});
