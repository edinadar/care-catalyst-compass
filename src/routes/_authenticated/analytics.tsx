import { createFileRoute, redirect } from "@tanstack/react-router";

// The Analytics page was removed. Old links and bookmarks land on the Dashboard,
// which now carries the case and readiness charts.
export const Route = createFileRoute("/_authenticated/analytics")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard", replace: true });
  },
});
