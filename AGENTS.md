<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## ClaimRight AI architecture
- Database-assigned case_code uses a non-cycling sequence; UUIDs stay internal. Why: unique IDs and intact links.
- Table sorting and Dashboard selection use tested pure helpers; selection scopes charts, totals and details to visible cases, independently of deletion rights. Why: consistent ordering and safe inspection.
- Generated action items have document provenance and are replaced atomically through replace_document_actions; replacement clears them and deletion cascades. The shared case query shows only latest outstanding, deduplicated actions for current non-present documents. Why: repeated checks must not accumulate obsolete tasks or discard another document's needed actions.
- All uploaded documents use the same AI readiness checks; sample metadata never overrides status or confidence, and results record AI provenance. Why: sample labels must not bypass document checks; readiness is not authenticity verification.
- Access control lives in database RLS (can_view_case/can_edit_case, roles in user_roles + has_role); UI queries never filter by role. Why: backend must enforce permissions.
- Demo rows use is_demo=true: readable by every signed-in user, editable only by admins. Why: shared fictional sample case.
- A guard_case_update trigger stops non-admins from changing ownership or reviewer assignment, and stops non-assigned users from setting review statuses.
- Readiness rules are pure functions in src/lib/readiness.ts with tests beside them. AI document analysis runs in a server function (src/lib/analyze.functions.ts) that acts as the signed-in user.
- Uploaded files go in the private case-documents bucket at path <case_id>/<file>; storage policies reuse the case access functions.
- Upload deletion uses case edit RLS, removes files and linked validation results before document records, and excludes no-file demo rows; selection resets on case changes. Why: no stale readiness results or carried-over selection.
- The activity log has its own authenticated page linked from the Dashboard; its query relies on existing RLS. Why: keep Dashboard compact without exposing private activity.
- There is no standalone Analytics page; /analytics redirects to the Dashboard, where the charts live. Why: one place for trends.
- Coverage uses read-only source-linked tables, shared CoverageFields and pure rules preserving insurer qualifiers. A trigger validates inserts, selection changes and escalation, including admins/demos; unlisted legacy rows allow non-escalating updates. Why: enforce source-listed requests without rewriting history.
- CoverageFields displays stored selections explicitly without adding unlisted options and ignores empty dropdown events. Why: dependent option remounts must not erase saved case details; historical unsupported values stay visible for correction.
- Case deletion: owners delete their own cases and admins any case; the demo case is never deletable. The Dashboard removes storage files before deleting the case row, which cascades to child tables. Why: shared demo data must survive, and orphaned bucket files must not pile up.
- Case notes live in reviewer_notes: reviewers/admins via the existing policy, case owners via "owners write notes" (own non-demo cases only). The Readiness page has the editor; the Dashboard shows the latest note per case. Why: one notes stream shared by patients and reviewers, enforced by RLS.
- Accepted photo IDs are the APPROVED_ID_TYPES list in src/lib/readiness.ts, shown on Upload and Readiness and passed to the AI check for id_proof documents. Why: one approved list, matched tolerantly, so unlisted IDs are flagged instead of silently accepted.
- Readiness checklists come only from insurer checklists (scope_type insurer, matched to the case insurer); the admin page creates insurer checklists only. Why: user wants validation against insurer requirements alone.
- Uploading happens only in a dialog on the Readiness page using the shared CaseUploads component; /upload redirects to /readiness. Why: user wants no separate upload page; row buttons open the dialog with that document type preselected.
- Upload limits use document-upload-limit.ts and a database trigger serializing slots per case. Re-upload uses document-replacement.ts to replace in place, clear checks, remove the old file and reanalyze; failed updates discard the new file. Why: enforce limits across clients without adding replacement slots or losing originals.
- Document check messages use the tested toResultPoints splitter and shared ResultPoints component in Readiness, saved uploads and reviewer findings. Why: consistent readable bullets everywhere.
- The ClaimRight Assistant chat widget (src/components/care/AssistantChat.tsx) floats bottom-right on every page; it streams through src/routes/api/chat.ts → src/lib/chat.server.ts (openai/gpt-6-astra, Responses). One conversation, no persistence, by user choice. Why: app help assistant; keep its system prompt in sync with app rules (optional docs, approved IDs, 5-file limit).
- Photo ID and Insurance card are cross-checked for a matching date of birth: analyze.functions.ts attaches the latest counterpart file to the AI check, and both checklist guidance lines require the DOB match. Why: one insurer-mandated consistency rule enforced everywhere.
