"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Edit3,
  Loader2,
  MessageSquarePlus,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { StatusBadge } from "@/components/StatusBadge";
import { apiRequest } from "@/lib/api";
import { useWorkspace } from "@/lib/workspaceContext";

interface StrategyVersion {
  id: string;
  version: number;
  executiveSummary: string;
  objectives: string[];
  audienceSegments: Array<{ segment: string; painPoints: string[]; channels: string[] }>;
  painPoints: string[];
  positioning: string;
  valueProposition: string;
  messagingPillars: Array<{ pillar: string; proofPoint: string }>;
  channelRecommendations: Array<{ channel: string; role: string; rationale: string }>;
  contentPillars: string[];
  campaignOpportunities: string[];
  measurementFramework: Array<{ kpi: string; targetGuidance: string }>;
  rationale: string;
  evidenceRefs: string[];
  assumptions: string[];
  risks: string[];
  priorities: string[];
  qualityGateStatus?: string;
  qualityChecks: Array<{ check: string; status: string; detail: string }>;
  status: string;
  createdAt: string;
}

interface StrategyRecord {
  id: string;
  title: string;
  origin?: string;
  status: string;
  currentVersion: number;
  versions: StrategyVersion[];
  updatedAt: string;
}

export default function StrategyPage() {
  const { activeBrand, user: currentUser, refreshWorkspace, adjustPendingApprovals } = useWorkspace();
  const isViewer = currentUser?.role === "VIEWER";
  const [strategies, setStrategies] = useState<StrategyRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  selectedIdRef.current = selectedId;
  const [selectedVersionNum, setSelectedVersionNum] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiObjective, setAiObjective] = useState("");
  const [createNewVersionOnSelected, setCreateNewVersionOnSelected] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [savingVersion, setSavingVersion] = useState(false);
  const [submittingApproval, setSubmittingApproval] = useState(false);
  const [activating, setActivating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const generatingRef = useRef(false);
  const savingVersionRef = useRef(false);
  const submittingApprovalRef = useRef(false);
  const activatingRef = useRef(false);
  const deletingRef = useRef(false);
  const submittingFeedbackRef = useRef(false);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    title: "",
    executiveSummary: "",
    positioning: "",
    valueProposition: "",
    objectivesText: "",
    contentPillarsText: "",
    assumptionsText: "",
  });
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [feedbackRating, setFeedbackRating] = useState<"POSITIVE" | "NEGATIVE" | "CORRECTION">("CORRECTION");
  const [banner, setBanner] = useState("");
  const [error, setError] = useState("");
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [adoptedPositioningKey, setAdoptedPositioningKey] = useState<string | null>(null);
  const [adoptingPositioning, setAdoptingPositioning] = useState(false);
  const [confirmedAssumptionKeys, setConfirmedAssumptionKeys] = useState<Record<string, boolean>>({});
  const [confirmingAssumptionKey, setConfirmingAssumptionKey] = useState<string | null>(null);
  const [brainFacts, setBrainFacts] = useState<Array<{ title?: string; value?: string; adoptedFromType?: string | null; adoptedFromId?: string | null; adoptedFromVersion?: number | null; sourceRef?: string | null }>>([]);
  const [pendingApprovals, setPendingApprovals] = useState<Array<{ objectType: string; objectId: string; objectVersion: number; status: string }>>([]);

  const loadStrategies = useCallback(async (silent = false) => {
    const brandId = activeBrand?.id;
    if (!brandId) return;
    if (!silent) setLoading(true);
    try {
      const [res, brainRes, appRes] = await Promise.all([
        apiRequest<{ strategies: StrategyRecord[] }>(`/brands/${brandId}/strategies`),
        apiRequest<{ facts?: any[] }>(`/brands/${brandId}/brain`).catch(() => ({ facts: [] })),
        apiRequest<{ approvals?: Array<{ objectType: string; objectId: string; objectVersion: number; status: string }> }>(
          `/approvals?brandId=${brandId}&status=PENDING`
        ).catch(() => ({ approvals: [] })),
      ]);
      setError("");
      setStrategies(res.strategies || []);
      setBrainFacts(brainRes.facts || []);
      setPendingApprovals(appRes.approvals || []);
      if (res.strategies.length > 0) {
        const currentSelected = selectedIdRef.current;
        const target = res.strategies.find((s) => s.id === currentSelected) || res.strategies[0];
        setSelectedId(target.id);
        setSelectedVersionNum(target.currentVersion);
      } else {
        setSelectedId(null);
        setSelectedVersionNum(null);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load marketing strategies.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [activeBrand?.id]);

  useEffect(() => {
    setSelectedId(null);
    setBanner("");
    loadStrategies(false);
  }, [activeBrand?.id, loadStrategies]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(""), 6500);
    return () => clearTimeout(t);
  }, [banner]);

  const activeStrategy = strategies.find((s) => s.id === selectedId) || null;
  const activeVersion =
    activeStrategy?.versions.find((v) => v.version === selectedVersionNum) ||
    activeStrategy?.versions[0] ||
    null;
  const activeVersionTitle =
    activeVersion?.qualityChecks?.find((q) => q.check === "version_title")?.detail ||
    activeStrategy?.title ||
    "";

  async function handleGenerateAi(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBrand || generatingRef.current) return;
    if (!aiObjective.trim()) {
      setBanner("");
      setError("Primary Marketing Objective is required before generating a strategy.");
      return;
    }
    generatingRef.current = true;
    const brandIdAtLaunch = activeBrand.id;
    const targetStrategyId = activeStrategy && createNewVersionOnSelected ? activeStrategy.id : null;
    const prevCount = strategies.length;
    const prevTargetVer = activeStrategy?.currentVersion || 0;
    setGenerating(true);
    setError("");
    setBanner("");
    try {
      await apiRequest(`/brands/${brandIdAtLaunch}/strategies`, {
        method: "POST",
        body: {
          generateWithAi: true,
          objective: aiObjective || `Develop 90-day growth marketing strategy for ${activeBrand.name}`,
          targetStrategyId,
        },
      });
      setAiModalOpen(false);
      setAiObjective("");
      setBanner(
        targetStrategyId
          ? `Strategy workflow started! Drafting new version v${prevTargetVer + 1} for "${activeStrategy?.title}"...`
          : "Strategy workflow started! Research Agent and Marketing Strategist are drafting your strategy..."
      );
      for (let attempt = 0; attempt < 15; attempt++) {
        await new Promise((r) => setTimeout(r, 3000));
        try {
          const check = await apiRequest<{ strategies: StrategyRecord[] }>(
            `/brands/${brandIdAtLaunch}/strategies`
          );
          const list = check.strategies || [];
          const updatedTarget = targetStrategyId ? list.find((s) => s.id === targetStrategyId) : null;
          if (list.length > prevCount || (updatedTarget && updatedTarget.currentVersion > prevTargetVer)) {
            await loadStrategies();
            await refreshWorkspace();
            setBanner(
              updatedTarget
                ? `Drafted strategy v${updatedTarget.currentVersion} and submitted for approval.`
                : "Marketing Strategy drafted and ready for review!"
            );
            return;
          }
        } catch {
          // Continue polling until workflow finishes
        }
      }
      await loadStrategies();
      await refreshWorkspace();
    } catch (err: any) {
      setError(err?.message || "Failed to launch strategy generation.");
    } finally {
      generatingRef.current = false;
      setGenerating(false);
    }
  }

  function startEditing() {
    if (!activeStrategy || !activeVersion) return;
    setEditForm({
      title: activeVersionTitle || activeStrategy.title,
      executiveSummary: activeVersion.executiveSummary,
      positioning: activeVersion.positioning,
      valueProposition: activeVersion.valueProposition,
      objectivesText: (activeVersion.objectives || []).join("\n"),
      contentPillarsText: (activeVersion.contentPillars || []).join(", "),
      assumptionsText: (activeVersion.assumptions || []).join("\n"),
    });
    setEditing(true);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeStrategy || savingVersionRef.current) return;
    savingVersionRef.current = true;
    setSavingVersion(true);
    setError("");
    setBanner("");
    try {
      const res = await apiRequest<{ strategy: StrategyRecord }>(`/strategies/${activeStrategy.id}`, {
        method: "PATCH",
        body: {
          title: editForm.title,
          executiveSummary: editForm.executiveSummary,
          positioning: editForm.positioning,
          valueProposition: editForm.valueProposition,
          objectives: editForm.objectivesText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          contentPillars: editForm.contentPillarsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          assumptions: editForm.assumptionsText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          expectedVersion: activeStrategy.currentVersion,
        },
      });
      setEditing(false);
      setStrategies((prev) => prev.map((s) => (s.id === res.strategy.id ? res.strategy : s)));
      setSelectedVersionNum(res.strategy.currentVersion);
      setError("");
      setBanner(
        `Saved strategy v${res.strategy.currentVersion} as DRAFT. Submit for approval when ready.`
      );
      loadStrategies(true);
    } catch (err: any) {
      setError(err?.message || "Failed to update strategy.");
    } finally {
      savingVersionRef.current = false;
      setSavingVersion(false);
    }
  }

  async function activateStrategy() {
    if (!activeStrategy || activatingRef.current) return;
    activatingRef.current = true;
    setActivating(true);
    setError("");
    setBanner("");
    try {
      await apiRequest(`/strategies/${activeStrategy.id}/activate`, { method: "POST" });
      setBanner(`${activeStrategy.title} is now the ACTIVE strategy for ${activeBrand?.name}.`);
      await loadStrategies(true);
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Failed to activate strategy.");
    } finally {
      activatingRef.current = false;
      setActivating(false);
    }
  }

  function deleteStrategy(strategyId: string) {
    if (deletingRef.current) return;
    const stratTitle = strategies.find((s) => s.id === strategyId)?.title || "this strategy";
    setConfirmState({
      title: "Delete Marketing Strategy",
      description: `Delete strategy "${stratTitle}" and all its versions? This cannot be undone.`,
      confirmLabel: "Delete Strategy",
      action: async () => {
        if (deletingRef.current) return;
        deletingRef.current = true;
        setDeletingId(strategyId);
        setError("");
        setBanner("");
        try {
          const wasInReview = strategies.find((s) => s.id === strategyId)?.status === "IN_REVIEW";
          await apiRequest(`/strategies/${strategyId}`, { method: "DELETE" });
          if (selectedId === strategyId) {
            setSelectedId(null);
            setSelectedVersionNum(null);
          }
          setStrategies((prev) => prev.filter((s) => s.id !== strategyId));
          if (wasInReview && activeBrand?.id) adjustPendingApprovals(activeBrand.id, -1);
          setBanner("Marketing strategy deleted.");
          loadStrategies(true);
          refreshWorkspace().catch(() => {});
        } catch (err: any) {
          setError(err?.message || "Failed to delete strategy.");
        } finally {
          deletingRef.current = false;
          setDeletingId(null);
        }
      },
    });
  }

  async function submitForApproval() {
    if (!activeStrategy || !activeBrand || submittingApprovalRef.current) return;
    submittingApprovalRef.current = true;
    setSubmittingApproval(true);
    setError("");
    setBanner("");
    try {
      await apiRequest(`/strategies/${activeStrategy.id}/submit`, { method: "POST" });
      setStrategies((prev) =>
        prev.map((s) =>
          s.id === activeStrategy.id
            ? {
                ...s,
                status: "IN_REVIEW",
                versions: (s.versions || []).map((v) =>
                  v.version === activeStrategy.currentVersion ? { ...v, status: "IN_REVIEW" } : v
                ),
              }
            : s
        )
      );
      adjustPendingApprovals(activeBrand.id, 1);
      setBanner(`Submitted ${activeStrategy.title} v${activeStrategy.currentVersion} for approval.`);
      loadStrategies(true);
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Failed to submit strategy.");
    } finally {
      submittingApprovalRef.current = false;
      setSubmittingApproval(false);
    }
  }

  const isPositioningPersistedInBrain = Boolean(
    activeStrategy &&
      activeVersion &&
      (adoptedPositioningKey === `${activeStrategy.id}:${activeVersion.version}` ||
        brainFacts.some(
          (f) =>
            (f.adoptedFromType === "STRATEGY" &&
              f.adoptedFromId === activeStrategy.id &&
              (!f.adoptedFromVersion || f.adoptedFromVersion === activeVersion.version)) ||
            (activeVersion.positioning &&
              String(f.value || "").trim().toLowerCase() === String(activeVersion.positioning).trim().toLowerCase())
        ))
  );

  async function adoptPositioningToBrain() {
    if (!activeStrategy || !activeVersion?.positioning || !activeBrand || adoptingPositioning) return;
    const key = `${activeStrategy.id}:${activeVersion.version}`;
    setAdoptingPositioning(true);
    setError("");
    try {
      const res = await apiRequest<{ fact?: any }>("/brain/adopt-artifact", {
        method: "POST",
        body: {
          brandId: activeBrand.id,
          objectType: "STRATEGY",
          objectId: activeStrategy.id,
          objectVersion: activeVersion.version,
          phrase: activeVersion.positioning,
          title: `Adopted positioning from Strategy v${activeVersion.version}`,
        },
      });
      setAdoptedPositioningKey(key);
      if (res?.fact) setBrainFacts((prev) => [res.fact, ...prev]);
      setBanner("Adopted positioning line into Brand Brain (marked as agency-generated and confirmed by you).");
    } catch (err: any) {
      setError(err?.message || "Failed to adopt phrase.");
    } finally {
      setAdoptingPositioning(false);
    }
  }

  async function confirmAssumptionToBrain(assumptionIndex: number) {
    if (!activeStrategy || !activeVersion || confirmingAssumptionKey) return;
    const key = `${activeStrategy.id}:${activeVersion.version}:${assumptionIndex}`;
    setConfirmingAssumptionKey(key);
    setError("");
    try {
      const res = await apiRequest<{ fact?: any }>(`/strategies/${activeStrategy.id}/confirm-assumption`, {
        method: "POST",
        body: { assumptionIndex },
      });
      setConfirmedAssumptionKeys((prev) => ({ ...prev, [key]: true }));
      if (res?.fact) setBrainFacts((prev) => [res.fact, ...prev]);
      setBanner(`Confirmed assumption #${assumptionIndex + 1} into Brand Brain.`);
    } catch (err: any) {
      setError(err?.message || "Failed to confirm assumption.");
    } finally {
      setConfirmingAssumptionKey(null);
    }
  }

  async function submitFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBrand || !activeStrategy || submittingFeedbackRef.current) return;
    submittingFeedbackRef.current = true;
    setSubmittingFeedback(true);
    setError("");
    try {
      await apiRequest("/feedback", {
        method: "POST",
        body: {
          brandId: activeBrand.id,
          agentCode: "marketing_strategist",
          skillCode: "positioning_and_messaging",
          deliverableType: "STRATEGY",
          deliverableId: activeStrategy.id,
          rating: feedbackRating,
          category: "STRATEGY",
          comment: feedbackComment,
        },
      });
      setFeedbackOpen(false);
      setFeedbackComment("");
      setBanner("Feedback recorded for the Agency Learning Engine.");
    } catch (err: any) {
      setError(err?.message || "Failed to record feedback.");
    } finally {
      submittingFeedbackRef.current = false;
      setSubmittingFeedback(false);
    }
  }

  return (
    <AppShell
      title="Marketing Strategy"
      subtitle="Research-backed positioning, target audiences, channels, and versioned approvals."
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={() => loadStrategies()}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 cursor-pointer"
          >
            Refresh
          </button>
          {!isViewer && (
            <button
              onClick={() => {
                setAiObjective("");
                setCreateNewVersionOnSelected(false);
                setAiModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              Generate Strategy via AI
            </button>
          )}
        </div>
      }
    >
      {banner && (
        <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {banner}
        </div>
      )}
      {error && (
        <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-indigo-600" />
          Loading strategies for {activeBrand?.name}...
        </div>
      ) : strategies.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <Compass className="h-10 w-10 text-indigo-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900">No marketing strategy yet</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto mt-1 mb-5">
            Let the Research Agent and Marketing Strategist analyze {activeBrand?.name} and draft a
            versioned, approval-ready strategy.
          </p>
          <button
            onClick={() => setAiModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Generate First Strategy
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Strategy List */}
          <div className="lg:col-span-4 space-y-2.5">
            <div className="px-1 text-xs font-bold uppercase tracking-wider text-slate-500">
              {loading ? "Brand Strategies" : `Brand Strategies (${strategies.length})`}
            </div>
            {strategies.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  setSelectedId(s.id);
                  setSelectedVersionNum(s.currentVersion);
                  setEditing(false);
                }}
                className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
                  activeStrategy?.id === s.id
                    ? "bg-white border-indigo-400 ring-2 ring-indigo-500/10 shadow-xs"
                    : "bg-white border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-sm text-slate-900">{s.title}</div>
                  <StatusBadge status={s.status} />
                </div>
                <div className="text-xs text-slate-500 mt-1.5 flex items-center justify-between">
                  <span>Version {s.currentVersion}</span>
                  <span>{new Date(s.updatedAt).toLocaleDateString()}</span>
                </div>
              </button>
            ))}
          </div>

          {/* Strategy Detail */}
          {activeStrategy && activeVersion && (
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl shadow-xs p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-lg font-bold text-slate-900">{activeVersionTitle}</h2>
                    <StatusBadge status={activeStrategy.origin || "AGENCY_GENERATED"} />
                    <StatusBadge status={activeVersion.status} />
                    {(activeVersion.qualityGateStatus === "NEEDS_REVIEW" ||
                      activeVersion.qualityChecks?.some((qc) => qc.check === "grounding_hold")) &&
                      activeVersion.status !== "NEEDS_REVIEW" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-semibold">
                        <AlertTriangle className="h-3 w-3 text-amber-700" />
                        QA: NEEDS REVIEW
                      </span>
                    )}
                  </div>
                  {(activeVersion.qualityGateStatus === "NEEDS_REVIEW" ||
                    activeVersion.qualityChecks?.some((qc) => qc.check === "grounding_hold")) && (
                    <div
                      role="alert"
                      className="mt-2.5 p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-start gap-2"
                    >
                      <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <strong className="font-semibold">QA Hold — NEEDS REVIEW: </strong>
                        <span>
                          {activeVersion.qualityChecks
                            ?.filter((qc) => qc.check === "grounding_hold")
                            .map((qc) => qc.detail)
                            .join(" | ") ||
                            "This strategy version has unverified grounding claims or citations and requires human review before activation."}
                        </span>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-xs font-medium text-slate-500">Version:</span>
                    {[...activeStrategy.versions]
                      .sort((a, b) => a.version - b.version)
                      .map((v) => {
                        const isSelected = activeVersion.version === v.version;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setSelectedVersionNum(v.version)}
                            className={`px-2.5 py-0.5 rounded border text-xs font-semibold transition-colors cursor-pointer ${
                              isSelected
                                ? "bg-indigo-600 border-indigo-600 text-white shadow-xs"
                                : "bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200"
                            }`}
                          >
                            v{v.version}
                          </button>
                        );
                      })}
                  </div>
                </div>

                {!isViewer && (
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={startEditing}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {["DRAFT", "CHANGES_REQUESTED"].includes(activeStrategy.status)
                      ? "Edit Draft"
                      : "Create New Draft Version"}
                  </button>
                  {activeStrategy.status === "APPROVED" && (
                    <button
                      onClick={activateStrategy}
                      disabled={activating}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {activating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                      {activating ? "Activating..." : "Set as Active Strategy"}
                    </button>
                  )}
                  {(["DRAFT", "CHANGES_REQUESTED"].includes(activeStrategy.status) ||
                    (activeStrategy.status === "IN_REVIEW" &&
                      !pendingApprovals.some(
                        (a) =>
                          a.objectType === "STRATEGY" &&
                          a.objectId === activeStrategy.id &&
                          a.objectVersion === activeStrategy.currentVersion &&
                          a.status === "PENDING"
                      ))) && (
                    <button
                      onClick={submitForApproval}
                      disabled={submittingApproval}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {submittingApproval ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      {submittingApproval
                        ? "Submitting..."
                        : activeStrategy.status === "IN_REVIEW"
                        ? "Resubmit for Approval"
                        : "Submit for Approval"}
                    </button>
                  )}
                  <button
                    onClick={() => setFeedbackOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    Feedback
                  </button>
                  <button
                    onClick={() => deleteStrategy(activeStrategy.id)}
                    disabled={deletingId === activeStrategy.id}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                  >
                    {deletingId === activeStrategy.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    {deletingId === activeStrategy.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
                )}
              </div>

              {editing ? (
                <form onSubmit={saveEdit} className="space-y-4">
                  {error && (
                    <div
                      role="alert"
                      className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium"
                    >
                      {error}
                    </div>
                  )}
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                    {["DRAFT", "CHANGES_REQUESTED"].includes(activeStrategy.status)
                      ? "Editing a DRAFT updates the current version in place without creating a new version; submit for approval when ready."
                      : "Editing an approved or active strategy will create a new DRAFT version requiring fresh human approval."}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
                    <input
                      value={editForm.title}
                      onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Executive Summary
                    </label>
                    <textarea
                      rows={3}
                      value={editForm.executiveSummary}
                      onChange={(e) =>
                        setEditForm({ ...editForm, executiveSummary: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Positioning
                    </label>
                    <textarea
                      rows={2}
                      value={editForm.positioning}
                      onChange={(e) => setEditForm({ ...editForm, positioning: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Value Proposition
                    </label>
                    <textarea
                      rows={2}
                      value={editForm.valueProposition}
                      onChange={(e) =>
                        setEditForm({ ...editForm, valueProposition: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Objectives (one per line)
                    </label>
                    <textarea
                      rows={3}
                      value={editForm.objectivesText}
                      onChange={(e) =>
                        setEditForm({ ...editForm, objectivesText: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Content Pillars (comma-separated)
                    </label>
                    <input
                      value={editForm.contentPillarsText}
                      onChange={(e) =>
                        setEditForm({ ...editForm, contentPillarsText: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Assumptions (one per line)
                    </label>
                    <textarea
                      rows={2}
                      value={editForm.assumptionsText}
                      onChange={(e) =>
                        setEditForm({ ...editForm, assumptionsText: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={savingVersion}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {savingVersion && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {savingVersion ? "Saving..." : "Save Version"}
                    </button>
                    <button
                      type="button"
                      disabled={savingVersion}
                      onClick={() => setEditing(false)}
                      className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 disabled:opacity-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-5 text-sm">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                      Executive Summary
                    </h3>
                    <p className="text-slate-700 leading-relaxed">
                      {activeVersion.executiveSummary}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Positioning
                        </h4>
                        {!isViewer ? (
                          <button
                            type="button"
                            disabled={isPositioningPersistedInBrain || adoptingPositioning}
                            onClick={adoptPositioningToBrain}
                            className="text-[11px] font-semibold text-indigo-600 hover:underline disabled:text-emerald-700 disabled:no-underline disabled:cursor-default cursor-pointer"
                          >
                            {isPositioningPersistedInBrain
                              ? "Adopted to Brain ✓"
                              : adoptingPositioning
                              ? "Adopting..."
                              : "Adopt to Brand Brain"}
                          </button>
                        ) : isPositioningPersistedInBrain ? (
                          <span className="text-[11px] font-semibold text-emerald-700">
                            Adopted to Brain ✓
                          </span>
                        ) : null}
                      </div>
                      <p className="text-slate-800">{activeVersion.positioning}</p>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                        Value Proposition
                      </h4>
                      <p className="text-slate-800">{activeVersion.valueProposition}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl border border-slate-200">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                        Objectives & Priorities
                      </h4>
                      <ul className="list-disc list-inside space-y-1 text-slate-700 text-xs">
                        {(activeVersion.objectives || []).map((o, i) => (
                          <li key={i}>{o}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="p-4 rounded-xl border border-slate-200">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                        Content Pillars
                      </h4>
                      <div className="flex flex-wrap gap-1.5">
                        {(activeVersion.contentPillars || []).map((p, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-medium"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {activeVersion.channelRecommendations?.length > 0 && (
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                        Channel Recommendations
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {activeVersion.channelRecommendations.map((ch, i) => (
                          <div key={i} className="p-3.5 rounded-xl border border-slate-200 bg-white">
                            <div className="font-semibold text-slate-900 text-xs">{ch.channel}</div>
                            <div className="text-[11px] font-medium text-indigo-600 mt-0.5">
                              {ch.role}
                            </div>
                            <p className="text-xs text-slate-600 mt-1">{ch.rationale}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200 text-xs">
                    <div>
                      <h4 className="font-bold text-slate-700 mb-1">Rationale & Evidence</h4>
                      <p className="text-slate-600 mb-1">{activeVersion.rationale}</p>
                      <ul className="list-disc list-inside text-slate-500">
                        {(activeVersion.evidenceRefs || []).map((ev, i) => (
                          <li key={i}>{ev}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-700 mb-1">Assumptions &amp; Risks</h4>
                      <ul className="space-y-1 text-amber-800">
                        {(activeVersion.assumptions || []).map((a, i) => {
                          const aKey = `${activeStrategy.id}:${activeVersion.version}:${i}`;
                          const confirmed =
                            Boolean(confirmedAssumptionKeys[aKey]) ||
                            brainFacts.some(
                              (f) =>
                                (f.value && String(f.value).trim().toLowerCase() === String(a || "").trim().toLowerCase()) ||
                                (f.adoptedFromType === "STRATEGY" &&
                                  f.adoptedFromId === activeStrategy.id &&
                                  String(f.sourceRef || "").includes(`assumption:${i}`))
                            );
                          return (
                            <li key={i} className="flex items-center justify-between gap-2">
                              <span>• Assumption: {a}</span>
                              {!isViewer ? (
                                <button
                                  type="button"
                                  disabled={confirmed || confirmingAssumptionKey === aKey}
                                  onClick={() => confirmAssumptionToBrain(i)}
                                  className={`shrink-0 px-2 py-0.5 rounded border text-[10px] font-semibold ${
                                    confirmed
                                      ? "border-emerald-300 bg-emerald-50 text-emerald-800 cursor-default"
                                      : "border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 cursor-pointer disabled:opacity-60"
                                  }`}
                                >
                                  {confirmed
                                    ? "Confirmed ✓"
                                    : confirmingAssumptionKey === aKey
                                    ? "Confirming..."
                                    : "Confirm to Brain"}
                                </button>
                              ) : confirmed ? (
                                <span className="shrink-0 px-2 py-0.5 rounded border border-emerald-300 bg-emerald-50 text-emerald-800 text-[10px] font-semibold">
                                  Confirmed ✓
                                </span>
                              ) : null}
                            </li>
                          );
                        })}
                        {(activeVersion.risks || []).map((r, i) => (
                          <li key={i}>• Risk: {r}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {activeVersion.qualityChecks?.some(
                    (qc) => qc.check !== "version_title" && qc.check !== "grounding_hold"
                  ) && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {activeVersion.qualityChecks
                        .filter((qc) => qc.check !== "version_title" && qc.check !== "grounding_hold")
                        .map((qc, i) => {
                          const isWarn = qc.status === "WARN";
                          return (
                            <span
                              key={i}
                              className={`inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg border ${
                                isWarn
                                  ? "bg-amber-50 border-amber-200 text-amber-800"
                                  : "bg-slate-50 border-slate-200 text-slate-700"
                              }`}
                            >
                              {isWarn ? (
                                <AlertTriangle className="h-3 w-3 text-amber-600" />
                              ) : (
                                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                              )}
                              {qc.detail}
                            </span>
                          );
                        })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* AI Strategy Generation Modal */}
      {aiModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <form
            noValidate
            onSubmit={handleGenerateAi}
            className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
              <h3 className="text-lg font-bold text-slate-900">Generate Marketing Strategy</h3>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-4">
            <p className="text-xs text-slate-500">
              Research Agent & Marketing Strategist will use confirmed Brain facts and permitted
              research for <strong>{activeBrand?.name}</strong>.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Primary Marketing Objective
              </label>
              <textarea
                rows={3}
                required
                value={aiObjective}
                onChange={(e) => setAiObjective(e.target.value)}
                placeholder="e.g., Launch our B2B analytics tier and grow qualified inbound demos by 30% in Q3."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            {activeStrategy && (
              <label className="flex items-start gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createNewVersionOnSelected}
                  onChange={(e) => setCreateNewVersionOnSelected(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Create as new draft version (<strong>v{activeStrategy.currentVersion + 1}</strong>) on{" "}
                  <strong>{activeStrategy.title}</strong> instead of starting a separate parallel strategy.
                </span>
              </label>
            )}
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                onClick={() => setAiModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={generating}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
              >
                {generating ? "Starting Workflow..." : "Run Strategy Agents"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Feedback Modal */}
      {feedbackOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <form
            noValidate
            onSubmit={submitFeedback}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
              <h3 className="text-base font-bold text-slate-900">Strategy Feedback</h3>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Feedback Type</label>
              <select
                value={feedbackRating}
                onChange={(e) => setFeedbackRating(e.target.value as any)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              >
                <option value="POSITIVE">Positive (Worked well)</option>
                <option value="CORRECTION">Correction (Needs refinement)</option>
                <option value="NEGATIVE">Negative (Missed mark)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Comment</label>
              <textarea
                rows={3}
                required
                value={feedbackComment}
                onChange={(e) => setFeedbackComment(e.target.value)}
                placeholder="Share what the Marketing Strategist should improve next time..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                disabled={submittingFeedback}
                onClick={() => setFeedbackOpen(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingFeedback}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {submittingFeedback && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {submittingFeedback ? "Submitting..." : "Submit Feedback"}
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ""}
        description={confirmState?.description || ""}
        confirmLabel={confirmState?.confirmLabel || "Confirm"}
        busy={confirmBusy}
        onCancel={() => {
          if (!confirmBusy) setConfirmState(null);
        }}
        onConfirm={async () => {
          if (!confirmState) return;
          setConfirmBusy(true);
          try {
            await confirmState.action();
          } finally {
            setConfirmBusy(false);
            setConfirmState(null);
          }
        }}
      />
    </AppShell>
  );
}
