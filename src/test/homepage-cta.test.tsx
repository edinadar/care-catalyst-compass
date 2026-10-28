import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const auth = vi.hoisted(() => ({ user: null as { email: string } | null, loading: false }));

vi.mock("@/lib/auth", () => ({
  useAuth: () => ({
    user: auth.user,
    roles: [],
    loading: auth.loading,
    isAdmin: false,
    isReviewer: false,
  }),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => options,
  Link: ({ to, children }: { to: string; children?: ReactNode }) => <a href={to}>{children}</a>,
}));

const { Index } = await import("@/routes/index");

describe("Homepage calls to action", () => {
  it("offers only Create an account while signed out", () => {
    auth.user = null;
    auth.loading = false;
    render(<Index />);

    expect(screen.getByRole("link", { name: "Create an account" })).toBeInTheDocument();
    expect(screen.queryByText("Open dashboard")).not.toBeInTheDocument();
  });

  it("offers Create New Case before Open dashboard once signed in", () => {
    auth.user = { email: "ed7nasi@gmail.com" };
    auth.loading = false;
    render(<Index />);

    const create = screen.getByRole("link", { name: "Create New Case" });
    const dashboard = screen.getByRole("link", { name: "Open dashboard" });
    expect(create).toHaveAttribute("href", "/portal");
    expect(dashboard).toHaveAttribute("href", "/dashboard");
    const links = screen.getAllByRole("link").map((a) => a.textContent);
    expect(links.indexOf("Create New Case")).toBeLessThan(links.indexOf("Open dashboard"));
    expect(screen.queryByText("Create an account")).not.toBeInTheDocument();
  });

  it("shows neither button while the session is still loading", () => {
    auth.user = null;
    auth.loading = true;
    render(<Index />);

    expect(screen.queryByText("Open dashboard")).not.toBeInTheDocument();
    expect(screen.queryByText("Create New Case")).not.toBeInTheDocument();
    expect(screen.queryByText("Create an account")).not.toBeInTheDocument();
  });
});
