import { createFileRoute, redirect } from "@tanstack/react-router";

// Uploading now happens in a dialog on the Readiness page; old links land there.
export const Route = createFileRoute("/_authenticated/upload")({
  validateSearch: (s: Record<string, unknown>): { caseId?: string | undefined; docType?: string | undefined } => ({
    caseId: typeof s["caseId"] === "string" ? s["caseId"] : undefined,
    docType: typeof s["docType"] === "string" ? s["docType"] : undefined,
  }),
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/readiness", search: { caseId: search.caseId } });
  },
});
