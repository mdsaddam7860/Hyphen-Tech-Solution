> Superseded in part on 28 December 2026: see checkpoint-3-report.md.

# Implementation progress (Checkpoint 3)

| Batch | Scope | State |
|---|---|---|
| 1 | Foundation, design system, header, footer | Done |
| 2 | Homepage | Done |
| 3 | Services and platforms | Done |
| 4 | Integrations and industries | Done (industry detail pages held as drafts) |
| 5 | Regional, About, Contact, legal | Done (/india held; legal text not written) |
| 6 | Blog and case study templates | Done (no real content; visible in review mode only) |
| 7 | SEO, responsive refinements, QA | Done for local testing |

Batches 1-6 were written together rather than checked one at a time. Typecheck, lint, build and browser tests were run on the whole site in batch 7.

## Fixed during QA

| Problem | Fix |
|---|---|
| Contact form did not appear with JavaScript off (route loading file streamed the page) | Removed `contact/loading.tsx`; the send button keeps its own sending state |
| Privacy link in the consent line was marked by colour only | Underlined |
| Four homepage cards left one alone on a row | Four cards now sit 2×2 or 4 across |
| Review-mode banner was outside a page landmark | Made it a labelled aside |
| One lint warning in the contact action | Removed |

Next: Checkpoint 4 (backend and tracking), only after approval.
