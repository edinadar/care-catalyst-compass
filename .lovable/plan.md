# Show upload time on saved documents

In the Upload documents pop-up, under each saved document's file name, add a small line such as "Uploaded 3 Nov 2026, 4:52 pm" in the viewer's local time.

- Re-uploaded documents show the time of the latest re-upload (already recorded when replacing).
- Display only; no data changes.

## Technical
- `src/components/care/CaseUploads.tsx`: next to the file-name line (~line 234), render `new Date(d.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })` in a muted `text-[11px]` line.
