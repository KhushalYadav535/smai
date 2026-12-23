"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Cpu,
  History,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { apiRequest } from "@/lib/api";
import { useWorkspace } from "@/lib/workspaceContext";

interface WorkflowTask {
  id: string;
  stepOrder: number;
  assignedCapability: string;
  objective: string;
  status: string;
  retryCount: number;
  errorMessage?: string;
  outputEnvelope?: any;
}

interface ActivityWorkflow {
  id: string;
  title: string;
  objective: string;
  intent: string;
  status: string;
  workflowStage?: string;
  isPaused?: boolean;
  pauseReason?: string;
  waitingDecision?: any;
  progressPct: number;
  currentStep?: string;
  nextAction?: string;
  conversationId?: string;
  tasks: WorkflowTask[];
  events: Array<{ id: string; title: string; detail?: string; createdAt: string }>;
  updatedAt: string;
}

interface ApprovalItem {
  id: string;
  objectType: string;
  objectId: string;
  objectVersion: number;
  title: string;
  summary: string;
  status: string;
  decisions: Array<{ decision: string; comments?: string; createdAt: string }>;
  createdAt: string;
}

interface SkillItem {
  id: string;
  code: string;
  name: string;
  description: string;
  ownerAgentCode: string;
  activeVersionNumber: number;
  versions: Array<{ id: string; version: number; status: string; activatedAt?: string | null; evalScore?: number; evalDetails?: Record<string, any> | null; instructions: string }>;
}

interface ProposalItem {
  id: string;
  title: string;
  gapSummary: string;
  scope: string;
  baseVersion: number;
  candidateVersion: number;
  status: string;
  evaluationSummary?: any;
  evaluationRuns?: Array<{
    id: string;
    baselineScore: number;
    candidateScore: number;
    passed: boolean;
    evaluatorModel: string;
    fixtureResults: any[];
  }>;
  skill: SkillItem;
}

function formatLocalTimestamp(value?: string | null): string {
  if (!value) return "";
  try {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    // Z92: Never combine dateStyle/timeStyle with timeZoneName (throws TypeError in Intl.DateTimeFormat)
    return d.toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    });
  } catch {
    return String(value);
  }
}

