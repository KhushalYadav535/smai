import Link from "next/link";
import { FileText, ArrowLeft, ShieldAlert, Scale, CheckCircle2 } from "lucide-react";

export const metadata = {
  title: "Terms of Service — SM Management",
  description:
    "Terms governing workspace usage, human-in-the-loop governance, autonomy levels, social platform compliance, and acceptable use.",
};

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/login" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-700">
            <ArrowLeft className="h-4 w-4" />
            Back to SM Management
          </Link>
          <div className="flex items-center gap-4 text-xs font-medium text-slate-500">
            <Link href="/privacy" className="hover:text-slate-800">
              Privacy Policy
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-8 space-y-8">
          <div className="space-y-2 border-b border-slate-200 pb-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold">
              <FileText className="h-3.5 w-3.5" />
              Public Legal Documentation
            </div>
            <h1 className="text-3xl font-bold text-slate-900">Terms of Service</h1>
            <p className="text-sm text-slate-500">Effective date: December 19, 2026 &middot; SM Management AI Marketing Agency Platform</p>
          </div>

          <section className="space-y-3 text-sm leading-relaxed text-slate-700">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-indigo-600" />
              1. Service Scope &amp; Autonomy Governance
            </h2>
            <p>
              SM Management provides AI-assisted marketing planning, content generation, quality verification, engagement triage, analytics, and
              platform-authorized publishing workflows. Every new brand starts in <strong>L1 Assist Mode</strong>, requiring human approval before external
              actions.
            </p>
            <p>
              Administrators may explicitly configure higher brand autonomy levels (<strong>L2 Auto-Approve</strong>, <strong>L3 Auto-Publish</strong>,
              or <strong>L4 Full Loop</strong>). Raising autonomy authorizes the platform to execute only actions that pass automated QA gates, claim
              verification against confirmed Brand Brain facts, daily frequency caps, prohibited-claims checks, and quiet-hours policies. Paid ad spend
              always remains subject to explicit human approval.
            </p>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-slate-700">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-indigo-600" />
              2. Connected Platform Compliance &amp; Acceptable Use
            </h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>You confirm you hold lawful authority to connect and manage every Facebook Page, Instagram Business account, or LinkedIn profile added to your workspace.</li>
              <li>You agree to comply with Meta Platform Terms, Instagram Community Guidelines, LinkedIn API Terms of Use, and applicable advertising/truth-in-marketing laws.</li>
              <li>You will not use SM Management to generate deceptive medical, financial, legal, spam, or fabricated endorsement claims.</li>
              <li>Emergency brand-level and tenant-wide kill switches are available at all times in <strong>Automation &amp; Queue</strong> to halt publishing and auto-replies immediately.</li>
            </ul>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-slate-700">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Scale className="h-4 w-4 text-indigo-600" />
              3. Content Responsibility, Availability &amp; Liability
            </h2>
            <p>
              While SM Management applies automated quality gates, claim verification, audit logging, and honest degraded-state warnings when external
              platform APIs or AI services are unavailable, your organization remains responsible for final published claims, brand rights, and uploaded
              creative licenses.
            </p>
            <p>
              External API publishing, Insights syncing, and webhook intake depend on active third-party platform permissions and approvals (such as Meta
              App Review and LinkedIn Marketing Developer Platform access). Where permissions are pending or revoked, SM Management surfaces explicit
              degraded/reconnect notices rather than silently fabricating delivery.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-700 border-t border-slate-200 pt-6">
            <p>
              Questions regarding these terms or enterprise governance? Contact{" "}
              <a href="mailto:legal@smmanagement.app" className="font-semibold text-indigo-600 hover:underline">
                legal@smmanagement.app
              </a>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
