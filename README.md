# Care Catalyst Compass

Build Care Catalyst, a responsive AI-assisted app that helps patients prepare documents for health insurance cashless pre-authorisation.

1. Pages: Patient Dashboard, Create Case, Document Upload, Readiness Checker, Claims Reviewer Dashboard, and Analytics.

2. Backend: Use Lovable Cloud for authentication, database, and backend. Create tables for users, roles, cases, documents, checklists, validation results, action items, and reviewer notes.

3. User Roles:

Patient: Manage and view only their own cases.

Reviewer: Review assigned cases and update review status.

Admin: Manage users, roles, checklists, and all cases.

4. Sample Case: Create a fictional patient, Rahul Sharma, at Max Healthcare with ICICI Lombard insurance.

5. Validation: Provide configurable hospital/insurer/TPA checklists. Check insurance cards, ID, pre-authorisation forms, prescriptions, reports, and cost estimates. Flag documents as Present, Missing, Needs Attention, or Unclear.

6. AI Features: Analyse supported PDF/JPG/PNG files, identify missing or inconsistent information, explain issues simply, and generate an action checklist. Route unclear cases for human review.

7. Security and Testing: Keep documents private, enforce backend permissions, and test authentication, database operations, and role access.

Use fictional data, label demo results clearly, and record checklist sources and dates. Never guarantee claim approval or payment. Do not show live insurer status without an actual integration.

Follow my attached PRD, reuse existing components, and report any setup or testing steps requiring my action.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://care-catalyst-compass.lovable.app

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
