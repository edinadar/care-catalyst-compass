import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  BadgeCheck,
  ChevronsUpDown,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Stethoscope,
  User,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { displayName } from "@/lib/auth";
import { cn } from "@/lib/utils";

const ROLE_META = {
  admin: { label: "Admin", icon: ShieldCheck, className: "bg-primary-soft text-primary border-primary/30" },
  reviewer: { label: "Claims reviewer", icon: Stethoscope, className: "bg-secondary text-secondary-foreground border-border" },
  patient: { label: "Patient", icon: BadgeCheck, className: "bg-secondary text-secondary-foreground border-border" },
} as const;

function initials(name: string, email: string): string {
  const source = name.trim() || email;
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0]![0]! + parts[1]![0]!).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function AppHeader() {
  const { user, roles, isAdmin, isReviewer } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const links = [
    { to: "/portal", label: "Claims Hub" },
    { to: "/readiness", label: "Readiness" },
    { to: "/dashboard", label: "Dashboard" },
    ...(isReviewer || isAdmin ? [{ to: "/reviewer", label: "Reviewer" }] : []),
    ...(isAdmin ? [{ to: "/admin", label: "Admin" }] : []),
  ] as const;

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const name = displayName(user);
  const email = user?.email ?? "";

  const accountLinks = [
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/portal", label: "Claims Hub", icon: User },
    { to: "/activity", label: "Activity log", icon: Activity },
  ] as const;

  return (
    <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4">
        <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold text-primary">
          <HeartPulse className="h-5 w-5" /> ClaimRight AI
        </Link>
        {user && (
          <nav className="hidden flex-1 items-center gap-1 md:flex">
            {links.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className="rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                activeProps={{ className: "bg-primary-soft text-primary" }}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        )}
        <div className="ml-auto flex items-center gap-2">
          {user && <p className="hidden text-sm font-medium text-muted-foreground sm:block">Welcome, {name.split(" ")[0]}.</p>}
          {user ? (
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center gap-2 rounded-full border border-input bg-background py-1 pl-1 pr-2 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label="Account menu"
                  >
                    <Avatar className="h-7 w-7">
                      <AvatarFallback className="bg-primary-soft text-xs font-semibold text-primary">
                        {initials(name, email)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="hidden max-w-32 truncate text-sm font-medium sm:inline">
                      {name || email}
                    </span>
                    <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-72">
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex items-start gap-3">
                      <Avatar className="mt-0.5 h-10 w-10">
                        <AvatarFallback className="bg-primary-soft text-sm font-semibold text-primary">
                          {initials(name, email)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">{name || "Account"}</p>
                        <p className="truncate text-xs text-muted-foreground">{email}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {(isAdmin ? ["admin"] : isReviewer ? ["reviewer"] : roles.length ? roles : ["patient"]).map(
                            (r) => {
                              const meta = ROLE_META[r as keyof typeof ROLE_META];
                              if (!meta) return null;
                              const Icon = meta.icon;
                              return (
                                <Badge key={r} variant="outline" className={cn("gap-1 px-1.5 py-0 text-[10px]", meta.className)}>
                                  <Icon className="h-3 w-3" /> {meta.label}
                                </Badge>
                              );
                            },
                          )}
                        </div>
                      </div>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {accountLinks.map((l) => (
                    <DropdownMenuItem key={l.to} onClick={() => navigate({ to: l.to })}>
                      <l.icon className="h-4 w-4" /> {l.label}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={signOut}>
                    <LogOut className="h-4 w-4" /> Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
                <Menu className="h-5 w-5" />
              </Button>
            </>
          ) : (
            <Button asChild size="sm">
              <Link to="/auth">Sign in</Link>
            </Button>
          )}
        </div>
      </div>
      {user && (
        <nav className={cn("border-t px-4 py-2 md:hidden", open ? "grid grid-cols-2 gap-1" : "hidden")}>
          {links.map((l) => (
            <Link key={l.to} to={l.to} onClick={() => setOpen(false)} className="rounded-md px-3 py-2 text-sm hover:bg-secondary">
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
