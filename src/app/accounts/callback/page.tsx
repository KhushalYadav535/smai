"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, AlertTriangle, Loader2, ArrowLeft } from "lucide-react";
import { apiRequest } from "@/lib/api";

function OAuthCallbackInner() {
  const params = useSearchParams();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("Completing platform connection...");
  const handledRef = useRef(false);

  useEffect(() => {
    const code = params.get("code");
    const state = params.get("state");
    const oauthError = [params.get("error"), params.get("error_description")]
      .filter(Boolean)
      .join(" — ");

    if (oauthError) {
      setStatus("error");
      setMessage(`Authorization cancelled or failed: ${oauthError}`);
      return;
    }
    if (!code || !state) {
      setStatus("error");
      setMessage("Missing OAuth code or state parameter in callback URL.");
      return;
    }
    if (handledRef.current) return;
    handledRef.current = true;

    (async () => {
      try {
        const res = await apiRequest<{ account: { platform: string; displayName: string } }>(
          "/social-accounts/oauth-callback",
          { method: "POST", body: { code, state } }
        );
        setStatus("success");
        setMessage(`Connected ${res.account.displayName} (${res.account.platform}) successfully.`);
      } catch (err: any) {
        setStatus("error");
        setMessage(err?.message || "Failed to complete social account connection.");
      }
    })();
  }, [params]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-xs text-center space-y-4">
        {status === "loading" && (
          <>
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600 mx-auto" />
            <h1 className="text-base font-bold text-slate-900">Connecting Social Account</h1>
          </>
        )}
        {status === "success" && (
          <>
            <CheckCircle2 className="h-9 w-9 text-emerald-600 mx-auto" />
            <h1 className="text-base font-bold text-slate-900">Account Connected</h1>
          </>
        )}
        {status === "error" && (
          <>
            <AlertTriangle className="h-9 w-9 text-rose-600 mx-auto" />
            <h1 className="text-base font-bold text-slate-900">Connection Error</h1>
          </>
        )}
        <p className="text-xs text-slate-600">{message}</p>
        <Link
          href="/brands"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Return to Business & Brands
        </Link>
      </div>
    </div>
  );
}

export default function AccountsCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
        </div>
      }
    >
      <OAuthCallbackInner />
    </Suspense>
  );
}