export default function ActivitiesPage() {
  const { activeBrand, user: currentUser, refreshWorkspace, adjustPendingApprovals, setBrandPendingApprovals } = useWorkspace();
  const isViewer = currentUser?.role === "VIEWER";
  const canDecideApprovals = ["OWNER", "ADMIN", "APPROVER"].includes(currentUser?.role || "");
  const loadedBrandRef = useRef<string | null>(null);
  const [tab, setTab] = useState<"activities" | "approvals" | "learning" | "audit">("activities");
  const [auditScope, setAuditScope] = useState<"brand" | "tenant">("brand");
  const auditScopeRef = useRef<"brand" | "tenant">("brand");
  auditScopeRef.current = auditScope;
  const [auditLimit, setAuditLimit] = useState<number>(200);
  const auditLimitRef = useRef<number>(200);
  auditLimitRef.current = auditLimit;
  const [auditMeta, setAuditMeta] = useState<{
    scope: string;
    limit: number;
    offset?: number;
    returnedCount: number;
    totalInScope: number;
    hasMore?: boolean;
    activeBrandCount: number | null;
    workspaceCount: number | null;
  } | null>(null);
  const [filter, setFilter] = useState("ALL");
  const [activities, setActivities] = useState<ActivityWorkflow[]>([]);
  const [activitiesMeta, setActivitiesMeta] = useState<{ total: number; limit: number; offset: number; hasMore: boolean }>({
    total: 0,
    limit: 50,
    offset: 0,
    hasMore: false,
  });
  const [loadingMoreActivities, setLoadingMoreActivities] = useState(false);
  const [loadingMoreAudit, setLoadingMoreAudit] = useState(false);
  const [standaloneEvents, setStandaloneEvents] = useState<Array<{ id: string; title: string; detail?: string; createdAt: string }>>([]);
  const [channelSelectionByWf, setChannelSelectionByWf] = useState<Record<string, string[]>>({});
  const [runningScheduler, setRunningScheduler] = useState(false);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [proposals, setProposals] = useState<ProposalItem[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditObjectFilter, setAuditObjectFilter] = useState<string>("ALL");
  const [auditLoading, setAuditLoading] = useState(false);
  const auditSeqRef = useRef(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [decisionModal, setDecisionModal] = useState<{
    approval: ApprovalItem;
    decision: "APPROVED" | "CHANGES_REQUESTED" | "REJECTED";
  } | null>(null);
  const [decisionComment, setDecisionComment] = useState("");
  const [selectedSkillId, setSelectedSkillId] = useState("");
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [deciding, setDeciding] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);
  const withdrawingRef = useRef<Record<string, boolean>>({});
  const [removingProposalIds, setRemovingProposalIds] = useState<Record<string, boolean>>({});
  const removingProposalRef = useRef<Record<string, boolean>>({});
  const loadSeqRef = useRef(0);
  const [proposing, setProposing] = useState(false);
  const [evaluatingId, setEvaluatingId] = useState<string | null>(null);
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [rollingBackKey, setRollingBackKey] = useState<string | null>(null);
  const [banner, setBanner] = useState("");
  const [error, setError] = useState("");
  const bannerSeqRef = useRef(0);
  const showBanner = (msg: string) => {
    bannerSeqRef.current += 1;
    setError("");
    setBanner(msg);
  };
  const [ackVisualWarnings, setAckVisualWarnings] = useState(false);
  const [selectedApprovalIds, setSelectedApprovalIds] = useState<string[]>([]);
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchComment, setBatchComment] = useState("");
  const [batchAdvanceChain, setBatchAdvanceChain] = useState(false);
  const [singleAdvanceChain, setSingleAdvanceChain] = useState(false);
  const [batchResults, setBatchResults] = useState<
    Array<{
      approvalId: string;
      title: string;
      status: "OK" | "ERROR";
      decision?: string;
      error?: string;
      chainDispatched?: boolean;
      chainSkippedReason?: string | null;
      chainWorkflowIntent?: string | null;
    }>
  >([]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const t = sp.get("tab");
      if (t === "approvals" || t === "learning" || t === "audit") setTab(t);
    }
  }, []);

  const loadAuditLogs = useCallback(async (targetScope = auditScope, targetLimit = auditLimit) => {
    const brandId = activeBrand?.id;
    if (!brandId) return;
    const seq = ++auditSeqRef.current;
    setAuditLoading(true);
    setAuditLogs([]);
    setAuditMeta(null);
    try {
      const auditUrl =
        targetScope === "tenant"
          ? `/audit-logs?scope=tenant&brandId=${brandId}&limit=${targetLimit}`
          : `/audit-logs?brandId=${brandId}&limit=${targetLimit}`;
      const auditRes = await apiRequest<{
        auditLogs: any[];
        meta?: {
          scope: string;
          limit: number;
          returnedCount: number;
          totalInScope: number;
          activeBrandCount: number | null;
          workspaceCount: number | null;
        };
      }>(auditUrl);
      if (seq !== auditSeqRef.current) return;
      setAuditLogs(auditRes.auditLogs || []);
      if (auditRes.meta) setAuditMeta(auditRes.meta);
    } catch {
      // Z195: Always clear auditLoading cleanly and avoid leaving "(…)" stuck on scope chips.
      if (seq === auditSeqRef.current) {
        setAuditMeta({
          scope: targetScope,
          limit: targetLimit,
          offset: 0,
          returnedCount: 0,
          totalInScope: 0,
          hasMore: false,
          activeBrandCount: 0,
          workspaceCount: 0,
        });
      }
    } finally {
      if (seq === auditSeqRef.current) setAuditLoading(false);
    }
  }, [activeBrand?.id, auditScope, auditLimit]);

  const loadAll = useCallback(async (manual = false, silent = false) => {
    const brandId = activeBrand?.id;
    if (!brandId) {
      if (manual) {
        setError("Select or load an active brand before refreshing activities.");
      }
      return;
    }
    const reqSeq = ++loadSeqRef.current;
    const isInitialForBrand = loadedBrandRef.current !== brandId;
    if (manual) {
      setRefreshing(true);
      setLoading(true);
      setBanner("");
      setError("");
    } else if (!silent && isInitialForBrand) {
      setLoading(true);
    }
    try {
      const auditUrl =
        auditScopeRef.current === "tenant"
          ? `/audit-logs?scope=tenant&brandId=${brandId}&limit=${auditLimitRef.current}`
          : `/audit-logs?brandId=${brandId}&limit=${auditLimitRef.current}`;
      const [actRes, appRes, skillRes, propRes, agentRes, auditRes] = await Promise.all([
        apiRequest<{
          activities: ActivityWorkflow[];
          activityEvents?: any[];
          meta?: { total: number; limit: number; offset: number; hasMore: boolean };
        }>(`/activities?brandId=${brandId}&limit=50&offset=0`),
        apiRequest<{ approvals: ApprovalItem[] }>(`/approvals?brandId=${brandId}`),
        apiRequest<{ skills: SkillItem[] }>(`/skills?brandId=${brandId}`),
        apiRequest<{ proposals: ProposalItem[] }>(`/learning/proposals?brandId=${brandId}`),
        apiRequest<{ agents: any[] }>("/agents"),
        apiRequest<{
          auditLogs: any[];
          meta?: {
            scope: string;
            limit: number;
            returnedCount: number;
            totalInScope: number;
            activeBrandCount: number | null;
            workspaceCount: number | null;
          };
        }>(auditUrl),
      ]);
      if (reqSeq !== loadSeqRef.current) return;
      const nextApprovals = appRes.approvals || [];
      const nextActivities = actRes.activities || [];
      setActivities(nextActivities);
      setActivitiesMeta({
        total: actRes.meta?.total ?? nextActivities.length,
        limit: actRes.meta?.limit ?? 50,
        offset: nextActivities.length,
        hasMore: Boolean(actRes.meta?.hasMore),
      });
      setStandaloneEvents(actRes.activityEvents || []);
      setApprovals(nextApprovals);
      setBrandPendingApprovals(
        brandId,
        nextApprovals.filter((a) => a.status === "PENDING").length
      );
      loadedBrandRef.current = brandId;
      setSkills(skillRes.skills || []);
      if (skillRes.skills?.length) {
        setSelectedSkillId((prev) =>
          skillRes.skills.some((s) => s.id === prev) ? prev : skillRes.skills[0].id
        );
      }
      setProposals(propRes.proposals || []);
      setAgents(agentRes.agents || []);
      if (auditScopeRef.current === (auditRes.meta?.scope || auditScopeRef.current)) {
        auditSeqRef.current += 1;
        setAuditLogs(auditRes.auditLogs || []);
        if (auditRes.meta) setAuditMeta(auditRes.meta);
        setAuditLoading(false);
      }
      if (manual) {
        await refreshWorkspace().catch(() => {});
        setBanner(`Activities and approvals refreshed at ${new Date().toLocaleTimeString()}.`);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load Agency Activities.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeBrand?.id, refreshWorkspace, setBrandPendingApprovals]);

  useEffect(() => {
    loadAll(false, false);
  }, [loadAll]);

  useEffect(() => {
    // Z215: Reset skill selector when switching brands so stale cross-brand skill IDs never persist.
    setSelectedSkillId("");
    setAuditMeta(null);
  }, [activeBrand?.id]);

  useEffect(() => {
    loadAuditLogs(auditScope, auditLimit);
  }, [auditScope, auditLimit, loadAuditLogs]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(""), 6500);
    return () => clearTimeout(t);
  }, [banner]);

  // Z219: Auto-refresh Activities every 4s while any workflow is CREATED/READY/RUNNING, and notify on completion.
  const prevActiveWfRef = useRef<Record<string, { title: string; status: string }>>({});
  const hasActiveWorkflows = activities.some((a) => ["CREATED", "READY", "RUNNING"].includes(a.status));

  useEffect(() => {
    const prevMap = prevActiveWfRef.current;
    const completedTransitions: string[] = [];
    const nextActiveMap: Record<string, { title: string; status: string }> = {};
    for (const act of activities) {
      if (["CREATED", "READY", "RUNNING"].includes(act.status)) {
        nextActiveMap[act.id] = { title: act.title, status: act.status };
      } else if (prevMap[act.id]) {
        completedTransitions.push(`"${act.title}" moved to ${act.status.replace(/_/g, " ")}.`);
      }
    }
    prevActiveWfRef.current = nextActiveMap;
    if (completedTransitions.length > 0) {
      setBanner(`Workflow update: ${completedTransitions.join(" ")}`);
      refreshWorkspace().catch(() => {});
    }
  }, [activities, refreshWorkspace]);

  useEffect(() => {
    if (!hasActiveWorkflows || !activeBrand?.id) return;
    const timer = setInterval(() => {
      loadAll(false, true);
    }, 4000);
    return () => clearInterval(timer);
  }, [hasActiveWorkflows, activeBrand?.id, loadAll]);

  async function handleApprovalDecision(e: React.FormEvent) {
    e.preventDefault();
    if (!decisionModal || deciding) return;
    setDeciding(true);
    setBanner("");
    setError("");
    const targetId = decisionModal.approval.id;
    const chosenDecision = decisionModal.decision;
    const chosenTitle = decisionModal.approval.title;
    const chosenVer = decisionModal.approval.objectVersion;
    const brandId = activeBrand?.id || "";
    try {
      const res = await apiRequest<{
        approval?: {
          chainDispatched?: boolean;
          chainSkippedReason?: string | null;
          chainWorkflowIntent?: string | null;
        };
      }>(`/approvals/${targetId}/decision`, {
        method: "POST",
        body: {
          decision: chosenDecision,
          comments: decisionComment,
          advanceChain: chosenDecision === "APPROVED" ? singleAdvanceChain : false,
          ...(chosenDecision === "APPROVED" && ackVisualWarnings ? { acknowledgeVisualWarnings: true } : {}),
        },
      });
      setApprovals((prev) =>
        prev.map((a) => (a.id === targetId ? { ...a, status: chosenDecision } : a))
      );
      if (brandId) adjustPendingApprovals(brandId, -1);
      const chainNote =
        chosenDecision === "APPROVED"
          ? res?.approval?.chainDispatched
            ? ` Next stage dispatched (${res.approval.chainWorkflowIntent || "workflow"}).`
            : res?.approval?.chainSkippedReason === "CAMPAIGN_ALREADY_EXISTS"
            ? " Skipped duplicate campaign workflow."
            : res?.approval?.chainSkippedReason === "CONTENT_PLAN_ALREADY_EXISTS"
            ? " Skipped duplicate content plan workflow."
            : " No downstream workflow spawned (chain auto-advance off)."
          : "";
      setBanner(`Decision "${chosenDecision}" recorded for ${chosenTitle} v${chosenVer}.${chainNote}`);
      setDecisionModal(null);
      setDecisionComment("");
      setSingleAdvanceChain(false);
      setAckVisualWarnings(false);
      loadAll(false, true);
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setBanner("");
      setError(err?.message || "Approval decision failed.");
      setDecisionModal(null);
      setDecisionComment("");
      setAckVisualWarnings(false);
      loadAll(false, true);
      refreshWorkspace().catch(() => {});
    } finally {
      setDeciding(false);
    }
  }

  async function withdrawApproval(approvalId: string) {
    if (withdrawingRef.current[approvalId]) return;
    withdrawingRef.current[approvalId] = true;
    setWithdrawingId(approvalId);
    setError("");
    setBanner("Dismissing pending approval...");
    const brandId = activeBrand?.id || "";
    const targetApp = approvals.find((a) => a.id === approvalId);
    // Immediate optimistic flip so the first click visibly responds right away.
    setApprovals((prev) =>
      prev.map((a) => (a.id === approvalId ? { ...a, status: "WITHDRAWN" } : a))
    );
    try {
      await apiRequest(`/approvals/${approvalId}`, { method: "DELETE" });
      if (brandId) adjustPendingApprovals(brandId, -1);
      setBanner(
        targetApp?.objectType === "STRATEGY"
          ? `Dismissed "${targetApp.title}" — strategy reverted to DRAFT for editing or resubmission.`
          : "Pending approval dismissed."
      );
      setWithdrawingId(null);
      loadAll(false, true).catch(() => {});
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      if (targetApp) {
        setApprovals((prev) =>
          prev.map((a) => (a.id === approvalId ? targetApp : a))
        );
      }
      setBanner("");
      setError(err?.message || "Could not dismiss approval.");
    } finally {
      delete withdrawingRef.current[approvalId];
      setWithdrawingId((curr) => (curr === approvalId ? null : curr));
    }
  }

  async function retryWorkflow(id: string) {
    if (retryingId) return;
    setRetryingId(id);
    setError("");
    try {
      await apiRequest(`/activities/${id}/retry`, { method: "POST" });
      setBanner("Workflow retry queued safely without duplicating completed steps.");
      setTimeout(loadAll, 2500);
    } catch (err: any) {
      setError(err?.message || "Retry failed.");
    } finally {
      setRetryingId(null);
    }
  }

  async function cancelWorkflow(id: string) {
    setError("");
    const seq = ++bannerSeqRef.current;
    const target = activities.find((a) => a.id === id);
    const rootId = (target as any)?.rootObjectId;
    // Z89: Immediately update workflow header/status to CANCELLED before waiting for refetch
    setActivities((prev) =>
      prev.map((act) => {
        const isSibling =
          Boolean(rootId) &&
          (act as any).rootObjectId === rootId &&
          ["CREATED", "READY", "RUNNING", "WAITING_FOR_USER", "BLOCKED"].includes(act.status);
        if (act.id === id || isSibling) {
          return {
            ...act,
            status: "CANCELLED",
            isPaused: false,
            pauseReason: "Cancelled by user.",
            currentStep: "Cancelled by user",
            nextAction: undefined,
          };
        }
        return act;
      })
    );
    try {
      const res = await apiRequest<{ activity?: Partial<ActivityWorkflow> }>(`/activities/${id}/cancel`, {
        method: "POST",
      });
      if (res?.activity) {
        setActivities((prev) =>
          prev.map((act) => (act.id === id ? { ...act, ...res.activity, status: "CANCELLED" } : act))
        );
      }
      if (bannerSeqRef.current === seq) setBanner("Workflow chain cancelled.");
      await loadAll(false, true);
    } catch (err: any) {
      setError(err?.message || "Cancel failed.");
      await loadAll(false, true);
    }
  }

  async function pauseWorkflow(id: string) {
    setError("");
    const seq = ++bannerSeqRef.current;
    const reason = "Paused by user.";
    setBanner("Pausing workflow chain...");
    setActivities((prev) =>
      prev.map((act) =>
        act.id === id
          ? {
              ...act,
              isPaused: true,
              pauseReason: reason,
              status: act.status === "RUNNING" ? "RUNNING" : "WAITING_FOR_USER",
            }
          : act
      )
    );
    try {
      const res = await apiRequest<{ activity?: Partial<ActivityWorkflow> }>(`/activities/${id}/pause`, {
        method: "POST",
        body: { reason },
      });
      if (res?.activity) {
        setActivities((prev) =>
          prev.map((act) => (act.id === id ? { ...act, ...res.activity, isPaused: true } : act))
        );
      }
      if (bannerSeqRef.current === seq) setBanner("Workflow chain paused cleanly.");
      await loadAll(false, true);
    } catch (err: any) {
      if (bannerSeqRef.current === seq) setBanner("");
      setError(err?.message || "Pause failed.");
      await loadAll(false, true);
    }
  }

  async function resumeWorkflow(id: string, explicitChannels?: string[]) {
    setError("");
    const seq = ++bannerSeqRef.current;
    setBanner("Resuming workflow chain...");
    setActivities((prev) =>
      prev.map((act) =>
        act.id === id
          ? {
              ...act,
              isPaused: false,
              pauseReason: undefined,
              status: "READY",
            }
          : act
      )
    );
    try {
      const res = await apiRequest<{ activity?: Partial<ActivityWorkflow> }>(`/activities/${id}/resume`, {
        method: "POST",
        body: explicitChannels?.length ? { channels: explicitChannels } : {},
      });
      if (res?.activity) {
        setActivities((prev) =>
          prev.map((act) =>
            act.id === id ? { ...act, ...res.activity, isPaused: false, pauseReason: undefined } : act
          )
        );
      }
      if (bannerSeqRef.current === seq) setBanner("Workflow resumed and queued for execution.");
      setTimeout(() => loadAll(false, true), 1200);
      await loadAll(false, true);
    } catch (err: any) {
      if (bannerSeqRef.current === seq) setBanner("");
      setError(err?.message || "Resume failed.");
      await loadAll(false, true);
    }
  }

  async function runBatchApprovalDecision(decision: "APPROVED" | "REJECTED" | "WITHDRAWN") {
    if (selectedApprovalIds.length === 0 || batchBusy) return;
    setBatchBusy(true);
    setError("");
    setBatchResults([]);
    const seq = ++bannerSeqRef.current;
    setBanner(`Processing ${selectedApprovalIds.length} selected approval(s) (${decision})...`);
    try {
      const res = await apiRequest<{
        results: Array<{
          approvalId: string;
          title: string;
          status: "OK" | "ERROR";
          decision?: string;
          error?: string;
          chainDispatched?: boolean;
          chainSkippedReason?: string | null;
          chainWorkflowIntent?: string | null;
        }>;
        succeededCount: number;
        failedCount: number;
        dispatchedCount?: number;
      }>("/approvals/batch-decision", {
        method: "POST",
        body: {
          approvalIds: selectedApprovalIds,
          decision,
          comments: batchComment.trim() || undefined,
          advanceChain: decision === "APPROVED" ? batchAdvanceChain : false,
        },
      });
      const okMap = new Map<string, string>();
      for (const r of res.results || []) {
        if (r.status === "OK") okMap.set(r.approvalId, r.decision || decision);
      }
      if (okMap.size > 0) {
        setApprovals((prev) =>
          prev.map((a) => (okMap.has(a.id) ? { ...a, status: okMap.get(a.id) as any } : a))
        );
        if (activeBrand?.id) adjustPendingApprovals(activeBrand.id, -okMap.size);
      }
      setBatchResults(res.results || []);
      setSelectedApprovalIds([]);
      setBatchComment("");
      const verbLower = decision === "APPROVED" ? "approved" : decision === "WITHDRAWN" ? "dismissed" : "rejected";
      const failLabel = decision === "APPROVED" ? "held" : "failed";
      const failedItems = (res.results || []).filter((r) => r.status === "ERROR");
      const failSummary = failedItems.length
        ? `: ${failedItems.map((r) => `"${r.title}" — ${r.error || "blocked"}`).join("; ")}`
        : "";
      const dispNote =
        decision === "APPROVED" && failedItems.length === 0
          ? ` (${res.dispatchedCount ?? 0} downstream workflow(s) dispatched${batchAdvanceChain ? "" : ", chain auto-advance off"})`
          : "";
      if (bannerSeqRef.current === seq) {
        const msg = `${res.succeededCount} ${verbLower}, ${res.failedCount} ${failLabel}${failSummary}${dispNote}.`;
        if (failedItems.length > 0 && res.succeededCount === 0) {
          setBanner("");
          setError(msg);
        } else {
          setError("");
          setBanner(msg);
        }
      }
      // Z132: Unlock batch buttons immediately after decision commits; refresh asynchronously.
      loadAll(false, true).catch(() => {});
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Batch approval decision failed.");
    } finally {
      setBatchBusy(false);
    }
  }

  async function triggerSchedulerNow() {
    if (runningScheduler) return;
    setRunningScheduler(true);
    setError("");
    try {
      const res = await apiRequest<{
        timedOut?: boolean;
        message?: string;
        reconciliation?: { recoveredCount?: number };
      }>("/tenant/scheduler/run", {
        method: "POST",
        timeoutMs: 30000,
        body: { respectQuietHours: false },
      });
      const rec = res?.reconciliation?.recoveredCount ?? 0;
      setBanner(
        res?.message ||
          `Scheduled checks and reconciliation finished (${rec} missing stage(s) recovered).`
      );
      // Z119 / Z125: Re-enable Run Scheduled Checks button immediately once POST completes; refresh in background.
      loadAll(false, true).catch(() => {});
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Could not run scheduled checks (request timed out or failed).");
    } finally {
      setRunningScheduler(false);
    }
  }

  async function createProposal() {
    if (!selectedSkillId || !activeBrand || proposing) return;
    setProposing(true);
    setError("");
    try {
      await apiRequest("/learning/proposals", {
        method: "POST",
        body: { skillId: selectedSkillId, brandId: activeBrand.id, scope: "BRAND" },
      });
      setBanner("Generated brand-scoped skill improvement proposal.");
      await loadAll();
    } catch (err: any) {
      setError(err?.message || "Could not create proposal.");
    } finally {
      setProposing(false);
    }
  }

  async function evaluateSkillProposal(proposalId: string) {
    if (evaluatingId) return;
    setEvaluatingId(proposalId);
    setError("");
    setBanner("Running fixture evaluation against baseline...");
    try {
      const res = await apiRequest<{ proposal: ProposalItem }>(`/learning/proposals/${proposalId}/evaluate`, { method: "POST" });
      if (res.proposal) {
        setProposals((prev) => prev.map((p) => (p.id === proposalId ? res.proposal : p)));
      }
      if (res.proposal?.status === "READY_FOR_APPROVAL" && activeBrand?.id) {
        adjustPendingApprovals(activeBrand.id, 1);
      }
      setBanner("Evaluated candidate against regression fixtures and baseline.");
      loadAll(false, true);
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Evaluation failed.");
    } finally {
      setEvaluatingId(null);
    }
  }

  async function activateSkillProposal(proposalId: string) {
    if (activatingId) return;
    setActivatingId(proposalId);
    setError("");
    try {
      const res = await apiRequest<{ skill: SkillItem }>(`/learning/proposals/${proposalId}/approve`, { method: "POST" });
      if (res.skill) {
        setSkills((prev) => prev.map((s) => (s.id === res.skill.id ? res.skill : s)));
      }
      setProposals((prev) =>
        prev.map((p) =>
          p.id === proposalId ? { ...p, status: "ACTIVATED", skill: res.skill || p.skill } : p
        )
      );
      setBanner("Candidate skill version approved and activated.");
      setError("");
      loadAll(false, true);
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setBanner("");
      setError(err?.message || "Activation failed.");
    } finally {
      setActivatingId(null);
    }
  }

  async function rollbackSkill(skillId: string, targetVersion: number) {
    const key = `${skillId}:${targetVersion}`;
    if (rollingBackKey) return;
    setRollingBackKey(key);
    setError("");
    try {
      const res = await apiRequest<{ skill: SkillItem }>(`/learning/skills/${skillId}/rollback`, {
        method: "POST",
        body: { targetVersion },
      });
      if (res.skill) {
        setSkills((prev) => prev.map((s) => (s.id === res.skill.id ? res.skill : s)));
      }
      setProposals((prev) =>
        prev.map((p) =>
          p.skill?.id === skillId && p.status === "ACTIVATED" && p.candidateVersion > targetVersion
            ? { ...p, status: "ROLLED_BACK", skill: res.skill || p.skill }
            : p
        )
      );
      setBanner(`Rolled back skill to v${targetVersion}.`);
      setError("");
      loadAll(false, true);
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setBanner("");
      setError(err?.message || "Rollback failed.");
    } finally {
      setRollingBackKey(null);
    }
  }

  async function withdrawSkillProposal(proposalId: string) {
    if (removingProposalRef.current[proposalId]) return;
    removingProposalRef.current[proposalId] = true;
    setRemovingProposalIds((prev) => ({ ...prev, [proposalId]: true }));
    setError("");
    try {
      await apiRequest(`/learning/proposals/${proposalId}`, { method: "DELETE" });
      loadSeqRef.current += 1;
      setProposals((prev) => prev.filter((p) => p.id !== proposalId));
      setBanner("Skill improvement proposal removed.");
      setError("");
      loadAll(false, true);
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setBanner("");
      setError(err?.message || "Failed to remove proposal.");
    } finally {
      delete removingProposalRef.current[proposalId];
      setRemovingProposalIds((prev) => {
        const next = { ...prev };
        delete next[proposalId];
        return next;
      });
    }
  }

  const filteredActivities = activities.filter((a) => {
    if (filter === "ALL") return true;
    if (filter === "IN_PROGRESS") return ["CREATED", "READY", "RUNNING"].includes(a.status);
    if (filter === "WAITING") return a.status === "WAITING_FOR_USER";
    if (filter === "COMPLETED") return a.status === "COMPLETED";
    if (filter === "FAILED") return ["FAILED", "BLOCKED", "CANCELLED"].includes(a.status);
    return true;
  });

  const pendingApprovalsCount = approvals.filter((a) => a.status === "PENDING").length;

  return (
    <AppShell
      title="Agency Activities & Governance"
      subtitle="Monitor specialist agent workflows, decide version-bound approvals, and govern skill improvements."
      actions={
        <div className="flex items-center gap-2 flex-wrap">
          {hasActiveWorkflows && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
              <RefreshCw className="h-3 w-3 animate-spin" />
              Auto-refreshing active workflows
            </span>
          )}
          {["OWNER", "ADMIN", "OPERATOR"].includes(currentUser?.role || "") && (
            <button
              type="button"
              onClick={triggerSchedulerNow}
              disabled={runningScheduler || !activeBrand?.id}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-xs font-semibold text-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {runningScheduler ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {runningScheduler ? "Running checks..." : "Run Scheduled Checks"}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              loadAll(true);
            }}
            disabled={refreshing || !activeBrand?.id}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      }
    >
      <div className="flex flex-wrap gap-2 mb-5 border-b border-slate-200 pb-3">
        {[
          { id: "activities", label: loading || (activeBrand && loadedBrandRef.current !== activeBrand.id) ? "Activities" : `Activities (${activities.length})`, icon: Activity },
          { id: "approvals", label: loading || (activeBrand && loadedBrandRef.current !== activeBrand.id) ? "Approvals Queue" : `Approvals Queue (${pendingApprovalsCount} pending)`, icon: ShieldCheck },
          { id: "learning", label: loading || (activeBrand && loadedBrandRef.current !== activeBrand.id) ? "Learning & Skills" : `Learning & Skills (${skills.length})`, icon: Cpu },
          { id: "audit", label: "Audit Trail", icon: History },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => {
                bannerSeqRef.current += 1;
                setBanner("");
                setError("");
                setBatchResults([]);
                setTab(t.id as any);
                if (t.id === "approvals") {
                  loadAll(false, true);
                  refreshWorkspace().catch(() => {});
                } else if (t.id === "audit") {
                  loadAuditLogs(auditScope);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === t.id
                  ? "bg-indigo-600 text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {banner && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {banner}
        </div>
      )}
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading || (activeBrand && loadedBrandRef.current !== activeBrand.id) ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-indigo-600" />
          Loading activity center...
        </div>
      ) : tab === "activities" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              ["ALL", "All"],
              ["IN_PROGRESS", "In Progress"],
              ["WAITING", "Waiting for Me"],
              ["COMPLETED", "Completed"],
              ["FAILED", "Failed / Needs Attention"],
            ].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                  filter === key
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filteredActivities.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              No workflow activities match this filter.
            </div>
          ) : (
            filteredActivities.map((act) => (
              <div key={act.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="text-base font-bold text-slate-900">{act.title}</h3>
                      <StatusBadge status={act.isPaused ? "PAUSED" : act.status} />
                    </div>
                    {act.isPaused && act.pauseReason && (
                      <div className="mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                        Paused: {act.pauseReason}
                      </div>
                    )}
                    <p className="text-xs text-slate-500 mt-1">{act.objective}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {act.conversationId && (
                      <Link
                        href={`/conversation?conversationId=${act.conversationId}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                      >
                        Resume in Conversation <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                    {!isViewer && ["FAILED", "BLOCKED"].includes(act.status) && (
                      <button
                        onClick={() => retryWorkflow(act.id)}
                        disabled={retryingId === act.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {retryingId === act.id && <Loader2 className="h-3 w-3 animate-spin" />}
                        Retry Failed Step
                      </button>
                    )}
                    {!isViewer && ["CREATED", "READY", "RUNNING"].includes(act.status) && !act.isPaused && (
                      <button
                        onClick={() => pauseWorkflow(act.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-xs font-semibold cursor-pointer"
                      >
                        Pause Chain
                      </button>
                    )}
                    {!isViewer && (act.isPaused || (act.status === "WAITING_FOR_USER" && act.waitingDecision?.reason !== "MISSING_CHANNELS")) && (
                      <button
                        onClick={() => resumeWorkflow(act.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        Resume Chain
                      </button>
                    )}
                    {!isViewer && ["CREATED", "READY", "RUNNING", "WAITING_FOR_USER"].includes(act.status) && (
                      <button
                        onClick={() => cancelWorkflow(act.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>

                {act.waitingDecision?.reason === "MISSING_CHANNELS" && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-2">
                    <div className="font-bold text-amber-900">{act.waitingDecision.prompt}</div>
                    <div className="flex flex-wrap items-center gap-2">
                      {["LINKEDIN", "INSTAGRAM", "FACEBOOK", "X"].map((ch) => {
                        const selected = (channelSelectionByWf[act.id] || []).includes(ch);
                        return (
                          <button
                            key={ch}
                            type="button"
                            onClick={() =>
                              setChannelSelectionByWf((prev) => {
                                const cur = prev[act.id] || [];
                                return {
                                  ...prev,
                                  [act.id]: cur.includes(ch) ? cur.filter((c) => c !== ch) : [...cur, ch],
                                };
                              })
                            }
                            className={`px-2.5 py-1 rounded-lg font-semibold border cursor-pointer ${
                              selected ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-700 border-slate-300"
                            }`}
                          >
                            {ch}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => resumeWorkflow(act.id, channelSelectionByWf[act.id] || [])}
                        disabled={!(channelSelectionByWf[act.id] || []).length}
                        className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        Confirm Channels &amp; Resume
                      </button>
                    </div>
                  </div>
                )}

                {/* Progress bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>{act.currentStep || "Status"}</span>
                    <span className="font-semibold">{act.progressPct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-2 rounded-full bg-indigo-600 transition-all"
                      style={{ width: `${act.progressPct}%` }}
                    />
                  </div>
                </div>

                {/* Tasks */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {act.tasks.map((t) => (
                    <div
                      key={t.id}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800 inline-flex items-center gap-1">
                          <Bot className="h-3.5 w-3.5 text-indigo-600" />
                          Step {t.stepOrder}: {t.assignedCapability.replace(/_/g, " ")}
                        </span>
                        <StatusBadge status={t.status} />
                      </div>
                      <p className="text-slate-600 line-clamp-2">{t.objective}</p>
                      {t.errorMessage && (
                        <p className="text-rose-600 font-medium">{t.errorMessage}</p>
                      )}
                      {t.outputEnvelope && (
                        <div className="pt-1">
                          <button
                            onClick={() => setExpandedTaskId(expandedTaskId === t.id ? null : t.id)}
                            className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
                          >
                            {expandedTaskId === t.id ? "Hide Output Envelope" : `Inspect Output (${t.outputEnvelope.deliverable_type || "Envelope"})`}
                          </button>
                          {expandedTaskId === t.id && (
                            <div className="mt-2 p-2.5 rounded-lg bg-white border border-slate-200 space-y-1.5 text-[11px]">
                              <div className="font-semibold text-slate-800">{t.outputEnvelope.rationale}</div>
                              {Array.isArray(t.outputEnvelope.quality_checks) && t.outputEnvelope.quality_checks.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {t.outputEnvelope.quality_checks.map((qc: any, idx: number) => (
                                    <span key={idx} className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      {qc.check}: {qc.status}
                                    </span>
                                  ))}
                                </div>
                              )}
                              <pre className="max-h-40 overflow-auto p-2 rounded bg-slate-50 border border-slate-100 text-[10px] text-slate-700">
                                {JSON.stringify(t.outputEnvelope.deliverable, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
            <div className="pt-1 text-center space-y-1.5">
              <div className="text-[11px] text-slate-500">
                Showing {activities.length} of {Math.max(activitiesMeta.total, activities.length)} workflow(s)
              </div>
              {activitiesMeta.hasMore && (
                <button
                  type="button"
                  disabled={loadingMoreActivities || !activeBrand?.id}
                  onClick={async () => {
                    if (loadingMoreActivities || !activeBrand?.id) return;
                    setLoadingMoreActivities(true);
                    try {
                      const res = await apiRequest<{
                        activities: ActivityWorkflow[];
                        meta?: { total: number; limit: number; offset: number; hasMore: boolean };
                      }>(`/activities?brandId=${activeBrand.id}&limit=50&offset=${activitiesMeta.offset}`);
                      const next = res.activities || [];
                      setActivities((prev) => {
                        const seen = new Set(prev.map((a) => a.id));
                        return [...prev, ...next.filter((a) => !seen.has(a.id))];
                      });
                      setActivitiesMeta({
                        total: res.meta?.total ?? activitiesMeta.total,
                        limit: res.meta?.limit ?? 50,
                        offset: activitiesMeta.offset + next.length,
                        hasMore: Boolean(res.meta?.hasMore),
                      });
                    } finally {
                      setLoadingMoreActivities(false);
                    }
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-indigo-600 disabled:opacity-50 cursor-pointer"
                >
                  {loadingMoreActivities
                    ? "Loading more..."
                    : `Load More Activities (${Math.max(0, activitiesMeta.total - activities.length)} remaining)`}
                </button>
              )}
            </div>
        </div>
      ) : tab === "approvals" ? (
        <div className="space-y-3">
          {canDecideApprovals && pendingApprovalsCount > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={
                    pendingApprovalsCount > 0 &&
                    approvals.filter((a) => a.status === "PENDING").every((a) => selectedApprovalIds.includes(a.id))
                  }
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedApprovalIds(approvals.filter((a) => a.status === "PENDING").map((a) => a.id));
                    } else {
                      setSelectedApprovalIds([]);
                    }
                  }}
                  className="rounded border-slate-300 text-indigo-600"
                />
                Select all pending ({selectedApprovalIds.length}/{pendingApprovalsCount})
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer mr-1">
                  <input
                    type="checkbox"
                    checked={batchAdvanceChain}
                    onChange={(e) => setBatchAdvanceChain(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  Advance workflow chain after approve
                </label>
                <input
                  type="text"
                  value={batchComment}
                  onChange={(e) => setBatchComment(e.target.value)}
                  placeholder="Optional batch note..."
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs w-48"
                />
                <button
                  type="button"
                  disabled={selectedApprovalIds.length === 0 || batchBusy}
                  onClick={() => runBatchApprovalDecision("APPROVED")}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {batchBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Batch Approve ({selectedApprovalIds.length})
                </button>
                <button
                  type="button"
                  disabled={selectedApprovalIds.length === 0 || batchBusy}
                  onClick={() => runBatchApprovalDecision("WITHDRAWN")}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Batch Dismiss
                </button>
                <button
                  type="button"
                  disabled={selectedApprovalIds.length === 0 || batchBusy}
                  onClick={() => runBatchApprovalDecision("REJECTED")}
                  className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Batch Reject
                </button>
              </div>
            </div>
          )}
          {batchResults.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1 text-xs">
              <div className="font-bold text-slate-800">Batch Decision Results</div>
              {batchResults.map((r) => (
                <div key={r.approvalId} className="flex items-center justify-between gap-2">
                  <span className="truncate text-slate-700">{r.title}</span>
                  <span className={r.status === "OK" ? "text-emerald-700 font-semibold" : "text-rose-700 font-semibold"}>
                    {r.status === "OK"
                      ? `OK (${r.decision})${
                          r.chainDispatched
                            ? ` · dispatched ${r.chainWorkflowIntent || "next stage"}`
                            : r.decision === "APPROVED"
                            ? r.chainSkippedReason === "CAMPAIGN_ALREADY_EXISTS"
                              ? " · skipped duplicate campaign"
                              : r.chainSkippedReason === "CONTENT_PLAN_ALREADY_EXISTS"
                              ? " · skipped duplicate content plan"
                              : " · no downstream stage spawned"
                            : ""
                        }`
                      : `ERROR: ${r.error}`}
                  </span>
                </div>
              ))}
            </div>
          )}
          {approvals.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              No approval requests yet for {activeBrand?.name}.
            </div>
          ) : (
            approvals.map((app) => (
              <div
                key={app.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  {canDecideApprovals && app.status === "PENDING" && (
                    <input
                      type="checkbox"
                      aria-label={`Select approval ${app.title}`}
                      checked={selectedApprovalIds.includes(app.id)}
                      onChange={(e) =>
                        setSelectedApprovalIds((prev) =>
                          e.target.checked ? [...prev, app.id] : prev.filter((id) => id !== app.id)
                        )
                      }
                      className="mt-1 rounded border-slate-300 text-indigo-600 cursor-pointer"
                    />
                  )}
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-slate-900">{app.title}</span>
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        {app.objectType} v{app.objectVersion}
                      </span>
                      {app.status === "WITHDRAWN" ? (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 border border-slate-300 text-slate-600 font-semibold">
                          {String((app as any).policy || "").startsWith("SUPERSEDED_BY_V")
                            ? `Superseded by ${String((app as any).policy).replace("SUPERSEDED_BY_V", "v")}`
                            : "Withdrawn"}
                        </span>
                      ) : (
                        <StatusBadge status={app.status} />
                      )}
                      {String((app as any).policy || "").startsWith("AUTO_APPROVED_") && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-semibold">
                          Auto-approved ({String((app as any).policy).replace("AUTO_APPROVED_", "")})
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600">{app.summary}</p>
                    {app.status === "WITHDRAWN" && (
                      <div className="text-[11px] text-slate-500">
                        {String((app as any).policy || "").startsWith("SUPERSEDED_BY_V")
                          ? `Automatically withdrawn when ${String((app as any).policy).replace("SUPERSEDED_BY_V", "v")} replaced this pending review.`
                          : "Withdrawn from pending review before a final decision was recorded."}
                      </div>
                    )}
                    {app.decisions?.length > 0 && (
                      <div className="text-xs text-slate-500">
                        Decision note: {app.decisions[0].comments || "No comments"}
                      </div>
                    )}
                  </div>
                </div>

                {canDecideApprovals && app.status === "PENDING" && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => setDecisionModal({ approval: app, decision: "APPROVED" })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button
                      onClick={() =>
                        setDecisionModal({ approval: app, decision: "CHANGES_REQUESTED" })
                      }
                      className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-semibold cursor-pointer"
                    >
                      Request Changes
                    </button>
                    <button
                      onClick={() => setDecisionModal({ approval: app, decision: "REJECTED" })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => withdrawApproval(app.id)}
                      disabled={withdrawingId === app.id}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      title="Withdraw stale or duplicate pending approval"
                    >
                      {withdrawingId === app.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}{" "}
                      {withdrawingId === app.id ? "Dismissing..." : "Dismiss"}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      ) : tab === "learning" ? (
        <div className="space-y-6">
          {/* Propose Skill Improvement */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Governed Skill Improvement & Versioning
              </h2>
              <p className="text-xs text-slate-500">
                Generate candidate improvements from brand feedback, run fixture evaluations against
                baselines, require approval, and rollback anytime.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={selectedSkillId}
                onChange={(e) => setSelectedSkillId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium"
              >
                {skills.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (active v{s.activeVersionNumber})
                  </option>
                ))}
              </select>
              <button
                onClick={createProposal}
                disabled={proposing || !selectedSkillId}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {proposing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                {proposing ? "Generating..." : "Propose Improvement"}
              </button>
            </div>
          </div>

          {/* Proposals */}
          {proposals.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Improvement Proposals
              </h3>
              {proposals.map((p) => (
                <div
                  key={p.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{p.title}</span>
                      <span className="text-xs text-slate-500">
                        ({p.skill.name} • v{p.baseVersion} → v{p.candidateVersion})
                      </span>
                      <StatusBadge status={p.status} />
                    </div>
                    <div className="flex gap-2">
                      {p.status === "PROPOSED" && (
                        <button
                          onClick={() => evaluateSkillProposal(p.id)}
                          disabled={evaluatingId === p.id}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {evaluatingId === p.id && <Loader2 className="h-3 w-3 animate-spin" />}
                          {evaluatingId === p.id ? "Evaluating fixtures..." : "Run Fixture Evaluation"}
                        </button>
                      )}
                      {p.status === "READY_FOR_APPROVAL" && (
                        <button
                          onClick={() => activateSkillProposal(p.id)}
                          disabled={activatingId === p.id}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {activatingId === p.id && <Loader2 className="h-3 w-3 animate-spin" />}
                          Approve & Activate v{p.candidateVersion}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => withdrawSkillProposal(p.id)}
                        disabled={Boolean(removingProposalIds[p.id])}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        title={p.status === "ACTIVATED" ? "Delete proposal record (keeps active skill version)" : "Withdraw or remove proposal"}
                      >
                        {removingProposalIds[p.id] ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Trash2 className="h-3 w-3" />
                        )}{" "}
                        {removingProposalIds[p.id] ? "Removing..." : "Remove"}
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600">{p.gapSummary}</p>
                  {p.evaluationSummary && (
                    <div className="text-xs p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
                      <div>
                        Evaluation Score:{" "}
                        <strong>{Math.round(p.evaluationSummary.candidateScore * 100)}%</strong> vs
                        Baseline <strong>{Math.round(p.evaluationSummary.baselineScore * 100)}%</strong>{" "}
                        ({p.evaluationSummary.passed ? "PASSED" : "FAILED"})
                      </div>
                      {Array.isArray(p.evaluationRuns?.[0]?.fixtureResults) && p.evaluationRuns![0].fixtureResults.length > 0 && (
                        <div className="bg-white rounded-lg border border-emerald-200 overflow-hidden">
                          <table className="w-full text-left text-[11px]">
                            <thead className="bg-emerald-50/70 text-emerald-800">
                              <tr>
                                <th className="px-2.5 py-1.5">Regression Fixture</th>
                                <th className="px-2.5 py-1.5">Baseline</th>
                                <th className="px-2.5 py-1.5">Candidate</th>
                                <th className="px-2.5 py-1.5">Result</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                              {p.evaluationRuns![0].fixtureResults.map((fr: any, idx: number) => {
                                const baseVal = fr.baselineScore ?? p.evaluationRuns?.[0]?.baselineScore;
                                const candVal = fr.candidateScore ?? fr.score;
                                return (
                                  <tr key={idx}>
                                    <td className="px-2.5 py-1.5 font-medium">{fr.fixtureName || fr.name || fr.fixtureId}</td>
                                    <td className="px-2.5 py-1.5">{typeof baseVal === "number" ? `${Math.round(baseVal * 100)}%` : "—"}</td>
                                    <td className="px-2.5 py-1.5 font-semibold">{typeof candVal === "number" ? `${Math.round(candVal * 100)}%` : "—"}</td>
                                    <td className="px-2.5 py-1.5">{fr.passed ? "PASS" : "FAIL"}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Skills & Rollback Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 font-semibold text-sm text-slate-800">
              {loading
                ? "Active Specialist Agents & Reusable Skills"
                : `Active Specialist Agents (${agents.length}) & Reusable Skills (${skills.length})`}
            </div>
            <div className="divide-y divide-slate-100">
              {skills.map((s) => (
                <div key={s.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{s.name}</span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold">
                        Active v{s.activeVersionNumber}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{s.description}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {s.versions.map((v) => {
                      // Z174: Restore/Rollback is offered ONLY for previously approved/activated versions (or seeded v1 baseline).
                      const canRestoreVersion =
                        v.status === "ACTIVE" ||
                        Boolean(v.activatedAt) ||
                        (v.version === 1 && Boolean(v.evalDetails?.seededBaseline));
                      return (
                      <div key={v.id} className="flex items-center gap-1">
                      <span
                        className={`text-[11px] px-2 py-1 rounded border ${
                          v.version === s.activeVersionNumber
                            ? "bg-emerald-50 border-emerald-200 text-emerald-800 font-bold"
                            : "bg-slate-50 border-slate-200 text-slate-600"
                        }`}
                      >
                        v{v.version}
                        {v.evalDetails?.seededBaseline || (v.version === 1 && !v.evalDetails?.evaluatedAt)
                          ? " · Baseline"
                          : typeof v.evalScore === "number"
                            ? ` · ${Math.round(v.evalScore * 100)}%`
                            : ""}
                        {!canRestoreVersion && v.version !== s.activeVersionNumber
                          ? ` · ${v.status === "REJECTED" ? "Rejected" : v.status === "APPROVED" ? "Unactivated" : "Draft"}`
                          : ""}
                      </span>
                        {v.version !== s.activeVersionNumber && canRestoreVersion && (
                          <button
                            onClick={() => rollbackSkill(s.id, v.version)}
                            disabled={Boolean(rollingBackKey)}
                            className="inline-flex items-center gap-0.5 text-[11px] px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium disabled:opacity-50 cursor-pointer"
                            title={
                              v.version > s.activeVersionNumber
                                ? `Restore v${v.version}`
                                : `Rollback to v${v.version}`
                            }
                          >
                            {rollingBackKey === `${s.id}:${v.version}` ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <RotateCcw className="h-3 w-3" />
                            )}{" "}
                            {rollingBackKey === `${s.id}:${v.version}`
                              ? v.version > s.activeVersionNumber
                                ? "Restoring..."
                                : "Rolling back..."
                              : v.version > s.activeVersionNumber
                              ? "Restore"
                              : "Rollback"}
                          </button>
                        )}
                      </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-sm text-slate-800">
                Immutable Governance Audit Log
              </span>
              {auditMeta && (
                <span className="text-[11px] font-medium text-slate-500">
                  Showing {auditObjectFilter === "ALL" ? auditMeta.returnedCount : auditLogs.filter((l) => l.objectType === auditObjectFilter).length} of {auditMeta.totalInScope} event(s) in {auditMeta.scope === "tenant" ? "All Businesses & Brands" : "Active Brand Only"} (cap {auditMeta.limit})
                  {auditMeta.activeBrandCount !== null &&
                  auditMeta.workspaceCount !== null &&
                  auditMeta.activeBrandCount === auditMeta.workspaceCount
                    ? " · all workspace events currently belong to this brand"
                    : ""}
                </span>
              )}
            </div>
            {["OWNER", "ADMIN"].includes(currentUser?.role || "") && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    if (auditScope === "brand") return;
                    auditSeqRef.current += 1;
                    setAuditLogs([]);
                    setAuditMeta(null);
                    setAuditScope("brand");
                  }}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                    auditScope === "brand"
                      ? "bg-indigo-600 text-white"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Active Brand Only
                  {!auditLoading && auditMeta?.activeBrandCount !== null && auditMeta?.activeBrandCount !== undefined
                    ? ` (${auditMeta.activeBrandCount})`
                    : ""}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (auditScope === "tenant") return;
                    auditSeqRef.current += 1;
                    setAuditLogs([]);
                    setAuditMeta(null);
                    setAuditScope("tenant");
                  }}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                    auditScope === "tenant"
                      ? "bg-indigo-600 text-white"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  All Businesses & Brands
                  {!auditLoading && auditMeta?.workspaceCount !== null && auditMeta?.workspaceCount !== undefined
                    ? ` (${auditMeta.workspaceCount})`
                    : ""}
                </button>
                <select
                  aria-label="Audit log limit"
                  value={auditLimit}
                  onChange={(e) => {
                    auditSeqRef.current += 1;
                    setAuditLogs([]);
                    setAuditMeta(null);
                    setAuditLimit(Number(e.target.value));
                  }}
                  className="px-2 py-1 rounded-md bg-white border border-slate-200 text-slate-700 font-medium cursor-pointer"
                >
                  <option value={100}>Cap: 100</option>
                  <option value={200}>Cap: 200</option>
                  <option value={500}>Cap: 500</option>
                </select>
              </div>
            )}
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {auditLoading && auditLogs.length === 0 && standaloneEvents.length === 0 && (
              <div className="px-5 py-2.5 text-xs text-slate-500 flex items-center gap-1.5 bg-slate-50/70">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                Loading {auditScope === "tenant" ? "tenant-wide" : "brand"} audit logs...
              </div>
            )}
            {auditLogs.length > 0 && (
              <div className="px-5 py-2.5 bg-slate-50/70 border-b border-slate-100 flex flex-wrap gap-1.5">
                {(() => {
                  const counts = auditLogs.reduce<Record<string, number>>((acc, l) => {
                    const key = String(l.objectType || "OTHER").toUpperCase();
                    acc[key] = (acc[key] || 0) + 1;
                    return acc;
                  }, {});
                  const chips = [
                    { key: "ALL", label: `All (${auditLogs.length})` },
                    ...Object.entries(counts)
                      .sort((a, b) => b[1] - a[1])
                      .map(([key, count]) => ({ key, label: `${key} (${count})` })),
                  ];
                  return chips.map((chip) => (
                    <button
                      key={chip.key}
                      type="button"
                      onClick={() => setAuditObjectFilter(chip.key)}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border cursor-pointer ${
                        auditObjectFilter === chip.key
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {chip.label}
                    </button>
                  ));
                })()}
              </div>
            )}
            {auditScope === "brand" && standaloneEvents.length > 0 && (
              <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-200 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Active Brand Activity Events ({standaloneEvents.length})
                </div>
                <div className="space-y-1.5">
                  {standaloneEvents.map((ev: any) => (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-semibold text-slate-900">
                          {ev.title || ev.eventType || "Activity Event"}
                        </span>
                        {ev.summary && <span className="text-slate-600">{ev.summary}</span>}
                        {ev.status && <StatusBadge status={ev.status} />}
                      </div>
                      {ev.createdAt && (
                        <span className="text-[11px] text-slate-500 shrink-0">
                          {formatLocalTimestamp(ev.createdAt)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {auditLogs
              .filter((log) => auditObjectFilter === "ALL" || String(log.objectType || "OTHER").toUpperCase() === auditObjectFilter)
              .map((log) => (
              <div key={log.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span className="font-bold text-slate-900">{log.action}</span>
                  <span className="text-slate-500">
                    {log.objectType} {log.objectVersion ? `v${log.objectVersion}` : ""}
                  </span>
                  {log.details && typeof log.details === "object" && (
                    <span className="text-slate-400">
                      {log.details.name || log.details.email || (log.details.role ? `role: ${log.details.role}` : "")}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-slate-500 shrink-0">
                  <StatusBadge status={log.outcome} />
                  <span>{formatLocalTimestamp(log.createdAt)}</span>
                </div>
              </div>
            ))}
            {auditMeta?.hasMore && (
              <div className="px-5 py-3 text-center bg-slate-50">
                <button
                  type="button"
                  disabled={loadingMoreAudit || !activeBrand?.id}
                  onClick={async () => {
                    if (loadingMoreAudit || !activeBrand?.id) return;
                    setLoadingMoreAudit(true);
                    try {
                      const nextOffset = auditLogs.length;
                      const url =
                        auditScope === "tenant"
                          ? `/audit-logs?scope=tenant&brandId=${activeBrand.id}&limit=${auditLimit}&offset=${nextOffset}`
                          : `/audit-logs?brandId=${activeBrand.id}&limit=${auditLimit}&offset=${nextOffset}`;
                      const res = await apiRequest<{
                        auditLogs: any[];
                        meta?: any;
                      }>(url);
                      const nextRows = res.auditLogs || [];
                      let mergedCount = auditLogs.length;
                      setAuditLogs((prev) => {
                        const seen = new Set(prev.map((l) => l.id));
                        const merged = [...prev, ...nextRows.filter((r) => !seen.has(r.id))];
                        mergedCount = merged.length;
                        return merged;
                      });
                      if (res.meta) {
                        setAuditMeta({
                          ...res.meta,
                          returnedCount: mergedCount,
                        });
                      }
                    } finally {
                      setLoadingMoreAudit(false);
                    }
                  }}
                  className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-indigo-600 disabled:opacity-50 cursor-pointer"
                >
                  {loadingMoreAudit
                    ? "Loading more..."
                    : `Load More Audit Events (${Math.max(0, (auditMeta.totalInScope || 0) - auditLogs.length)} remaining)`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Approval Decision Modal */}
      {decisionModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <form
            onSubmit={handleApprovalDecision}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
              <h3 className="text-base font-bold text-slate-900">
                Confirm Decision: {decisionModal.decision.replace(/_/g, " ")}
              </h3>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-4">
            <p className="text-xs text-slate-600">
              Applies strictly to <strong>{decisionModal.approval.title}</strong> (v
              {decisionModal.approval.objectVersion}).
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Comments {decisionModal.decision !== "APPROVED" ? "(Required)" : "(Optional)"}
              </label>
              <textarea
                rows={3}
                required={decisionModal.decision !== "APPROVED"}
                value={decisionComment}
                onChange={(e) => setDecisionComment(e.target.value)}
                placeholder="Explain your approval or requested edits..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            {decisionModal.decision === "APPROVED" && (
              <div className="space-y-2">
              <label className="flex items-start gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={singleAdvanceChain}
                  onChange={(e) => setSingleAdvanceChain(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-indigo-600"
                />
                <span>
                  Advance workflow chain after approve
                  <span className="block text-[11px] text-slate-500">
                    Unchecked = approve this item only (no automatic campaign, plan, or post generation).
                  </span>
                </span>
              </label>
              {decisionModal.approval.objectType === "CONTENT" && (
                <label className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ackVisualWarnings}
                    onChange={(e) => setAckVisualWarnings(e.target.checked)}
                    className="mt-0.5 rounded border-amber-300 text-amber-600"
                  />
                  <span>
                    Acknowledge AI visual QA warning(s)
                    <span className="block text-[11px] text-amber-700">
                      Only needed when this post has an attached AI visual flagged by grounding QA.
                    </span>
                  </span>
                </label>
              )}
              </div>
            )}
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                onClick={() => {
                  setDecisionModal(null);
                  setSingleAdvanceChain(false);
                  setAckVisualWarnings(false);
                }}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deciding}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {deciding && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {deciding ? "Recording..." : "Record Decision"}
              </button>
            </div>
          </form>
        </div>
      )}

    </AppShell>
  );
}
