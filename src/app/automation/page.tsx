"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  KeyRound,
  Loader2,
  PauseCircle,
  Play,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiRequest } from "@/lib/api";
import { useWorkspace } from "@/lib/workspaceContext";

type AutonomyLevel = "L1_ASSIST" | "L2_AUTO_APPROVE" | "L3_AUTO_PUBLISH" | "L4_FULL_LOOP";

const LEVEL_META: Record<AutonomyLevel, { label: string; desc: string; badge: string }> = {
  L1_ASSIST: {
    label: "L1 Assist",
    desc: "Human approves every deliverable, post, and reply. Default for all new brands.",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
  },
  L2_AUTO_APPROVE: {
    label: "L2 Auto-Approve",
    desc: "QA-passed low-risk content auto-approves; publishing stays manual or queued.",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
  },
  L3_AUTO_PUBLISH: {
    label: "L3 Auto-Publish",
    desc: "Guardrailed auto-publishing, routine replies, and low-risk proactive execution with daily digest.",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  L4_FULL_LOOP: {
    label: "L4 Full Loop",
    desc: "Autonomous sensing, drafting, publishing, engagement triage, metrics sync, and learning (ad spend stays human-approved).",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

const JOB_STATUS_STYLE: Record<string, string> = {
  QUEUED: "bg-sky-50 text-sky-700 border-sky-200",
  PUBLISHING: "bg-indigo-50 text-indigo-700 border-indigo-200",
  PUBLISHED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  HELD: "bg-amber-50 text-amber-800 border-amber-200",
  FAILED: "bg-rose-50 text-rose-700 border-rose-200",
  CANCELLED: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function AutomationPage() {
  const { activeBrand, user, refreshWorkspace } = useWorkspace();
  const isAdmin = user?.role === "OWNER" || user?.role === "ADMIN";
  const canOperate = isAdmin || user?.role === "OPERATOR";
  const canApprove = isAdmin || user?.role === "OPERATOR" || user?.role === "APPROVER";

  const [tab, setTab] = useState<"autonomy" | "queue" | "vault" | "proactive">("autonomy");
  const [loading, setLoading] = useState(true);
  const [loadedBrandId, setLoadedBrandId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ kind: "ok" | "warn" | "err"; text: string } | null>(null);
  const [queueFeedback, setQueueFeedback] = useState<{ kind: "ok" | "warn" | "err"; text: string } | null>(null);
  const queueRunCountRef = useRef(0);
  const [vaultFeedback, setVaultFeedback] = useState<{ kind: "ok" | "warn" | "err"; text: string } | null>(null);
  const [digestFeedback, setDigestFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [tenantState, setTenantState] = useState<any>(null);
  const [brandPolicy, setBrandPolicy] = useState<any>(null);
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [jobsMeta, setJobsMeta] = useState<{ total: number; hasMore: boolean; offset: number }>({
    total: 0,
    hasMore: false,
    offset: 0,
  });
  const [queueServerCounts, setQueueServerCounts] = useState<{ nonCancelledTotal?: number; cancelled?: number } | null>(null);
  const [loadingMoreJobs, setLoadingMoreJobs] = useState(false);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [adapters, setAdapters] = useState<any[]>([]);
  const [digests, setDigests] = useState<any[]>([]);
  const [signals, setSignals] = useState<any[]>([]);
  const [proposals, setProposals] = useState<any[]>([]);
  const [proposalsMeta, setProposalsMeta] = useState<{ total: number; hasMore: boolean; offset: number }>({
    total: 0,
    hasMore: false,
    offset: 0,
  });
  const [loadingMoreProposals, setLoadingMoreProposals] = useState(false);

  // Local policy form fields
  const [selectedLevel, setSelectedLevel] = useState<AutonomyLevel>("L1_ASSIST");
  const [manualOverride, setManualOverride] = useState(false);
  const [maxPostsPerDay, setMaxPostsPerDay] = useState(3);
  const [maxProactivePerDay, setMaxProactivePerDay] = useState(2);
  const [prohibitedText, setProhibitedText] = useState("");
  const [proactiveEnabled, setProactiveEnabled] = useState(true);
  const [minConfidence, setMinConfidence] = useState(0.75);
  const [killReason, setKillReason] = useState("");
  // Z170: Sequence guard prevents older in-flight GET responses from clobbering optimistic/fresh mutation state (e.g. Dismiss).
  const loadSeqRef = useRef(0);

  const loadAll = useCallback(async () => {
    if (!activeBrand?.id) return;
    const seq = ++loadSeqRef.current;
    setLoading(true);
    try {
      const [autoRes, queueRes, vaultRes, digestRes, proRes] = await Promise.all([
        apiRequest<any>(`/brands/${activeBrand.id}/autonomy`),
        apiRequest<any>(`/brands/${activeBrand.id}/publish-queue`),
        apiRequest<any>(`/brands/${activeBrand.id}/social-accounts/health`),
        apiRequest<any>(`/brands/${activeBrand.id}/daily-digest`),
        apiRequest<any>(`/brands/${activeBrand.id}/proactive`),
      ]);
      if (seq !== loadSeqRef.current) return;
      setTenantState(autoRes.tenant || null);
      setBrandPolicy(autoRes.brand || null);
      setEvaluations(autoRes.evaluations || []);
      if (autoRes.brand) {
        setSelectedLevel(autoRes.brand.autonomyLevel || "L1_ASSIST");
        setManualOverride(Boolean(autoRes.brand.autonomyOverride));
        setMaxPostsPerDay(Number(autoRes.brand.maxPostsPerDay ?? 3));
        setMaxProactivePerDay(Number(autoRes.brand.maxProactivePerDay ?? 2));
        setProhibitedText(
          Array.isArray(autoRes.brand.prohibitedClaims) ? autoRes.brand.prohibitedClaims.join(", ") : ""
        );
        setProactiveEnabled(autoRes.brand.proactiveEnabled !== false);
        setMinConfidence(Number(autoRes.brand.proactiveMinConfidence ?? 0.75));
      }
      const nextJobs = queueRes.jobs || [];
      setJobs(nextJobs);
      setJobsMeta({
        total: queueRes.meta?.total ?? nextJobs.length,
        hasMore: Boolean(queueRes.meta?.hasMore),
        offset: nextJobs.length,
      });
      if (queueRes.counts) setQueueServerCounts(queueRes.counts);
      setAccounts(vaultRes.accounts || []);
      setAdapters(vaultRes.adapters || []);
      setDigests(digestRes.digests || []);
      setSignals(proRes.signals || []);
      const nextProps = proRes.proposals || [];
      setProposals(nextProps);
      setProposalsMeta({
        total: proRes.meta?.proposalsTotal ?? nextProps.length,
        hasMore: Boolean(proRes.meta?.hasMoreProposals),
        offset: nextProps.length,
      });
      setLoadedBrandId(activeBrand.id);
    } catch (err: any) {
      if (seq !== loadSeqRef.current) return;
      setBanner({ kind: "err", text: err?.message || "Failed to load automation console." });
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, [activeBrand?.id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function runAction(
    key: string,
    fn: () => Promise<string | { kind?: "ok" | "warn"; text: string }>,
    options?: { pendingText?: string; backgroundRefresh?: boolean }
  ) {
    setBusyAction(key);
    setBanner(options?.pendingText ? { kind: "ok", text: options.pendingText } : null);
    loadSeqRef.current += 1;
    try {
      const res = await fn();
      if (typeof res === "string") {
        setBanner({ kind: "ok", text: res });
      } else {
        setBanner({ kind: res.kind || "ok", text: res.text });
      }
      // Z194: Release button spinner immediately once the primary action finishes when backgroundRefresh is requested.
      if (options?.backgroundRefresh) {
        setBusyAction(null);
        loadAll().catch(() => {});
      } else {
        await loadAll();
      }
      // Z177: Keep global header notification bell & approvals badge synced live after automation mutations.
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setBanner({ kind: "err", text: err?.message || "Action failed." });
    } finally {
      setBusyAction((curr) => (curr === key ? null : curr));
    }
  }

  const effectiveKillSwitch = Boolean(tenantState?.killSwitchActive || brandPolicy?.killSwitchActive);
  // Z169: Exclude CANCELLED rows from queue tab/header counts while keeping history visible in the table.
  const nonCancelledJobsCount =
    queueServerCounts?.nonCancelledTotal ?? jobs.filter((j) => j.status !== "CANCELLED").length;
  const cancelledJobsCount =
    queueServerCounts?.cancelled ?? jobs.filter((j) => j.status === "CANCELLED").length;
  const pendingProposalsCount = proposals.filter((p) => p.status === "PROPOSED").length;

  return (
    <AppShell
      title="Automation & Publish Queue"
      subtitle="Native publishing queue, OAuth token vault health, L1–L4 autonomy ladder, kill switches, and proactive opportunities."
      actions={
        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      }
    >
      <div className="space-y-6">
        {banner && (
          <div
            className={`p-3.5 rounded-xl border text-sm flex items-center gap-2 ${
              banner.kind === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : banner.kind === "warn"
                ? "bg-amber-50 border-amber-300 text-amber-900"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            {banner.kind === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
        )}

        {effectiveKillSwitch && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <div className="font-bold">
                Emergency Kill Switch Active ({tenantState?.killSwitchActive ? "Tenant-Wide" : "Brand-Level"})
              </div>
              <p className="text-xs text-rose-800 mt-0.5">
                All outbound publishing and auto-replies are halted immediately. Reason:{" "}
                {String(tenantState?.killSwitchReason || brandPolicy?.killSwitchReason || "Manual operator halt.").replace(/\bundefined\b/gi, "").trim() || "Manual operator halt."}
              </p>
            </div>
          </div>
        )}

        {!activeBrand ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
            Select a brand to manage automation settings and publishing queues.
          </div>
        ) : loadedBrandId !== activeBrand.id ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
            <div className="inline-block h-6 w-6 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
            <p className="text-sm font-medium text-slate-600">
              Loading automation state, publish queue, token vault, and proactive proposals for {activeBrand.name}...
            </p>
          </div>
        ) : (
          <>
            {/* Summary strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Autonomy Level</div>
                <div className="mt-1.5 flex items-center gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      LEVEL_META[(brandPolicy?.autonomyLevel as AutonomyLevel) || "L1_ASSIST"].badge
                    }`}
                  >
                    {LEVEL_META[(brandPolicy?.autonomyLevel as AutonomyLevel) || "L1_ASSIST"].label}
                  </span>
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Publish Queue</div>
                <div className="mt-1 text-xl font-bold text-slate-900">
                  {jobs.filter((j) => ["QUEUED", "PUBLISHING"].includes(j.status)).length}{" "}
                  <span className="text-xs font-normal text-slate-500">queued</span>
                  {" · "}
                  <span className={jobs.some((j) => ["FAILED", "HELD"].includes(j.status)) ? "text-amber-700" : "text-slate-600"}>
                    {jobs.filter((j) => ["FAILED", "HELD"].includes(j.status)).length}
                  </span>{" "}
                  <span className="text-xs font-normal text-slate-500">held/failed</span>
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Connected Accounts</div>
                <div className="mt-1 text-xl font-bold text-slate-900">
                  {accounts.filter((a) => a.status === "CONNECTED").length}{" "}
                  <span className="text-xs font-normal text-slate-500">/ {accounts.length} active</span>
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Proactive Proposals</div>
                <div className="mt-1 text-xl font-bold text-slate-900">
                  {pendingProposalsCount}{" "}
                  <span className="text-xs font-normal text-slate-500">pending review</span>
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
              {[
                { id: "autonomy", label: "Autonomy & Kill Switches", icon: ShieldAlert },
                { id: "queue", label: `Publish Queue (${nonCancelledJobsCount})`, icon: Send },
                { id: "vault", label: `Token Vault & Adapters (${accounts.length})`, icon: KeyRound },
                { id: "proactive", label: `Morning Briefing & Proactive (${pendingProposalsCount})`, icon: TrendingUp },
              ].map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id as any)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-indigo-600 text-white"
                        : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: AUTONOMY & KILL SWITCHES */}
            {tab === "autonomy" && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">Brand Autonomy Ladder</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Guardrails always apply: prohibited claims, daily caps, quiet hours, and human-approved ad spend.
                      </p>
                    </div>
                    {canOperate && (
                      <button
                        type="button"
                        disabled={busyAction === "eval"}
                        onClick={() =>
                          runAction("eval", async () => {
                            const r = await apiRequest<any>(`/brands/${activeBrand.id}/autonomy/evaluate`, {
                              method: "POST",
                              body: { applyChange: true },
                            });
                            return `Evaluated ladder: ${r.evaluation?.action} → ${r.brandLevel} (QA pass ${(Number(r.metrics?.qaPassRate ?? 0) * 100).toFixed(0)}%).`;
                          })
                        }
                        className="px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-xs font-semibold text-indigo-700 cursor-pointer disabled:opacity-50"
                      >
                        {busyAction === "eval" ? "Evaluating..." : "Evaluate Quality Now"}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(Object.keys(LEVEL_META) as AutonomyLevel[]).map((lvl) => {
                      const active = selectedLevel === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          disabled={!isAdmin}
                          onClick={() => {
                            setSelectedLevel(lvl);
                            if (brandPolicy && lvl !== brandPolicy.autonomyLevel) {
                              setManualOverride(true);
                            }
                          }}
                          className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer disabled:cursor-not-allowed ${
                            active
                              ? "border-indigo-500 bg-indigo-50/60 ring-1 ring-indigo-500/30"
                              : "border-slate-200 bg-white hover:border-slate-300"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-slate-900">{LEVEL_META[lvl].label}</span>
                            {active && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-semibold">
                                <CheckCircle2 className="h-3 w-3" /> Selected
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-600 mt-1">{LEVEL_META[lvl].desc}</p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Max Auto Posts / Day</label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        disabled={!isAdmin}
                        value={maxPostsPerDay}
                        onChange={(e) => setMaxPostsPerDay(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm disabled:bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Max Proactive / Day</label>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        disabled={!isAdmin}
                        value={maxProactivePerDay}
                        onChange={(e) => setMaxProactivePerDay(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm disabled:bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Min Proactive Confidence</label>
                      <input
                        type="number"
                        step={0.05}
                        min={0.3}
                        max={0.99}
                        disabled={!isAdmin}
                        value={minConfidence}
                        onChange={(e) => setMinConfidence(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm disabled:bg-slate-50"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Prohibited Claims (comma-separated, blocked before publishing)
                    </label>
                    <input
                      type="text"
                      disabled={!isAdmin}
                      value={prohibitedText}
                      onChange={(e) => setProhibitedText(e.target.value)}
                      placeholder="guaranteed cure, 100% miracle, risk-free return"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm disabled:bg-slate-50"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-6 text-xs text-slate-700">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!isAdmin}
                        checked={manualOverride}
                        onChange={(e) => setManualOverride(e.target.checked)}
                      />
                      Pin level (prevent automatic promotion; safety demotion still applies — manual level changes auto-pin)
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!isAdmin}
                        checked={proactiveEnabled}
                        onChange={(e) => setProactiveEnabled(e.target.checked)}
                      />
                      Enable proactive sensing jobs
                    </label>
                  </div>

                  {isAdmin && (
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        disabled={busyAction === "save-policy"}
                        onClick={() =>
                        runAction("save-policy", async () => {
                          await apiRequest(`/brands/${activeBrand.id}/autonomy`, {
                            method: "PATCH",
                            body: {
                              autonomyLevel: selectedLevel,
                              manualOverride,
                              unpinAutoPromote: !manualOverride && selectedLevel === brandPolicy?.autonomyLevel,
                              maxPostsPerDay,
                              maxProactivePerDay,
                              prohibitedClaims: prohibitedText
                                .split(",")
                                .map((s) => s.trim())
                                .filter(Boolean),
                              proactiveEnabled,
                              proactiveMinConfidence: minConfidence,
                            },
                          });
                          return `Saved autonomy settings for ${activeBrand.name} (${selectedLevel}).`;
                        })
                      }
                      className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {busyAction === "save-policy" ? "Saving..." : "Save Autonomy Guardrails"}
                    </button>
                      <span className="text-[11px] text-slate-600">
                        Active: <strong>{LEVEL_META[brandPolicy?.autonomyLevel as AutonomyLevel]?.label || "L1 Assist"}</strong>
                        {selectedLevel !== brandPolicy?.autonomyLevel && (
                          <> → Selected: <strong className="text-indigo-700">{LEVEL_META[selectedLevel].label}</strong> (unsaved)</>
                        )}
                      </span>
                    </div>
                  )}

                  {/* Evaluation History */}
                  <div className="pt-4 border-t border-slate-200">
                    <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide mb-2">
                      Recent Autonomy Evaluations
                    </h3>
                    {evaluations.length === 0 ? (
                      <p className="text-xs text-slate-500">No evaluations recorded yet. Run &ldquo;Evaluate Quality Now&rdquo; above.</p>
                    ) : (
                      <div className="space-y-2">
                        {evaluations.slice(0, 6).map((ev) => (
                          <div key={ev.id} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-semibold text-slate-800">{ev.action}</span>{" "}
                              <span className="text-slate-500">({ev.fromLevel} → {ev.toLevel})</span>
                              <div className="text-[11px] text-slate-600 mt-0.5">{ev.reason}</div>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              QA {(Number(ev.qaPassRate ?? 0) * 100).toFixed(0)}% &middot; Complaints {(Number(ev.complaintRate ?? 0) * 100).toFixed(0)}%
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {proposals.length > 0 && (
                      <div className="pt-2 text-center space-y-1.5">
                        <div className="text-[11px] text-slate-500">
                          Showing {proposals.length} of {Math.max(proposalsMeta.total, proposals.length)} proposal(s)
                        </div>
                        {proposalsMeta.hasMore && (
                          <button
                            type="button"
                            disabled={loadingMoreProposals || !activeBrand?.id}
                            onClick={async () => {
                              if (loadingMoreProposals || !activeBrand?.id) return;
                              setLoadingMoreProposals(true);
                              try {
                                const res = await apiRequest<any>(
                                  `/brands/${activeBrand.id}/proactive?limit=30&offset=${proposalsMeta.offset}`
                                );
                                const next = res.proposals || [];
                                setProposals((prev) => {
                                  const seen = new Set(prev.map((p) => p.id));
                                  return [...prev, ...next.filter((r: any) => !seen.has(r.id))];
                                });
                                setProposalsMeta({
                                  total: res.meta?.proposalsTotal ?? proposalsMeta.total,
                                  hasMore: Boolean(res.meta?.hasMoreProposals),
                                  offset: proposalsMeta.offset + next.length,
                                });
                              } finally {
                                setLoadingMoreProposals(false);
                              }
                            }}
                            className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-indigo-600 disabled:opacity-50 cursor-pointer"
                          >
                            {loadingMoreProposals
                              ? "Loading more..."
                              : `Load More Proposals (${Math.max(0, proposalsMeta.total - proposals.length)} remaining)`}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Kill Switch Panel */}
                <div className="space-y-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <PauseCircle className="h-4 w-4 text-rose-600" />
                      Emergency Kill Switches
                    </h2>
                    <p className="text-xs text-slate-500">
                      Halts publish queue workers and outbound auto-replies immediately while keeping drafts safe.
                    </p>
                    <input
                      type="text"
                      disabled={!isAdmin}
                      value={killReason}
                      onChange={(e) => setKillReason(e.target.value)}
                      placeholder="Optional halt reason (e.g. PR incident)"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                    <div className="space-y-2">
                      <button
                        type="button"
                        disabled={!isAdmin || busyAction === "brand-kill"}
                        onClick={() =>
                          runAction("brand-kill", async () => {
                            const next = !brandPolicy?.killSwitchActive;
                            const trimmedReason = killReason.trim();
                            const sentReason = trimmedReason || (next ? "Manual brand pause" : "Resumed");
                            const res = await apiRequest<any>(`/brands/${activeBrand.id}/kill-switch`, {
                              method: "POST",
                              body: { active: next, reason: sentReason },
                            });
                            if (next) {
                              // Z181 / Z182: Store and display the operator's entered halt reason verbatim across policy, banner, and held jobs.
                              const rawReason = String(res?.reason || res?.brand?.killSwitchReason || sentReason).replace(/\bundefined\b/gi, "").trim();
                              const activeReason = rawReason || sentReason;
                              const activeHoldReason = String(res?.holdReason || `Held by emergency brand kill switch: ${activeReason}`).replace(/\bundefined\b/gi, "").trim();
                              setBrandPolicy((prev: any) =>
                                prev ? { ...prev, killSwitchActive: true, killSwitchReason: activeReason } : prev
                              );
                              setJobs((prev) =>
                                prev.map((j) =>
                                  j.status === "QUEUED"
                                    ? { ...j, status: "HELD", holdReason: activeHoldReason }
                                    : j
                                )
                              );
                              return `Brand kill switch ENABLED for ${activeBrand.name} — reason: "${activeReason}" (${res.heldCount ?? 0} queued job(s) held immediately).`;
                            }
                            setBrandPolicy((prev: any) =>
                              prev ? { ...prev, killSwitchActive: false, killSwitchReason: null } : prev
                            );
                            if ((res.unheldCount ?? 0) > 0) {
                              setJobs((prev) =>
                                prev.map((j) =>
                                  j.status === "HELD" && String(j.holdReason || "").startsWith("Held by emergency brand kill switch")
                                    ? { ...j, status: "QUEUED", holdReason: null }
                                    : j
                                )
                              );
                            }
                            const stillHeld = Number(res.stillHeldCount ?? 0);
                            return `Brand kill switch cleared for ${activeBrand.name} — ${res.unheldCount ?? 0} job(s) un-held back to QUEUED${
                              stillHeld > 0
                                ? `; ${stillHeld} job(s) remain HELD (check hold reason and click Retry after resolving)`
                                : ""
                            }.`;
                          })
                        }
                        className={`w-full py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                          brandPolicy?.killSwitchActive
                            ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                            : "bg-rose-600 hover:bg-rose-700 text-white"
                        }`}
                      >
                        {brandPolicy?.killSwitchActive ? "Resume Brand Automation" : "Halt This Brand Immediately"}
                      </button>

                      <button
                        type="button"
                        disabled={!isAdmin || busyAction === "tenant-kill"}
                        onClick={() =>
                          runAction("tenant-kill", async () => {
                            const next = !tenantState?.killSwitchActive;
                            const trimmedReason = killReason.trim();
                            const sentReason = trimmedReason || (next ? "Tenant-wide pause" : "Resumed");
                            const res = await apiRequest<any>(`/tenant/kill-switch`, {
                              method: "POST",
                              body: { active: next, reason: sentReason },
                            });
                            if (next) {
                              const rawReason = String(res?.reason || res?.tenant?.killSwitchReason || sentReason).replace(/\bundefined\b/gi, "").trim();
                              const activeReason = rawReason || sentReason;
                              const activeHoldReason = String(res?.holdReason || `Held by tenant-wide emergency kill switch: ${activeReason}`).replace(/\bundefined\b/gi, "").trim();
                              setTenantState((prev: any) =>
                                prev ? { ...prev, killSwitchActive: true, killSwitchReason: activeReason } : prev
                              );
                              setJobs((prev) =>
                                prev.map((j) =>
                                  j.status === "QUEUED"
                                    ? { ...j, status: "HELD", holdReason: activeHoldReason }
                                    : j
                                )
                              );
                              return `Tenant-wide kill switch ENABLED — reason: "${activeReason}" (${res.heldCount ?? 0} queued job(s) held immediately).`;
                            }
                            setTenantState((prev: any) =>
                              prev ? { ...prev, killSwitchActive: false, killSwitchReason: null } : prev
                            );
                            if ((res.unheldCount ?? 0) > 0) {
                              setJobs((prev) =>
                                prev.map((j) =>
                                  j.status === "HELD" && String(j.holdReason || "").startsWith("Held by tenant-wide emergency kill switch")
                                    ? { ...j, status: "QUEUED", holdReason: null }
                                    : j
                                )
                              );
                            }
                            const stillHeld = Number(res.stillHeldCount ?? 0);
                            return `Tenant-wide kill switch cleared — ${res.unheldCount ?? 0} job(s) un-held back to QUEUED${
                              stillHeld > 0
                                ? `; ${stillHeld} job(s) remain HELD (check hold reason and click Retry after resolving)`
                                : ""
                            }.`;
                          })
                        }
                        className={`w-full py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                          tenantState?.killSwitchActive
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                            : "border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100"
                        }`}
                      >
                        {tenantState?.killSwitchActive ? "Clear Tenant-Wide Halt" : "Halt Entire Workspace"}
                      </button>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 text-xs text-slate-600">
                    <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                      External Approvals &amp; Legal Docs
                    </div>
                    <p>
                      Meta App Review &amp; LinkedIn MDP production scopes govern live external publishing. Pending scopes surface explicitly in Token Vault Health.
                    </p>
                    <div className="flex items-center gap-3 pt-1">
                      <Link href="/privacy" className="text-indigo-600 font-semibold hover:underline inline-flex items-center gap-1">
                        Privacy Policy <ExternalLink className="h-3 w-3" />
                      </Link>
                      <Link href="/terms" className="text-indigo-600 font-semibold hover:underline inline-flex items-center gap-1">
                        Terms <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: PUBLISH QUEUE */}
            {tab === "queue" && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Native DB-Backed Publish Queue</h2>
                    <p className="text-xs text-slate-500">
                      Publish-exactly-once via idempotency keys and external post ID checks. Queue approved items from Content Studio.
                      {cancelledJobsCount > 0 && (
                        <span className="ml-1 text-slate-400">
                          ({cancelledJobsCount} cancelled excluded from queue counts)
                        </span>
                      )}
                    </p>
                  </div>
                  {canOperate && (
                    <button
                      type="button"
                      disabled={busyAction === "process-queue"}
                      onClick={() =>
                        runAction("process-queue", async () => {
                          // Z171: Always stamp every Process Queue click with run # and local timestamp so repeat clicks visibly refresh.
                          const runNum = ++queueRunCountRef.current;
                          const at = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
                          try {
                            const r = await apiRequest<any>("/publish-queue/process-now", {
                              method: "POST",
                              body: { brandId: activeBrand.id },
                            });
                            const s = r.summary || {};
                            const checked = Number(s.checked ?? 0);
                            const totalQueued = Number(s.totalQueued ?? 0);
                            const totalHeld = Number(s.totalHeld ?? 0);
                            const totalFailed = Number(s.totalFailed ?? 0);
                            const msg =
                              checked === 0
                                ? `No due jobs to process (0 checked; ${totalQueued} queued for later, ${totalHeld} held, ${totalFailed} failed) · Run #${runNum} at ${at}.`
                                : `Processed ${checked} due job(s): ${s.published ?? 0} published, ${s.held ?? 0} newly held, ${s.retried ?? 0} retried, ${s.failed ?? 0} failed, ${s.skippedRateLimit ?? 0} rate-limited. Queue totals: ${totalQueued} queued, ${totalHeld} held, ${totalFailed} failed · Run #${runNum} at ${at}.`;
                            setQueueFeedback({ kind: "ok", text: msg });
                            return msg;
                          } catch (err: any) {
                            const errMsg = `${err?.message || "Failed to process queue."} · Run #${runNum} at ${at}.`;
                            setQueueFeedback({ kind: "err", text: errMsg });
                            throw new Error(errMsg);
                          }
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {busyAction === "process-queue" ? "Processing..." : "Process Queue Now"}
                    </button>
                  )}
                </div>

                {queueFeedback && (
                  <div
                    role="status"
                    className={`p-3 rounded-lg border text-xs font-medium ${
                      queueFeedback.kind === "ok"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : queueFeedback.kind === "warn"
                        ? "bg-amber-50 border-amber-200 text-amber-800"
                        : "bg-rose-50 border-rose-200 text-rose-800"
                    }`}
                  >
                    {queueFeedback.text}
                  </div>
                )}

                {jobs.length === 0 ? (
                  <div className="p-8 rounded-lg border border-dashed border-slate-300 text-center text-xs text-slate-500">
                    No publish jobs queued for {activeBrand.name} yet. Approve a post in{" "}
                    <Link href="/content" className="text-indigo-600 font-semibold hover:underline">
                      Content Studio
                    </Link>{" "}
                    and click &ldquo;Queue for Publish&rdquo;.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 text-slate-500 uppercase tracking-wide text-[11px]">
                        <tr>
                          <th className="py-2 pr-3">Platform</th>
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2 pr-3">Scheduled</th>
                          <th className="py-2 pr-3">Attempts</th>
                          <th className="py-2 pr-3">Detail / External ID</th>
                          <th className="py-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {jobs.map((job) => (
                          <tr key={job.id}>
                            <td className="py-3 pr-3 font-semibold text-slate-800">{job.platform}</td>
                            <td className="py-3 pr-3">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
                                  JOB_STATUS_STYLE[job.status] || "bg-slate-100 text-slate-700 border-slate-200"
                                }`}
                              >
                                {job.status}
                              </span>
                            </td>
                            <td className="py-3 pr-3 text-slate-600">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {job.publishAt ? new Date(job.publishAt).toLocaleString() : "—"}
                              </span>
                            </td>
                            <td className="py-3 pr-3 text-slate-600">{job.attempts ?? 0}</td>
                            <td className="py-3 pr-3 max-w-xs">
                              {job.externalPostId ? (
                                <span className="text-emerald-700 font-mono text-[11px]">{job.externalPostId}</span>
                              ) : (
                                <span className="text-slate-600">{job.holdReason || job.lastError || "Ready for worker"}</span>
                              )}
                            </td>
                            <td className="py-3 text-right space-x-2 whitespace-nowrap">
                              {canOperate && ["FAILED", "HELD"].includes(job.status) && (
                                <button
                                  type="button"
                                  disabled={busyAction === `retry-${job.id}` || busyAction === `cancel-${job.id}`}
                                  onClick={async () => {
                                    // Z111: Give immediate visible feedback & row state change before secondary refresh.
                                    setBusyAction(`retry-${job.id}`);
                                    setQueueFeedback({ kind: "ok", text: `Retrying ${job.platform} publish job...` });
                                    setBanner(null);
                                    try {
                                      const res = await apiRequest<any>(`/publish-queue/${job.id}/retry`, { method: "POST" });
                                      if (res.job) {
                                        setJobs((prev) => prev.map((row) => (row.id === job.id ? res.job : row)));
                                      }
                                      if (res.heldByKillSwitch) {
                                        const text = res.message || `Still HELD — emergency kill switch is active for ${job.platform}.`;
                                        setQueueFeedback({ kind: "warn", text });
                                        setBanner({ kind: "warn", text });
                                      } else {
                                        const text = res.message || `Re-queued ${job.platform} publish job.`;
                                        setQueueFeedback({ kind: "ok", text });
                                        setBanner({ kind: "ok", text });
                                      }
                                      loadAll().catch(() => {});
                                    } catch (err: any) {
                                      const text = err?.message || "Failed to retry publish job.";
                                      setQueueFeedback({ kind: "err", text });
                                      setBanner({ kind: "err", text });
                                    } finally {
                                      setBusyAction(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-indigo-200 text-indigo-700 hover:bg-indigo-50 font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  {busyAction === `retry-${job.id}` ? "Retrying..." : "Retry"}
                                </button>
                              )}
                              {canOperate && ["QUEUED", "HELD", "FAILED"].includes(job.status) && (
                                <button
                                  type="button"
                                  disabled={busyAction === `cancel-${job.id}` || busyAction === `retry-${job.id}`}
                                  onClick={() =>
                                    runAction(`cancel-${job.id}`, async () => {
                                      setJobs((prev) =>
                                        prev.map((row) =>
                                          row.id === job.id
                                            ? { ...row, status: "CANCELLED", holdReason: "Cancelled by operator." }
                                            : row
                                        )
                                      );
                                      await apiRequest(`/publish-queue/${job.id}/cancel`, { method: "POST" });
                                      const text = `Cancelled ${job.platform} publish job.`;
                                      setQueueFeedback({ kind: "ok", text });
                                      return text;
                                    })
                                  }
                                  className="px-2.5 py-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  {busyAction === `cancel-${job.id}` ? "Cancelling..." : "Cancel"}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {jobs.length > 0 && (
                      <div className="p-3 border-t border-slate-100 text-center bg-slate-50 space-y-1.5">
                        <div className="text-[11px] text-slate-500">
                          Showing {jobs.length} of {Math.max(jobsMeta.total, jobs.length)} job(s)
                        </div>
                        {jobsMeta.hasMore && (
                          <button
                            type="button"
                            disabled={loadingMoreJobs || !activeBrand?.id}
                            onClick={async () => {
                              if (loadingMoreJobs || !activeBrand?.id) return;
                              setLoadingMoreJobs(true);
                              try {
                                const res = await apiRequest<any>(
                                  `/brands/${activeBrand.id}/publish-queue?limit=50&offset=${jobsMeta.offset}`
                                );
                                const next = res.jobs || [];
                                setJobs((prev) => {
                                  const seen = new Set(prev.map((j) => j.id));
                                  return [...prev, ...next.filter((r: any) => !seen.has(r.id))];
                                });
                                setJobsMeta({
                                  total: res.meta?.total ?? jobsMeta.total,
                                  hasMore: Boolean(res.meta?.hasMore),
                                  offset: jobsMeta.offset + next.length,
                                });
                                if (res.counts) setQueueServerCounts(res.counts);
                              } finally {
                                setLoadingMoreJobs(false);
                              }
                            }}
                            className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-indigo-600 disabled:opacity-50 cursor-pointer"
                          >
                            {loadingMoreJobs
                              ? "Loading more..."
                              : `Load More Jobs (${Math.max(0, jobsMeta.total - jobs.length)} remaining)`}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: TOKEN VAULT & ADAPTERS */}
            {tab === "vault" && (
              <div className="space-y-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">Encrypted OAuth Token Vault Health</h2>
                      <p className="text-xs text-slate-500">
                        Tokens are encrypted at rest with AES-256-GCM and never returned to the browser. Refresh tokens rotate automatically when supported.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {canOperate && (
                        <>
                          <button
                            type="button"
                            disabled={busyAction === "refresh-all"}
                            onClick={() =>
                              runAction("refresh-all", async () => {
                                const r = await apiRequest<any>(`/brands/${activeBrand.id}/social-accounts/refresh-all`, {
                                  method: "POST",
                                });
                                const msg = `Token health check complete: ${r.summary?.refreshedCount ?? 0} refreshed, ${r.summary?.alertedCount ?? 0} expiry alert(s).`;
                                setVaultFeedback({ kind: "ok", text: msg });
                                return msg;
                              })
                            }
                            className="px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-semibold cursor-pointer"
                          >
                            {busyAction === "refresh-all" ? "Checking..." : "Refresh Expiring Tokens"}
                          </button>
                          <button
                            type="button"
                            disabled={busyAction === "poll-eng"}
                            onClick={() =>
                              runAction("poll-eng", async () => {
                                const r = await apiRequest<any>(`/brands/${activeBrand.id}/engagement/poll`, {
                                  method: "POST",
                                });
                                const checked = r.checkedAccounts ?? (Array.isArray(r.results) ? r.results.length : 0);
                                const degraded = Array.isArray(r.results)
                                  ? r.results.filter((row: any) => row.degraded || row.ok === false).length
                                  : 0;
                                const totalNew = Array.isArray(r.results)
                                  ? r.results.reduce((acc: number, row: any) => acc + Number(row.createdCount || 0), 0)
                                  : 0;
                                const msg =
                                  checked === 0
                                    ? "Engagement Poll complete: 0 connected accounts for this brand (nothing polled)."
                                    : `Engagement Poll complete: ${checked} account(s) checked, ${totalNew} new item(s) ingested${degraded > 0 ? `, ${degraded} degraded` : ""}.`;
                                setVaultFeedback({ kind: degraded > 0 ? "warn" : "ok", text: msg });
                                return { kind: degraded > 0 ? "warn" : "ok", text: msg };
                              })
                            }
                            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                          >
                            {busyAction === "poll-eng" ? "Polling..." : "Poll Engagement"}
                          </button>
                          <button
                            type="button"
                            disabled={busyAction === "sync-metrics"}
                            onClick={() =>
                              runAction("sync-metrics", async () => {
                                const r = await apiRequest<any>(`/brands/${activeBrand.id}/metrics/sync`, {
                                  method: "POST",
                                });
                                const synced = r.synced ?? 0;
                                const degraded = r.degraded ?? 0;
                                const msg =
                                  synced === 0 && degraded === 0
                                    ? "Metrics Sync complete: 0 published posts with connected accounts to sync."
                                    : `Metrics Sync complete: ${synced} synced, ${degraded} degraded.`;
                                setVaultFeedback({ kind: degraded > 0 ? "warn" : "ok", text: msg });
                                return { kind: degraded > 0 ? "warn" : "ok", text: msg };
                              })
                            }
                            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                          >
                            {busyAction === "sync-metrics" ? "Syncing..." : "Sync Metrics"}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {vaultFeedback && (
                    <div
                      role="status"
                      className={`p-3 rounded-lg border text-xs font-medium ${
                        vaultFeedback.kind === "ok"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : vaultFeedback.kind === "warn"
                          ? "bg-amber-50 border-amber-200 text-amber-800"
                          : "bg-rose-50 border-rose-200 text-rose-800"
                      }`}
                    >
                      {vaultFeedback.text}
                    </div>
                  )}

                  {accounts.length === 0 ? (
                    <div className="p-6 rounded-lg border border-dashed border-slate-300 text-center text-xs text-slate-500">
                      No connected accounts for {activeBrand.name}. Connect Meta or LinkedIn in{" "}
                      <Link href="/brands" className="text-indigo-600 font-semibold hover:underline">
                        Business &amp; Brands
                      </Link>
                      .
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {accounts.map((acc) => (
                        <div key={acc.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-bold text-slate-900">
                                {acc.displayName} <span className="text-indigo-600">({acc.platform})</span>
                              </div>
                              <div className="text-slate-500">{acc.accountHandle}</div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                acc.status === "CONNECTED"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-amber-50 text-amber-800 border-amber-200"
                              }`}
                            >
                              {acc.status}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-3 text-[11px] text-slate-600">
                            <span>Refresh token: {acc.hasRefreshToken ? "Stored" : "None"}</span>
                            <span>
                              Expires:{" "}
                              {acc.tokenExpiresAt ? new Date(acc.tokenExpiresAt).toLocaleDateString() : "Long-lived / unset"}
                            </span>
                            {acc.externalAccountType && <span>Type: {acc.externalAccountType}</span>}
                          </div>
                          {acc.scopes && (
                            <div className="text-[11px] text-slate-500 truncate" title={acc.scopes}>
                              Scopes: {acc.scopes}
                            </div>
                          )}
                          {acc.lastError && (
                            <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded px-2 py-1">
                              {acc.lastError}
                            </div>
                          )}
                          {canOperate && (
                            <div className="pt-1 flex justify-end">
                              <button
                                type="button"
                                disabled={busyAction === `ref-${acc.id}`}
                                onClick={() =>
                                  runAction(`ref-${acc.id}`, async () => {
                                    const r = await apiRequest<any>(`/social-accounts/${acc.id}/refresh`, {
                                      method: "POST",
                                    });
                                    return r.humanMessage || (r.ok ? `Refreshed ${acc.platform} token successfully.` : `Token refresh degraded for ${acc.platform}.`);
                                  })
                                }
                                className="px-2.5 py-1 rounded border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 font-semibold cursor-pointer"
                              >
                                {busyAction === `ref-${acc.id}` ? "Refreshing..." : "Refresh Token"}
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-slate-900">Registered Platform Adapters</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {adapters.map((ad) => {
                      const ready = String(ad.status || "").startsWith("NATIVE_READY");
                      return (
                        <div key={ad.platform} className="p-3.5 rounded-xl border border-slate-200 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900">{ad.platform}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                ready
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-slate-100 text-slate-600 border-slate-200"
                              }`}
                            >
                              {ad.status}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600">
                            {Array.isArray(ad.supports) && ad.supports.length > 0
                              ? `Capabilities: ${ad.supports.join(", ")}`
                              : "Plug-in slot ready — requires developer credentials & platform approval."}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: PROACTIVE & DAILY DIGEST */}
            {tab === "proactive" && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-base font-bold text-slate-900">Proactive Opportunity Proposals</h2>
                        <p className="text-xs text-slate-500">
                          Sensed from calendar events, sentiment spikes, CTR anomalies, and token/QA health. L1–L2 propose only; L3+ executes low-risk within caps.
                        </p>
                      </div>
                      {canOperate && (
                        <button
                          type="button"
                          disabled={busyAction === "sense"}
                          onClick={() =>
                            runAction("sense", async () => {
                              const r = await apiRequest<any>(`/brands/${activeBrand.id}/proactive/sense`, {
                                method: "POST",
                              });
                              // Z74: Immediately sync today's digest snapshot so proposal counts never lag behind sensing
                              await apiRequest(`/brands/${activeBrand.id}/daily-digest/generate`, {
                                method: "POST",
                              }).catch(() => {});
                              return `Sensing complete: ${r.signalsCreated ?? 0} new signal(s), ${r.autoExecuted ?? 0} auto-executed.`;
                            })
                          }
                          className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {busyAction === "sense" ? "Sensing..." : "Run Sensing Now"}
                        </button>
                      )}
                    </div>

                    {proposals.length === 0 ? (
                      <div className="p-6 rounded-lg border border-dashed border-slate-300 text-center text-xs text-slate-500">
                        No proactive proposals yet. Click &ldquo;Run Sensing Now&rdquo; to inspect upcoming dates, anomalies, and account health.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {proposals.map((p) => (
                          <div key={p.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2 text-xs">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="font-bold text-slate-900">{p.triggerSummary || p.signal?.title || p.actionType}</div>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  Action: {p.actionType} &middot; Risk: {p.riskClass} &middot; Confidence:{" "}
                                  {(Number(p.confidence ?? 0) * 100).toFixed(0)}% &middot; Signal:{" "}
                                  {p.signal?.signalType || p.signalId}
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded-full border border-slate-200 bg-white text-[11px] font-semibold text-slate-700">
                                {p.status}
                              </span>
                            </div>
                            <p className="text-slate-700 font-medium">{p.suggestedAction}</p>
                            <p className="text-slate-600">{p.rationale}</p>
                            {p.expectedImpact && (
                              <p className="text-[11px] text-slate-500">Expected impact: {p.expectedImpact}</p>
                            )}
                            {p.status === "PROPOSED" && canApprove && (
                              <div className="flex items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  disabled={busyAction === `prop-ok-${p.id}` || busyAction === `prop-no-${p.id}`}
                                  onClick={() =>
                                    runAction(`prop-ok-${p.id}`, async () => {
                                      // Z178 / Z177: Apply authoritative server EXECUTED status, signal, and digest immediately.
                                      const res = await apiRequest<any>(`/proactive/proposals/${p.id}/approve`, { method: "POST" });
                                      if (res?.proposal) {
                                        setProposals((prev) =>
                                          prev.map((row) => (row.id === p.id ? { ...row, ...res.proposal } : row))
                                        );
                                      }
                                      if (res?.signalStatus || res?.executed) {
                                        setSignals((prev) =>
                                          prev.map((sig) =>
                                            sig.id === p.signalId ? { ...sig, status: res.signalStatus || "EXECUTED" } : sig
                                          )
                                        );
                                      }
                                      if (res?.digest) {
                                        setDigests((prev) => [res.digest, ...prev.filter((d) => d.id !== res.digest.id)]);
                                      }
                                      if (res.routedToHumanReview) {
                                        return `Executed draft for "${p.triggerSummary || p.actionType}" and routed to human review: ${res.humanReviewReason}`;
                                      }
                                      return `Approved & executed "${p.triggerSummary || p.actionType}" (${res?.proposal?.status || "EXECUTED"}).`;
                                    },
                                    {
                                      pendingText: `Approving & executing "${p.triggerSummary || p.actionType}"...`,
                                      backgroundRefresh: true,
                                    }
                                    )
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  {busyAction === `prop-ok-${p.id}` ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                  )}
                                  {busyAction === `prop-ok-${p.id}` ? "Executing..." : "Approve & Execute"}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyAction === `prop-no-${p.id}` || busyAction === `prop-ok-${p.id}`}
                                  onClick={() =>
                                    runAction(`prop-no-${p.id}`, async () => {
                                      setProposals((prev) =>
                                        prev.map((row) =>
                                          row.id === p.id ? { ...row, status: "DISMISSED" } : row
                                        )
                                      );
                                      setSignals((prev) =>
                                        prev.map((sig) =>
                                          sig.id === p.signalId ? { ...sig, status: "DISMISSED" } : sig
                                        )
                                      );
                                      // Z86 / Z170: Apply authoritative server proposal, signal, digest, and pending count immediately (zero race lag).
                                      const res = await apiRequest<{
                                        proposal?: any;
                                        pendingProposalsCount?: number;
                                        digest?: any;
                                      }>(`/proactive/proposals/${p.id}/dismiss`, { method: "POST" });
                                      if (res?.proposal) {
                                        setProposals((prev) =>
                                          prev.map((row) => (row.id === p.id ? { ...row, ...res.proposal } : row))
                                        );
                                      }
                                      if (res?.digest) {
                                        setDigests((prev) => [res.digest, ...prev.filter((d) => d.id !== res.digest.id)]);
                                      } else if (typeof res?.pendingProposalsCount === "number") {
                                        setDigests((prev) =>
                                          prev.map((d, idx) =>
                                            idx === 0 && d?.stats
                                              ? { ...d, stats: { ...d.stats, pendingProposals: res.pendingProposalsCount } }
                                              : d
                                          )
                                        );
                                      }
                                      return `Dismissed "${p.triggerSummary || p.actionType}" and synced Daily Digest.`;
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Dismiss
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    {proposals.length > 0 && (
                      <div className="pt-2 text-center space-y-1.5">
                        <div className="text-[11px] text-slate-500">
                          Showing {proposals.length} of {Math.max(proposalsMeta.total, proposals.length)} proposal(s)
                        </div>
                        {proposalsMeta.hasMore && (
                          <button
                            type="button"
                            disabled={loadingMoreProposals || !activeBrand?.id}
                            onClick={async () => {
                              if (loadingMoreProposals || !activeBrand?.id) return;
                              setLoadingMoreProposals(true);
                              try {
                                const res = await apiRequest<any>(
                                  `/brands/${activeBrand.id}/proactive?limit=30&offset=${proposalsMeta.offset}`
                                );
                                const next = res.proposals || [];
                                setProposals((prev) => {
                                  const seen = new Set(prev.map((p) => p.id));
                                  return [...prev, ...next.filter((r: any) => !seen.has(r.id))];
                                });
                                setProposalsMeta({
                                  total: res.meta?.proposalsTotal ?? proposalsMeta.total,
                                  hasMore: Boolean(res.meta?.hasMoreProposals),
                                  offset: proposalsMeta.offset + next.length,
                                });
                              } finally {
                                setLoadingMoreProposals(false);
                              }
                            }}
                            className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-indigo-600 disabled:opacity-50 cursor-pointer"
                          >
                            {loadingMoreProposals
                              ? "Loading more..."
                              : `Load More Proposals (${Math.max(0, proposalsMeta.total - proposals.length)} remaining)`}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">Recent Signals ({signals.length})</h3>
                    {signals.length === 0 ? (
                      <p className="text-xs text-slate-500">No sensing signals recorded yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {signals.slice(0, 8).map((s) => (
                          <div key={s.id} className="p-2.5 rounded-lg border border-slate-200 text-xs flex items-center justify-between gap-2">
                            <div>
                              <span className="font-semibold text-slate-800">{s.title}</span>
                              <div className="text-[11px] text-slate-500">{s.signalType} &middot; {s.severity}</div>
                            </div>
                            <span className="text-[11px] text-slate-500">{s.status}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {proposals.length > 0 && (
                      <div className="pt-2 text-center space-y-1.5">
                        <div className="text-[11px] text-slate-500">
                          Showing {proposals.length} of {Math.max(proposalsMeta.total, proposals.length)} proposal(s)
                        </div>
                        {proposalsMeta.hasMore && (
                          <button
                            type="button"
                            disabled={loadingMoreProposals || !activeBrand?.id}
                            onClick={async () => {
                              if (loadingMoreProposals || !activeBrand?.id) return;
                              setLoadingMoreProposals(true);
                              try {
                                const res = await apiRequest<any>(
                                  `/brands/${activeBrand.id}/proactive?limit=30&offset=${proposalsMeta.offset}`
                                );
                                const next = res.proposals || [];
                                setProposals((prev) => {
                                  const seen = new Set(prev.map((p) => p.id));
                                  return [...prev, ...next.filter((r: any) => !seen.has(r.id))];
                                });
                                setProposalsMeta({
                                  total: res.meta?.proposalsTotal ?? proposalsMeta.total,
                                  hasMore: Boolean(res.meta?.hasMoreProposals),
                                  offset: proposalsMeta.offset + next.length,
                                });
                              } finally {
                                setLoadingMoreProposals(false);
                              }
                            }}
                            className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-indigo-600 disabled:opacity-50 cursor-pointer"
                          >
                            {loadingMoreProposals
                              ? "Loading more..."
                              : `Load More Proposals (${Math.max(0, proposalsMeta.total - proposals.length)} remaining)`}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Morning Briefing / Daily Digest */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 h-fit">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-slate-900">Daily Digest / Briefing</h2>
                    {canOperate && (
                      <button
                        type="button"
                        disabled={busyAction === "digest"}
                        onClick={() =>
                          runAction("digest", async () => {
                            setDigestFeedback(null);
                            try {
                              const res = await apiRequest<{ digest?: any }>(`/brands/${activeBrand.id}/daily-digest/generate`, {
                                method: "POST",
                              });
                              if (res?.digest) {
                                setDigests((prev) => [res.digest, ...prev.filter((d) => d.id !== res.digest.id)]);
                                const msg = `Generated Daily Digest for ${res.digest.digestDate}: ${res.digest.summary}`;
                                setDigestFeedback({ kind: "ok", text: msg });
                                return msg;
                              }
                              const msg = "Daily Digest endpoint responded without a digest record — please refresh or check server logs.";
                              setDigestFeedback({ kind: "err", text: msg });
                              return { kind: "warn", text: msg };
                            } catch (err: any) {
                              const msg = err?.message || "Failed to generate Daily Digest.";
                              setDigestFeedback({ kind: "err", text: msg });
                              throw err;
                            }
                          })
                        }
                        className="px-2.5 py-1 rounded border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {busyAction === "digest" ? "Generating..." : "Generate Now"}
                      </button>
                    )}
                  </div>
                  <div className="p-2.5 rounded-lg border border-indigo-100 bg-indigo-50/60 text-[11px] text-indigo-800 font-medium">
                    Live pending proposals: {proposals.filter((p) => p.status === "PROPOSED").length}
                  </div>
                  {digestFeedback && (
                    <div
                      role={digestFeedback.kind === "err" ? "alert" : "status"}
                      className={`p-2.5 rounded-lg border text-[11px] font-medium ${
                        digestFeedback.kind === "ok"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : "bg-rose-50 border-rose-200 text-rose-700"
                      }`}
                    >
                      {digestFeedback.text}
                    </div>
                  )}
                  {digests.length === 0 ? (
                    <p className="text-xs text-slate-500">No digests generated yet for {activeBrand.name}.</p>
                  ) : (
                    <div className="space-y-3">
                      {digests.slice(0, 4).map((d) => (
                        <div key={d.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs space-y-1.5">
                          <div className="font-semibold text-slate-800">{d.digestDate}</div>
                          <p className="text-slate-700">{d.summary}</p>
                          {Array.isArray(d.exceptions) && d.exceptions.length > 0 && (
                            <ul className="list-disc pl-4 text-[11px] text-amber-800 space-y-0.5">
                              {d.exceptions.slice(0, 4).map((ex: any, i: number) => (
                                <li key={i}>
                                  <strong>{ex.title}:</strong> {ex.detail}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
