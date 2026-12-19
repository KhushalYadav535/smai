"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles, ArrowRight, ShieldCheck } from "lucide-react";
import { apiRequest, BACKEND_ORIGIN, setStoredToken } from "@/lib/api";
import { BusinessSummary, TenantInfo, useWorkspace, WorkspaceUser } from "@/lib/workspaceContext";

export default function LoginPage() {
  const router = useRouter();
  const { refreshWorkspace, applyWorkspacePayload } = useWorkspace();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  // Pre-warm backend server when visiting /login so Demo Workspace sign-in responds without cold-start stalls
  useEffect(() => {
    fetch(`${BACKEND_ORIGIN}/health`, { method: "GET", cache: "no-store" }).catch(() => {});
  }, []);

  async function signInWithCredentials(loginEmail: string, loginPassword: string) {
    setError("");
    const performLogin = () =>
      apiRequest<{
        token: string;
        user?: WorkspaceUser;
        tenant?: TenantInfo;
        businesses?: BusinessSummary[];
        counts?: {
          unreadNotifications: number;
          pendingApprovals: number;
          pendingApprovalsByBrand?: Record<string, number>;
        };
      }>("/auth/login", {
        method: "POST",
        body: { email: loginEmail, password: loginPassword },
        timeoutMs: 30000,
      });
    try {
      let res;
      try {
        res = await performLogin();
      } catch (firstErr: any) {
        const transient =
          firstErr?.status === 408 ||
          firstErr?.status === 502 ||
          firstErr?.status === 503 ||
          !firstErr?.status;
        if (!transient) throw firstErr;
        res = await performLogin();
      }
      setStoredToken(res.token);
      if (res.user && res.tenant && Array.isArray(res.businesses)) {
        applyWorkspacePayload({
          user: res.user,
          tenant: res.tenant,
          businesses: res.businesses,
          counts: res.counts,
        });
      } else {
        await refreshWorkspace();
      }
      router.replace("/conversation");
    } catch (err: any) {
      setError(err?.message || "Failed to sign in.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || demoLoading) return;
    setSubmitting(true);
    try {
      await signInWithCredentials(email, password);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoSignIn() {
    if (demoLoading || submitting) return;
    setEmail("owner@acmeagency.demo");
    setPassword("DemoPass123!");
    setDemoLoading(true);
    try {
      await signInWithCredentials("owner@acmeagency.demo", "DemoPass123!");
    } finally {
      setDemoLoading(false);
    }
  }

  const busy = submitting || demoLoading;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">SM Management</h1>
            <p className="text-xs text-slate-500">AI-Powered Digital Marketing Agency</p>
          </div>
        </div>

        <h2 className="text-lg font-semibold text-slate-900">Sign in to your agency workspace</h2>
        <p className="text-sm text-slate-500 mt-1 mb-6">
          Collaborate with your Agency Manager across multiple businesses and brands.
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {submitting ? "Signing in..." : "Sign In"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-5 pt-5 border-t border-slate-200 space-y-3">
          <button
            type="button"
            onClick={handleDemoSignIn}
            disabled={busy}
            className="w-full py-2 px-3 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 disabled:opacity-60 text-indigo-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            {demoLoading ? "Signing in to Demo Workspace..." : "Use Demo Workspace (Acme Growth Group)"}
          </button>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>New organization?</span>
            <Link href="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
              Create Workspace
            </Link>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-2 text-[11px] text-slate-500 bg-slate-50 p-3 rounded-lg border border-slate-200">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>Multi-tenant isolation, brand separation, and Assist Mode approvals enabled.</span>
        </div>

        <div className="mt-4 flex items-center justify-center gap-3 text-[11px] text-slate-500">
          <Link href="/privacy" className="hover:text-indigo-600 hover:underline">
            Privacy Policy
          </Link>
          <span>&middot;</span>
          <Link href="/terms" className="hover:text-indigo-600 hover:underline">
            Terms of Service
          </Link>
        </div>
      </div>
    </div>
  );
}
