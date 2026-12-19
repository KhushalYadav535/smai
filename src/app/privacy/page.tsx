import Link from "next/link";
import { ShieldCheck, ArrowLeft, Lock, Database, Trash2, Globe2 } from "lucide-react";

export const metadata = {
  title: "Privacy Policy — SM Management",
  description:
    "How SM Management collects, encrypts, processes, and protects workspace, Brand Brain, and connected social platform data.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/login" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:text-indigo-700">
            <ArrowLeft className="h-4 w-4" />
            Back to SM Management
          </Link>
          <div className="flex items-center gap-4 text-xs font-medium text-slate-500">
            <Link href="/terms" className="hover:text-slate-800">
              Terms of Service
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-8 space-y-8">
          <div className="space-y-2 border-b border-slate-200 pb-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold">
              <ShieldCheck className="h-3.5 w-3.5" />
              Public Legal Documentation
            </div>
            <h1 className="text-3xl font-bold text-slate-900">Privacy Policy</h1>
            <p className="text-sm text-slate-500">Effective date: December 19, 2026 &middot; SM Management AI Marketing Agency Platform</p>
          </div>

          <section className="space-y-3 text-sm leading-relaxed text-slate-700">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Database className="h-4 w-4 text-indigo-600" />
              1. Information We Collect &amp; Process
            </h2>
            <p>
              SM Management processes only the data authorized by your organization to operate your isolated AI marketing agency workspace:
            </p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>
                <strong>Account &amp; Workspace Data:</strong> Organization name, user names, email addresses, hashed passwords, and role assignments
                (<code className="text-xs bg-slate-100 px-1 py-0.5 rounded">OWNER</code>, <code className="text-xs bg-slate-100 px-1 py-0.5 rounded">ADMIN</code>,{" "}
                <code className="text-xs bg-slate-100 px-1 py-0.5 rounded">OPERATOR</code>, <code className="text-xs bg-slate-100 px-1 py-0.5 rounded">APPROVER</code>,{" "}
                <code className="text-xs bg-slate-100 px-1 py-0.5 rounded">VIEWER</code>).
              </li>
              <li>
                <strong>Business &amp; Brand Brain Knowledge:</strong> Brand facts, uploaded briefs (PDF/TXT/MD/CSV/JSON), reference URLs, creative assets,
                strategies, campaigns, content drafts, and performance metrics you supply or import.
              </li>
              <li>
                <strong>Connected Social Platform Data (OAuth 2.0):</strong> When you explicitly connect a Meta (Facebook Page / Instagram Business) or
                LinkedIn account, we receive and store scoped access tokens, refresh tokens (when issued), account IDs/handles, granted scopes, and expiry
                timestamps strictly to publish approved content, read post-level Insights metrics, and process comments/messages you authorize.
              </li>
            </ul>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-slate-700">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Lock className="h-4 w-4 text-indigo-600" />
              2. Security, Encryption &amp; Tenant Isolation
            </h2>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>
                <strong>AES-256-GCM Token Vault:</strong> All third-party OAuth access and refresh tokens are encrypted at rest with AES-256-GCM using a
                dedicated server-side key. Raw tokens are never written to logs, URLs, or browser client payloads.
              </li>
              <li>
                <strong>Strict Multi-Tenant &amp; Brand Isolation:</strong> Every database query and asset link is scoped by tenant and brand. Brand A facts,
                assets, tokens, and publishing queues never bleed into Brand B or other customer workspaces.
              </li>
              <li>
                <strong>Signed Media Access:</strong> Private uploaded files and generated creatives are served only via expiring HMAC-signed URLs or your
                configured media CDN path when publishing to social APIs.
              </li>
              <li>
                <strong>Webhook Integrity:</strong> Incoming Meta webhooks are verified using HMAC-SHA256 (<code className="text-xs bg-slate-100 px-1 py-0.5 rounded">X-Hub-Signature-256</code>)
                before processing.
              </li>
            </ul>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-slate-700">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Globe2 className="h-4 w-4 text-indigo-600" />
              3. Third-Party Platform &amp; AI Processing
            </h2>
            <p>
              We do <strong>not</strong> sell or rent customer or social platform data to third parties or advertisers. Data is transmitted solely to services
              explicitly configured for your workspace:
            </p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li><strong>Meta Platforms (Graph API):</strong> For Page posting, Instagram media publishing, comment/message webhooks, and Insights sync when authorized.</li>
              <li><strong>LinkedIn (OAuth / Posts API):</strong> For member or organization posts and authorized profile metadata.</li>
              <li><strong>Configured AI Model Gateway:</strong> Only bounded, brand-scoped context is sent for drafting, quality verification, and analysis.</li>
            </ul>
          </section>

          <section className="space-y-3 text-sm leading-relaxed text-slate-700">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Trash2 className="h-4 w-4 text-indigo-600" />
              4. Retention, Revocation &amp; Data Deletion Requests
            </h2>
            <p>
              Workspace administrators control retention policy directly inside SM Management (default: <strong>365 days</strong>). You may disconnect any
              social account at any time in <strong>Business &amp; Brands</strong> (removing stored encrypted tokens immediately), or permanently erase all
              brand data via the typed-confirmation hard-erase control.
            </p>
            <p>
              For Meta or LinkedIn platform data deletion inquiries, contact your workspace administrator or email{" "}
              <a href="mailto:privacy@smmanagement.app" className="font-semibold text-indigo-600 hover:underline">
                privacy@smmanagement.app
              </a>{" "}
              with your workspace name and connected account handle. Requests are fulfilled within 7 business days.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
