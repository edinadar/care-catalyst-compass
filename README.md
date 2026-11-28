# Care Catalyst Compass (ClaimRight AI by CareCatalysts) 

**AI-powered claims pre-authorization readiness for health insurance patients**

ClaimRight AI helps health insurance policyholders and caregivers prepare cashless pre-authorization submissions for planned hospital procedures. It checks documents for readiness, explains what needs attention, and organizes next steps in a case dashboard.

> Built by **The CareCatalysts** for **GenAI Hackathon · Theme: Healthcare**. This project is a readiness-support prototype; it does not approve claims or replace an insurer, TPA, clinician, or human reviewer.

**Live App:** [care-catalyst-compass.lovable.app](https://care-catalyst-compass.lovable.app/)

## The Problem

Before a planned procedure, a patient generally needs insurer approval for a cashless claim. Patients may not know which documents are required, worry about rejection, and face repeated follow-ups while preparing for hospitalization. Missing, unclear, or inconsistent information can make that process harder to navigate.

## The Solution

ClaimRight AI provides one patient-facing experience with:

- AI-assisted document readiness checks
- Plain-language explanations of findings
- Actionable guidance for missing or unclear documents
- Personalized next steps and reviewer notes
- A dashboard for case status and readiness
- **ClaimRight Assistant**, an AI chatbot available throughout the app to answer questions about document rules, limits, and workflows

The intended value is more clarity for patients and caregivers and more complete submissions for TPAs and claims teams.

## How it works

1. **Create a case.** The patient or caregiver enters patient, hospital, procedure, and insurer/TPA details. The app creates a Case ID and generates an insurer-specific checklist.
2. **Upload documents.** Required items include Photo ID, Insurance Card, Prescription, Admission Advice, and Lab Reports. Pre-auth Form and Cost Estimate are optional. Up to five files can be added per category; a re-upload replaces the prior file in that category.
3. **Run AI analysis.** Server-side checks look at legibility, mandatory fields, and completeness. Photo ID and Insurance Card dates of birth are cross-checked. Findings are labeled **Present**, **Needs Attention**, or **Unclear**.
4. **Review readiness and actions.** A readiness percentage reflects required documents. A deduplicated action checklist shows the latest outstanding tasks, and reviewer notes support coordination.
5. **Track cases.** A dashboard provides sortable case information, live charts, and multi-case drill-down.

## Architecture and technology

The app is built end to end on **Lovable** with its default **Supabase** backend.

| Layer | Technology / role |
| --- | --- |
| User interface | Lovable UI |
| Data and retrieval | Supabase |
| AI analysis | Lovable AI (GPT Astra), for verification and validation intelligence |
| Hosting | Lovable native hosting |

The deck does not specify framework versions, deployment configuration, or a public source-code repository.

## Privacy and security

The project describes multiple safeguards across database access, document storage, AI processing, and session management:

- Database row-level security (RLS) and tenant isolation
- Private document storage
- Server-side AI document processing
- Assistant chat privacy controls
- Audit logging

Synthetic data used for demonstrations and testing; do not upload real patient information to a prototype without appropriate review and authorization.

## Testing and current evidence

The team tested **seven synthetic claim scenarios** covering name mismatches, missing documents, missing admission dates and sign-offs, date-of-birth mismatches, blurred or obscured identity/policy details, unsupported procedures, and insurer or hospital mismatches. The AI flagged the described issues, with indicative readiness scores ranging from **25% to 83%**.

These are prototype test observations using synthetic patients and documents. 

## Impact
   For patients: less waiting, fewer rejections, clear next steps, and more time for health instead of paperwork.
   
   For TPAs and claims teams: complete submissions, fewer follow-ups, faster and more accurate approvals.

**Pilot targets (not yet measured):** 15–30% fewer document-related denials and 40–60% faster approval turnaround.

## Future scope

- Guidance tailored to condition, procedure, and plan type
- Multi-language support
- EHR/provider integration, with consent
- Real-time claim status, requirements, and next steps
- Appeals and post-authorization use cases
- Broader support for patients, payers, and providers

## Team and contributions

**The CareCatalysts** — healthcare hackathon project

- **Edina Nadar (Team Lead):** Coordinated research, PRD, application build, meetings, testing, demo, review, and AI-credit optimization; set up backend tables, mappings, and checklists; refined the frontend and workflow; enhanced dashboard visuals; coached the team; maintained the project knowledge repository.
- **Bijal Desai:** Helped define the project idea and requirements; researched the cashless pre-auth process and patient pain points; contributed to the PRD, features, app development, data-protection exploration, dashboard, and readiness journey.
- **Ssukanyya Malhotra:** Created test cases and edge-case documentation; prepared mock claim documents; validated AI test results and gave feedback for fixes; coached application testing.
- **Sona Naseem:** Created synthetic test data; tested the app on three claims; helped troubleshoot and brainstorm usability features; managed project files and test data.

## Documentation
https://drive.google.com/drive/folders/14G0ikcl9oa1basIqYuv3tr_tx8i7-n_8   (access restricted)

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/063578b8-53b0-4d47-b72b-f3d5fec0513e).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
