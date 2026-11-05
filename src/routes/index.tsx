import { createFileRoute, Link } from "@tanstack/react-router";
import { Clock4, FileText, FileX, Gauge, GitCompare, HeartHandshake, Lightbulb, ListChecks, Quote, RefreshCw, SearchCheck, Stethoscope, TimerOff, Users, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Disclaimer } from "@/components/care/badges";
import hero from "@/assets/hero.jpg";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ClaimRight AI — Cashless pre-authorisation document prep" },
      { name: "description", content: "Get your insurance card, ID, pre-auth form, reports and cost estimate ready for cashless hospital admission." },
      { property: "og:title", content: "ClaimRight AI — Cashless pre-authorisation document prep" },
      { property: "og:description", content: "AI-assisted checklists that help patients prepare cashless pre-authorisation documents." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});


const problems = [
  { icon: FileX, title: "Missing Documentation", text: "Required papers never reach the desk." },
  { icon: Stethoscope, title: "Weak Medical Justification", text: "Clinical notes don't back the request." },
  { icon: GitCompare, title: "Inconsistent Information", text: "Same patient, different details." },
  { icon: RefreshCw, title: "Manual Review & Rework", text: "The same files checked again and again." },
  { icon: TimerOff, title: "Avoidable Delays", text: "Care waits on paperwork." },
];

const aiCapabilities = [
  { icon: ListChecks, title: "Document checklist validation", text: "Cross-checks your uploaded documents against your insurer's checklist." },
  { icon: SearchCheck, title: "Missing information detection", text: "Flags missing signatures, dates and other critical fields before you submit." },
  { icon: Gauge, title: "Readiness scoring", text: "Quantifies how ready your submission is before the hospital desk review." },
  { icon: FileText, title: "Format & content verification", text: "Ensures mandatory fields — patient details, doctor information, cost estimates, policy numbers — are present and correctly formatted." },
  { icon: Lightbulb, title: "Explanation of issues", text: "Explains every problem in simple language, with actionable suggestions to fix it." },
  { icon: RefreshCw, title: "Continuous learning & improvement", text: "Refines its rules using hospital, insurer and TPA feedback." },
];

const keyBenefits = [
  { icon: Clock4, stat: "1st", title: "Fewer avoidable delays", text: "Submissions reach the insurer desk complete on the first attempt." },
  { icon: Zap, stat: "Secs", title: "Faster initial review", text: "AI pre-screens records in seconds, highlighting what needs human eyes." },
  { icon: Users, stat: "Less", title: "Reduced manual effort", text: "Less back-and-forth between hospital desks, patients, and TPAs." },
  { icon: HeartHandshake, stat: "Calm", title: "Better consistency & patient experience", text: "Peace of mind and a smoother cashless admission, every time." },
];

export function Index() {
  const { user, loading } = useAuth();
  return (
    <main>
      <section className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-8 md:grid-cols-2 md:py-10">
        <div>
          <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-primary">Cashless pre-authorisation, prepared</p>
          <h1 className="text-4xl font-bold leading-tight md:text-5xl">Walk into admission with every document ready.</h1>
          <p className="mt-3 max-w-lg text-lg text-muted-foreground">
            ClaimRight AI checks your insurance card, ID, pre-auth form, prescriptions, reports and cost estimate against
            your insurer's checklist.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {loading ? (
              <div className="h-11 w-48 animate-pulse rounded-md bg-secondary" aria-hidden="true" />
            ) : user ? (
              <>
                <Button asChild size="lg"><Link to="/portal">Create New Case</Link></Button>
                <Button asChild size="lg" className="bg-primary-bright text-primary-foreground hover:bg-primary-bright/90"><Link to="/dashboard">Open dashboard</Link></Button>
              </>
            ) : (
              <Button asChild size="lg"><Link to="/auth">Create an account</Link></Button>
            )}
          </div>
          <Disclaimer className="mt-6 max-w-lg" />
        </div>
        <img src={hero} alt="Patient at a hospital insurance desk with documents" className="aspect-[4/3] w-full rounded-2xl object-cover shadow-card" />
      </section>
      <section className="border-t">
        <div className="mx-auto max-w-7xl px-4 py-10">
          <h2 className="text-center text-2xl font-bold tracking-tight md:text-3xl">The Problem: Documentation Gaps in Prior Authorisation</h2>
          <p className="mx-auto mt-2 max-w-2xl text-center text-muted-foreground">
            Where cashless requests stall before the insurer ever sees them.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {problems.map((p) => (
              <div key={p.title} className="rounded-xl border bg-card p-4 shadow-card">
                <p.icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <h3 className="mt-2 text-sm font-semibold leading-snug">{p.title}</h3>
                <p className="mt-1 text-xs text-muted-foreground">{p.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="border-t">
        <div className="mx-auto max-w-7xl px-4 py-10">
          <h2 className="text-center text-2xl font-bold tracking-tight md:text-3xl">What the AI does</h2>
          <p className="mx-auto mt-2 max-w-2xl text-center text-muted-foreground">
            Six ways ClaimRight AI prepares your documents before the insurance desk ever sees them.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {aiCapabilities.map((c) => (
              <div key={c.title} className="rounded-xl border bg-card p-5 shadow-card">
                <c.icon className="h-6 w-6 text-primary" aria-hidden="true" />
                <h3 className="mt-2.5 font-semibold">{c.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{c.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="border-t">
        <div className="mx-auto max-w-7xl px-4 py-10">
          <h2 className="text-center text-2xl font-bold tracking-tight md:text-3xl">Key benefits</h2>
          <p className="mx-auto mt-2 max-w-2xl text-center text-muted-foreground">
            What hospitals, reviewers and patients gain before admission day.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {keyBenefits.map((b) => (
              <div key={b.title} className="rounded-xl border bg-card p-5 text-center shadow-card">
                <b.icon className="mx-auto h-6 w-6 text-primary" aria-hidden="true" />
                <p className="mt-2 font-display text-3xl font-bold tracking-tight text-primary">{b.stat}</p>
                <h3 className="mt-1 font-semibold">{b.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{b.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="border-t bg-card">
        <div className="mx-auto max-w-4xl px-4 py-10 text-center">
          <Quote className="mx-auto h-7 w-7 text-primary" aria-hidden="true" />
          <blockquote className="mt-3 text-xl font-semibold leading-snug tracking-tight md:text-2xl">
            “Empower insurance policyholders & healthcare teams with AI so every patient receives the care they need, without unnecessary
            documentation delays.”
          </blockquote>
          <p className="mt-3 text-sm font-medium text-muted-foreground">Care Catalysts</p>
        </div>
      </section>
    </main>
  );
}
