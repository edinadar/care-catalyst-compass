import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type Role = "admin" | "reviewer" | "patient";
interface AuthState {
  user: User | null;
  roles: Role[];
  loading: boolean;
  isAdmin: boolean;
  isReviewer: boolean;
}
const Ctx = createContext<AuthState>({ user: null, roles: [], loading: true, isAdmin: false, isReviewer: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async (u: User | null) => {
      setUser(u);
      if (u) {
        const { data } = await supabase.from("user_roles").select("role").eq("user_id", u.id);
        setRoles((data ?? []).map((r) => r.role as Role));
      } else setRoles([]);
      setLoading(false);
    };
    supabase.auth.getUser().then(({ data }) => load(data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") load(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  return (
    <Ctx.Provider value={{ user, roles, loading, isAdmin: roles.includes("admin"), isReviewer: roles.includes("reviewer") }}>
      {children}
    </Ctx.Provider>
  );
}
export const useAuth = () => useContext(Ctx);

/** Best available name for a signed-in user: entered name, OAuth name, then email prefix. */
export function displayName(user: User | null): string {
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const keep = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : "");
  return keep(meta["full_name"]) || keep(meta["name"]) || (user?.email ? user.email.split("@")[0] ?? "" : "");
}
