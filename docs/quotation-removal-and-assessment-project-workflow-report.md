# Quotation Removal & Technical Assessment → Project Workflow — Implementation Report

Date: 2026-12-09
Scope: Customer Sales / Enquiry & Request Management (Module 01).

## 1. Architecture found

This project is a frontend-only React 19 + Vite application. It has no backend,
no server API, no controllers/services/repositories and no database. Records are
held in React contexts and persisted to browser `localStorage`.

Storage keys involved:

| Key | Owner | Content |
| --- | --- | --- |
| `md-enquiry-request-state-v1` | `EnquiryRequestContext` | Requests, technical assessments, commercial blocks |
| `md-customer-enquiry-state-v1` | legacy customer enquiry store | Migrated into requests on first load (read-only) |
| `md-quotation-review-state-v1` | removed `QuotationReviewContext` | Quotation records |
| `md-workflow-conversions-v1` | `WorkflowConversionContext` | Cross-module conversion links |
| `md-project-state-v1` (Projects context key) | `ProjectsContext` | Projects |

Request → Technical Assessment flow before the change:

- `RequestRegisterTab` listed requests and offered View / Edit / Technical
  assessment / Quotation & commercial review / Convert to project actions.
- `TechnicalAssessmentTab` ran initial review, clarification, feasibility and
  the technical decision, then offered `Convert to Project` and a
  `Quotation & Commercial` shortcut.
- `EnquiryRequestContext.recordDecision` wrote the assessment decision and set
  the request status to Accepted / Rejected / Returned for Clarification.
- `useRequestConversion` (in `enquiryRequestUi.jsx`) created one project draft
  per request with `projectDraftFromRequest`, then opened `NewProjectForm`.
  `markConverted` set `linkedProjectId` and status `Converted to Project`.

Quotation workflow before the change:

- `QuotationCommercialTab` (tab at `/customer-sales/commercial`), backed by
  `saveCommercial` / `moveQuotationStage` in `EnquiryRequestContext` and the
  quotation helpers in `enquiryRequestData.js` (`emptyCommercial`,
  `hydrateCommercial`, `mergeCommercial`, `quotationEligibility`,
  `nextQuotationNumber`, `quotationStageError`).
- A separate quotation register at `/quotation-review` with
  `QuotationFormPage`, `QuotationDetailPage`, `quotationReviewUi`,
  `QuotationReviewContext`, `quotationReviewData` and
  `styles/quotation-review.css`.
- `WorkflowConversionContext` created quotations from customer enquiries and
  converted accepted quotations into projects.
- Project records held `sourceQuotationId` / `sourceQuotationRevision` /
  `sourceQuotationInternalId`, shown and edited in Project Management.

## 2. Files removed

- `src/pages/quotation-review/QuotationFormPage.jsx`
- `src/pages/quotation-review/QuotationDetailPage.jsx`
- `src/pages/quotation-review/quotationReviewUi.jsx`
- `src/pages/enquiry-requests/QuotationCommercialTab.jsx`
- `src/context/QuotationReviewContext.jsx`
- `src/data/quotationReviewData.js`
- `src/styles/quotation-review.css`
- `src/context/CustomerEnquiryContext.jsx` (unused legacy enquiry workflow)
- `src/pages/customer-enquiries/` (unused legacy enquiry pages, including the
  `QuotationReadinessPanel` and quotation status dialog)

`src/data/customerEnquiryData.js` is kept: it holds the historical enquiry
seed records (needed to migrate old records into the register) and the shared
`formatDate` / `formatBytes` helpers used by other modules.

## 3. Files modified

- `src/App.jsx` — removed the quotation provider, quotation page imports, all
  `/quotation-review/*` routes, the `/customer-sales/commercial` routes and the
  `/customer-sales/quotations` redirect.
- `src/config/navigation.js` — removed the Quotation & Commercial Review tab,
  the `quotation-review` module, and quotation match/search entries.
- `src/main.jsx` — removed `styles/quotation-review.css` import.
- `src/pages/enquiry-requests/EnquiryRequestModulePage.jsx` — two tabs now.
- `src/pages/enquiry-requests/RequestRegisterTab.jsx` — removed the quotation
  row action; KPI now "Accepted / Converted".
- `src/pages/enquiry-requests/TechnicalAssessmentTab.jsx` — removed the
  Quotation & Commercial button and quotation statuses.
- `src/pages/enquiry-requests/RequestDetailPage.jsx` — removed quotation
  actions, quotation documents, commercial activity entries and the quotation
  review card.
- `src/pages/enquiry-requests/enquiryRequestUi.jsx` — removed the quotation
  attachment category and wording.
