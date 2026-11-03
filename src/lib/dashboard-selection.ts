/** Selection applies only to visible cases; an empty visible selection shows all visible cases. */
export function dashboardSelection<T>(rows: T[], selected: ReadonlySet<string>, getId: (row: T) => string) {
  const selectedRows = rows.filter(row => selected.has(getId(row)));
  return { selectedRows, scope: selectedRows.length ? selectedRows : rows };
}

/** Inspecting cases never grants permission to delete them. */
export function canDeleteDashboardCase(c: { is_demo: boolean; patient_user_id: string | null }, userId: string | undefined, isAdmin: boolean) {
  return !c.is_demo && (isAdmin || (!!userId && c.patient_user_id === userId));
}