- `src/data/enquiryRequestData.js` — removed quotation statuses, tones, stage
  definitions, commercial helpers, numbering and stage validation. Conversion
  eligibility now requires an Accepted request with an Accepted assessment.
  Legacy `Ready for Quotation` / `Quotation Prepared` records migrate as
  `Accepted`.
- `src/context/EnquiryRequestContext.jsx` — removed `saveCommercial`,
  `moveQuotationStage` and commercial hydration/merging.
- `src/context/WorkflowConversionContext.jsx` — removed the enquiry → quotation
  and quotation → project conversions and the quotation label/path.
- `src/data/projectConversion.js` — removed `sourceQuotation*` fields; added
  assessment traceability fields.
- `src/pages/projects/ProjectDetailPage.jsx` — removed the Quotation ID row;
  Source Request ID now links to the request; added Technical Assessment and
  Assessment Decision rows.
- `src/pages/projects/NewProjectForm.jsx` — removed the Source Quotation fields
  and input; updated the note text.
- `src/pages/projects/AllProjectsTab.jsx` — removed quotation fields from
  search, the edit draft and the edit form.
- `src/components/common/RecordPreview.jsx` — removed the quotation label.
- `src/styles/enquiry-request.css` — removed quotation-only selectors and
  sections.
- `src/styles/design-system.css` — added the shared `.qr-inline-link` rule that
  previously lived in the deleted quotation stylesheet.

## 4. New workflow

1. Request Register (`/customer-sales`) registers requests with a unique
   `REQ-2026-NNN` reference. Each row offers View, Edit, Technical assessment
   and Convert to project.
2. Technical Assessment (`/customer-sales/assessment/:requestId`) shows the
   request, customer information, source-specific technical fields and
   attachments, and runs initial review, clarification, feasibility and the
   technical decision.
3. `Convert to Project` is enabled only when the request is `Accepted` and the
   assessment decision is `Accepted`. It creates a project draft, copies the
   request data, attachments and assessment documents, and opens
   `NewProjectForm`.
4. Confirming the form saves the project, links it to the request and marks the
   request `Converted to Project`.

Traceability written on the project:

- `sourceRequestId`, `sourceRequestSource`, `sourceRequestCategory`,
  `sourceRequestReference`, requester contact fields, status and remarks
- `sourceAssessmentId` (`<requestId>-TA`), `sourceAssessmentReviewer`,
  `sourceAssessmentDate`, `sourceAssessmentDecision`,
  `sourceAssessmentComments`, `sourceAssessmentDocuments`
- `sourceRequestAttachments` and `attachmentFiles`
- project history entry naming the request and assessment references

Duplicate prevention: `projectForRequest` finds an existing project by
`sourceRequestId`, so a second conversion continues the existing draft or opens
the existing project. `markConverted` also rejects a request that already has a
`linkedProjectId`.

## 5. Database impact

No database exists. No records were deleted. Historical quotation records in
`md-quotation-review-state-v1` remain in browser storage but are no longer read
by the application. Existing request, assessment and project records are
untouched; no migration or destructive operation was run.

## 6. Verification performed

- `npm run build` — passed (twice, before and after final cleanup).
- Dev server on `http://127.0.0.1:5173` — running; pages rendered.
- `/customer-sales` — only two tabs render (Request Register, Technical
  Assessment). No quotation navigation. Register shows 10 requests with unique
  IDs.
- `/customer-sales/assessment/REQ-2026-001` — accepted request; `Convert to
  Project` present and enabled; page text contains no "quotation" or
  "commercial review".
- Conversion logic (run against the real modules in the running app):
  accepted request → eligible; request under feasibility → not eligible with a
  clear reason; project draft has `sourceRequestId=REQ-2026-001`,
  `sourceAssessmentId=REQ-2026-001-TA`, decision `Accepted`, no quotation keys;
  attachments and assessment documents map to project attachment groups;
  `projectForRequest` returns the existing project; a converted request is
  blocked as "Already converted".
- `/projects` — Project Management renders with its records and no quotation
  text.
- `/customer-sales/commercial` — route is gone and redirects to the dashboard.
- Browser console showed no errors.

## 7. Not verified

- No project was created through the UI during verification, because that
  writes to the user's saved project data. Project creation, duplicate
  handling and the project form save path were checked at the data level only.
- No automated test suite exists in the project, so no tests were run.
- Saved quotation records in browser storage were left in place on purpose and
  were not opened or migrated.

## 8. Remaining notes

- `customerEnquiryData.js` still contains legacy enquiry status values
  (`Ready for Quotation`, `Quotation Prepared`) as historical seed data. They
  are only used to migrate old records into `Accepted` requests.
- A few comments in `navigation.js` and `ModuleTabs.jsx` mention the reference
  ERP's "RFQ & Quotations" styling; they are comments only.
- The class name `.qr-inline-link` is still used for inline record links across
  modules. The name is historical; the styling is now in `design-system.css`.
