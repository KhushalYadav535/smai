"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Calendar, Edit3, Loader2, Megaphone, MessageSquarePlus, Plus, Send, Sparkles, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { StatusBadge } from "@/components/StatusBadge";
import { apiRequest } from "@/lib/api";
import { useWorkspace } from "@/lib/workspaceContext";

interface CampaignVersion {
  id: string;
  version: number;
  objective: string;
  audience: string;
  coreMessage: string;
  offerCta: string;
  channels: string[];
  optionalBudget?: number;
  currency?: string;
  contentRequirements: string[];
  milestones: Array<{ week: string; milestone: string }>;
  successMetrics: string[];
  assumptions: string[];
  risks: string[];
  rationale: string;
  status: string;
}

interface CampaignRecord {
  id: string;
  name: string;
  origin?: string;
  status: string;
  currentVersion: number;
  strategy?: { id: string; title: string; status: string } | null;
  versions: Array<CampaignVersion & { needsReviewReason?: string }>;
  _count?: { contentItems: number; contentPlans?: number };
}

export default function CampaignsPage() {
  const { activeBrand, user: currentUser, refreshWorkspace, adjustPendingApprovals } = useWorkspace();
  const isViewer = currentUser?.role === "VIEWER";
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  selectedIdRef.current = selectedId;
  const [selectedVersionNum, setSelectedVersionNum] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingStatusTo, setUpdatingStatusTo] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    objective: "",
    audience: "",
    coreMessage: "",
    offerCta: "",
  });
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [feedbackRating, setFeedbackRating] = useState<"POSITIVE" | "NEGATIVE" | "CORRECTION">("CORRECTION");
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [form, setForm] = useState({
    name: "",
    objective: "",
    audience: "",
    offerCta: "",
    channels: ["LINKEDIN", "INSTAGRAM"] as string[],
    optionalBudget: "",
    generateWithAi: true,
  });
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [submittingApproval, setSubmittingApproval] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const creatingRef = useRef(false);
  const deletingRef = useRef(false);
  const updatingStatusRef = useRef(false);
  const submittingApprovalRef = useRef(false);
  const savingEditRef = useRef(false);
  const [banner, setBanner] = useState("");
  const [error, setError] = useState("");
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [missingChannelsWf, setMissingChannelsWf] = useState<{
    id: string;
    title?: string;
    prompt?: string;
  } | null>(null);
  const [pickedChannels, setPickedChannels] = useState<string[]>(["LINKEDIN"]);
  const [resumingChannels, setResumingChannels] = useState(false);

  const loadCampaigns = useCallback(async (silent = false) => {
    const brandId = activeBrand?.id;
    if (!brandId) return;
    if (!silent) setLoading(true);
    try {
      const [res, actRes] = await Promise.all([
        apiRequest<{ campaigns: CampaignRecord[] }>(`/brands/${brandId}/campaigns`),
        apiRequest<{ activities?: any[] }>(`/activities?brandId=${brandId}`).catch(() => ({
          activities: [] as any[],
        })),
      ]);
      setCampaigns(res.campaigns || []);
      const pausedCh = (actRes.activities || []).find(
        (wf: any) =>
          wf.status === "WAITING_FOR_USER" &&
          wf.waitingDecision?.reason === "MISSING_CHANNELS"
      );
      setMissingChannelsWf(
        pausedCh
          ? {
              id: pausedCh.id,
              title: pausedCh.title,
              prompt: pausedCh.waitingDecision?.prompt,
            }
          : null
      );
      if (res.campaigns.length > 0) {
        const currentSelected = selectedIdRef.current;
        const target = res.campaigns.find((c) => c.id === currentSelected) || res.campaigns[0];
        setSelectedId(target.id);
      } else {
        setSelectedId(null);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load campaigns.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [activeBrand?.id]);

  useEffect(() => {
    setSelectedId(null);
    setBanner("");
    loadCampaigns(false);
  }, [activeBrand?.id, loadCampaigns]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(""), 6500);
    return () => clearTimeout(t);
  }, [banner]);

  const activeCampaign = campaigns.find((c) => c.id === selectedId) || null;
  const activeVersion =
    activeCampaign?.versions.find((v) => v.version === selectedVersionNum) ||
    activeCampaign?.versions[0] ||
    null;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBrand || creatingRef.current) return;
    if (!form.objective.trim()) {
      setBanner("");
      setError("Campaign Objective is required before creating a campaign.");
      return;
    }
    if (!Array.isArray(form.channels) || form.channels.length === 0) {
      setBanner("");
      setError("Select at least one target channel before creating a campaign.");
      return;
    }
    creatingRef.current = true;
    const brandIdAtLaunch = activeBrand.id;
    const prevCount = campaigns.length;
    const isAi = form.generateWithAi;
    setCreating(true);
    setError("");
    setBanner("");
    try {
      const createdRes = await apiRequest<{ workflow?: any }>(`/brands/${brandIdAtLaunch}/campaigns`, {
        method: "POST",
        body: {
          generateWithAi: form.generateWithAi,
          name: form.name || undefined,
          objective: form.objective,
          audience: form.audience || undefined,
          offerCta: form.offerCta || undefined,
          channels: form.channels,
          optionalBudget: form.optionalBudget ? Number(form.optionalBudget) : null,
          submitForApproval: !form.generateWithAi,
        },
      });
      setCreateOpen(false);
      setForm({
        name: "",
        objective: "",
        audience: "",
        offerCta: "",
        channels: ["LINKEDIN", "INSTAGRAM"],
        optionalBudget: "",
        generateWithAi: true,
      });
      const createdWf = createdRes?.workflow;
      if (createdWf?.waitingDecision?.reason === "MISSING_CHANNELS") {
        setMissingChannelsWf({
          id: createdWf.id,
          title: createdWf.title,
          prompt: createdWf.waitingDecision?.prompt,
        });
        setPickedChannels(["LINKEDIN"]);
        setBanner("Select at least one target channel below to resume campaign drafting.");
        return;
      }
      if (isAi) {
        setBanner("Campaign Planner & Content Creator agents started! Waiting for draft to finish...");
        for (let attempt = 0; attempt < 15; attempt++) {
          await new Promise((r) => setTimeout(r, 3000));
          try {
            const [check, actCheck] = await Promise.all([
              apiRequest<{ campaigns: CampaignRecord[] }>(`/brands/${brandIdAtLaunch}/campaigns`),
              createdWf?.id
                ? apiRequest<{ activities?: any[] }>(`/activities?brandId=${brandIdAtLaunch}`).catch(() => ({ activities: [] }))
                : Promise.resolve({ activities: [] }),
            ]);
            const pausedNow = (actCheck.activities || []).find(
              (wf: any) =>
                wf.id === createdWf?.id &&
                wf.status === "WAITING_FOR_USER" &&
                wf.waitingDecision?.reason === "MISSING_CHANNELS"
            );
            if (pausedNow) {
              setMissingChannelsWf({
                id: pausedNow.id,
                title: pausedNow.title,
                prompt: pausedNow.waitingDecision?.prompt,
              });
              setPickedChannels(["LINKEDIN"]);
              setBanner("Select at least one target channel below to resume campaign drafting.");
              return;
            }
            if ((check.campaigns?.length || 0) > prevCount) {
              await loadCampaigns();
              await refreshWorkspace();
              setBanner("Campaign brief & initial content drafted!");
              return;
            }
          } catch {
            // Continue polling until workflow finishes
          }
        }
        await loadCampaigns();
        await refreshWorkspace();
      } else {
        await loadCampaigns();
        await refreshWorkspace();
      }
    } catch (err: any) {
      setError(err?.message || "Failed to create campaign.");
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  }

  async function resumeMissingChannels() {
    if (!missingChannelsWf || pickedChannels.length === 0 || resumingChannels) return;
    setResumingChannels(true);
    setError("");
    setBanner("");
    const brandId = activeBrand?.id;
    const prevCount = campaigns.length;
    try {
      await apiRequest(`/activities/${missingChannelsWf.id}/resume`, {
        method: "POST",
        body: { channels: pickedChannels },
      });
      setMissingChannelsWf(null);
      setBanner(`Resumed campaign planning on ${pickedChannels.join(", ")}...`);
      if (brandId) {
        for (let attempt = 0; attempt < 10; attempt++) {
          await new Promise((r) => setTimeout(r, 2500));
          const check = await apiRequest<{ campaigns: CampaignRecord[] }>(
            `/brands/${brandId}/campaigns`
          ).catch(() => null);
          if (check && (check.campaigns?.length || 0) > prevCount) {
            break;
          }
        }
      }
      await loadCampaigns(true);
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Failed to resume campaign with selected channels.");
    } finally {
      setResumingChannels(false);
    }
  }

  function deleteCampaign(campaignId: string) {
    if (deletingRef.current) return;
    const targetName = campaigns.find((c) => c.id === campaignId)?.name || "this campaign";
    setConfirmState({
      title: "Delete Campaign",
      description: `Delete campaign "${targetName}" and its versions? This cannot be undone.`,
      confirmLabel: "Delete Campaign",
      action: async () => {
        if (deletingRef.current) return;
        deletingRef.current = true;
        setDeletingId(campaignId);
        setBanner("");
        setError("");
        try {
          const wasInReview = campaigns.find((c) => c.id === campaignId)?.status === "IN_REVIEW";
          await apiRequest(`/campaigns/${campaignId}`, { method: "DELETE" });
          if (selectedId === campaignId) {
            setSelectedId(null);
          }
          setCampaigns((prev) => prev.filter((c) => c.id !== campaignId));
          if (wasInReview && activeBrand?.id) adjustPendingApprovals(activeBrand.id, -1);
          setBanner("Campaign deleted.");
          setError("");
          loadCampaigns(true);
          refreshWorkspace().catch(() => {});
        } catch (err: any) {
          setBanner("");
          setError(err?.message || "Failed to delete campaign.");
        } finally {
          deletingRef.current = false;
          setDeletingId(null);
        }
      },
    });
  }

  async function executeStatusTransition(status: string) {
    if (!activeCampaign || updatingStatusRef.current) return;
    updatingStatusRef.current = true;
    setUpdatingStatusTo(status);
    setError("");
    setBanner("");
    const targetId = activeCampaign.id;
    const prevStatus = activeCampaign.status;
    setCampaigns((prev) => prev.map((c) => (c.id === targetId ? { ...c, status } : c)));
    try {
      const res = await apiRequest<{ campaign: CampaignRecord }>(`/campaigns/${targetId}`, {
        method: "PATCH",
        body: { status },
      });
      if (res.campaign) {
        setCampaigns((prev) => prev.map((c) => (c.id === targetId ? { ...c, ...res.campaign } : c)));
      }
      setBanner(
        status === "CANCELLED"
          ? "Campaign cancelled."
          : status === "COMPLETED"
          ? "Campaign completed."
          : status === "ON_HOLD"
          ? "Campaign paused on hold."
          : `Campaign moved to ${status}. Note: READY means prepared for launch, not automatically published.`
      );
      if (status === "CANCELLED" && prevStatus === "IN_REVIEW" && activeBrand?.id) {
        adjustPendingApprovals(activeBrand.id, -1);
      }
      if (status === "CANCELLED") {
        await loadCampaigns(true);
        refreshWorkspace().catch(() => {});
      }
    } catch (err: any) {
      setCampaigns((prev) => prev.map((c) => (c.id === targetId ? { ...c, status: prevStatus } : c)));
      setError(err?.message || "Could not update campaign state.");
    } finally {
      updatingStatusRef.current = false;
      setUpdatingStatusTo(null);
    }
  }

  function handleStatusTransition(status: string) {
    if (!activeCampaign) return;
    if (status === "CANCELLED") {
      setError("");
      const targetCampaign = activeCampaign;
      setConfirmState({
        title: "Cancel Campaign",
        description: `Cancel campaign "${targetCampaign.name}"? Cancelled campaigns cannot be resubmitted for approval.`,
        confirmLabel: "Cancel Campaign",
        action: () => executeStatusTransition("CANCELLED"),
      });
      return;
    }
    if (updatingStatusRef.current) return;
    executeStatusTransition(status);
  }

  async function submitApproval() {
    if (!activeCampaign || !activeBrand || submittingApprovalRef.current) return;
    submittingApprovalRef.current = true;
    setSubmittingApproval(true);
    setError("");
    setBanner("");
    try {
      await apiRequest(`/campaigns/${activeCampaign.id}/submit`, { method: "POST" });
      setCampaigns((prev) =>
        prev.map((c) =>
          c.id === activeCampaign.id
            ? {
                ...c,
                status: "IN_REVIEW",
                versions: (c.versions || []).map((v) =>
                  v.version === activeCampaign.currentVersion ? { ...v, status: "IN_REVIEW" } : v
                ),
              }
            : c
        )
      );
      adjustPendingApprovals(activeBrand.id, 1);
      setBanner(`Submitted "${activeCampaign.name}" for human approval.`);
      loadCampaigns(true);
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Failed to submit campaign.");
    } finally {
      submittingApprovalRef.current = false;
      setSubmittingApproval(false);
    }
  }

  function startEditingBrief() {
    if (!activeCampaign || !activeVersion) return;
    setEditForm({
      name: activeCampaign.name,
      objective: activeVersion.objective,
      audience: activeVersion.audience,
      coreMessage: activeVersion.coreMessage,
      offerCta: activeVersion.offerCta,
    });
    setEditing(true);
  }

  async function saveCampaignEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCampaign || savingEditRef.current) return;
    savingEditRef.current = true;
    setSavingEdit(true);
    setError("");
    setBanner("");
    try {
      const res = await apiRequest<{ campaign: CampaignRecord }>(`/campaigns/${activeCampaign.id}`, {
        method: "PATCH",
        body: {
          ...editForm,
          expectedVersion: activeCampaign.currentVersion,
        },
      });
      setEditing(false);
      setSelectedVersionNum(res.campaign.currentVersion);
      setBanner(`Saved campaign brief v${res.campaign.currentVersion}. Submit for approval if ready.`);
      await loadCampaigns();
    } catch (err: any) {
      setError(err?.message || "Failed to update campaign brief.");
    } finally {
      savingEditRef.current = false;
      setSavingEdit(false);
    }
  }

  async function submitCampaignFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBrand || !activeCampaign || submittingFeedback) return;
    setSubmittingFeedback(true);
    setBanner("");
    setError("");
    try {
      await apiRequest("/feedback", {
        method: "POST",
        body: {
          brandId: activeBrand.id,
          agentCode: "campaign_planner",
          skillCode: "campaign_brief_generation",
          deliverableType: "CAMPAIGN",
          deliverableId: activeCampaign.id,
          rating: feedbackRating,
          category: "CAMPAIGN",
          comment: feedbackComment,
        },
      });
      setFeedbackOpen(false);
      setFeedbackComment("");
      setBanner("Campaign feedback recorded for Agency Learning Engine.");
      setError("");
    } catch (err: any) {
      setBanner("");
      setError(err?.message || "Failed to record feedback.");
    } finally {
      setSubmittingFeedback(false);
    }
  }

  function toggleChannel(ch: string) {
    setForm((prev) => ({
      ...prev,
      channels: prev.channels.includes(ch)
        ? prev.channels.filter((x) => x !== ch)
        : [...prev.channels, ch],
    }));
  }

  return (
    <AppShell
      title="Campaigns"
      subtitle="Plan structured marketing campaigns tied to your active strategy and track readiness."
      actions={
        <div className="flex gap-2">
          <button
            onClick={() => loadCampaigns(false)}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 cursor-pointer"
          >
            Refresh
          </button>
          {!isViewer && (
            <button
              onClick={() => {
                const preferred =
                  activeBrand?.preferredChannels && activeBrand.preferredChannels.length > 0
                    ? activeBrand.preferredChannels
                    : ["LINKEDIN", "INSTAGRAM"];
                // Z152: Reset create dialog fields cleanly on every open.
                setForm({
                  name: "",
                  objective: "",
                  audience: "",
                  offerCta: "",
                  channels: [...preferred],
                  optionalBudget: "",
                  generateWithAi: true,
                });
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              New Campaign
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

      {missingChannelsWf && (
        <div className="mb-4 p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
          <div>
            <div className="text-sm font-bold text-amber-900">
              Channels Required to Draft Campaign
            </div>
            <p className="text-xs text-amber-800 mt-0.5">
              {missingChannelsWf.prompt ||
                `Choose one or more channels to resume "${missingChannelsWf.title || "Campaign Plan"}".`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {["LINKEDIN", "INSTAGRAM", "FACEBOOK", "X"].map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() =>
                  setPickedChannels((prev) =>
                    prev.includes(ch) ? prev.filter((x) => x !== ch) : [...prev, ch]
                  )
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  pickedChannels.includes(ch)
                    ? "bg-amber-600 text-white border-amber-600"
                    : "bg-white text-amber-900 border-amber-300"
                }`}
              >
                {ch}
              </button>
            ))}
            <button
              type="button"
              disabled={pickedChannels.length === 0 || resumingChannels}
              onClick={resumeMissingChannels}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              {resumingChannels ? "Resuming..." : "Confirm Channels & Resume"}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-indigo-600" />
          Loading campaigns...
        </div>
      ) : campaigns.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <Megaphone className="h-10 w-10 text-indigo-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900">No campaigns planned yet</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto mt-1 mb-5">
            Let the Campaign Planner generate a structured brief, milestones, and launch content
            batch for {activeBrand?.name}.
          </p>
          {!isViewer && (
            <button
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              Plan First Campaign
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 space-y-2.5">
            {campaigns.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  setSelectedId(c.id);
                  setSelectedVersionNum(c.currentVersion);
                  setEditing(false);
                }}
                className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
                  activeCampaign?.id === c.id
                    ? "bg-white border-indigo-400 ring-2 ring-indigo-500/10"
                    : "bg-white border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-sm text-slate-900">{c.name}</div>
                  <StatusBadge status={c.status} />
                </div>
                <div className="text-xs text-slate-500 mt-1.5 flex items-center justify-between">
                  <span>v{c.currentVersion}</span>
                  <span>{c._count?.contentItems || 0} linked post(s)</span>
                </div>
              </button>
            ))}
          </div>

          {activeCampaign && activeVersion && (
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-lg font-bold text-slate-900">{activeCampaign.name}</h2>
                    <StatusBadge status={activeCampaign.origin || "AGENCY_GENERATED"} />
                    <StatusBadge status={activeCampaign.status} />
                  </div>
                  {activeCampaign.status === "NEEDS_REVIEW" && (
                    <div className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                      <strong>Review Needed:</strong> {activeVersion.needsReviewReason || "Upstream strategy or source material changed — review brief and resubmit for approval."}
                    </div>
                  )}
                  {activeCampaign.strategy && (
                    <div className="text-xs text-slate-500 mt-1">
                      Linked Strategy:{" "}
                      <Link href="/strategy" className="text-indigo-600 font-semibold hover:underline">
                        {activeCampaign.strategy.title}
                      </Link>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {!isViewer && !["COMPLETED", "CANCELLED"].includes(activeCampaign.status) && (
                    <button
                      onClick={startEditingBrief}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Edit Brief
                    </button>
                  )}
                  {!isViewer && ["IDEA", "BRIEF_DRAFT", "CHANGES_REQUESTED", "NEEDS_REVIEW"].includes(activeCampaign.status) && (
                    <button
                      onClick={submitApproval}
                      disabled={submittingApproval}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {submittingApproval ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      {submittingApproval ? "Submitting..." : "Submit Brief"}
                    </button>
                  )}
                  {!isViewer && activeCampaign.status === "APPROVED" && (
                    <button
                      onClick={() => handleStatusTransition("IN_PREPARATION")}
                      disabled={Boolean(updatingStatusTo)}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {updatingStatusTo === "IN_PREPARATION" ? "Updating..." : "Move to In Preparation"}
                    </button>
                  )}
                  {!isViewer && activeCampaign.status === "IN_PREPARATION" && (
                    <button
                      onClick={() => handleStatusTransition("READY")}
                      disabled={Boolean(updatingStatusTo)}
                      className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {updatingStatusTo === "READY" ? "Updating..." : "Mark Ready (Prepared)"}
                    </button>
                  )}
                  {!isViewer && ["IN_PREPARATION", "READY"].includes(activeCampaign.status) && (
                    <>
                      <button
                        onClick={() => handleStatusTransition("COMPLETED")}
                        disabled={Boolean(updatingStatusTo)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {updatingStatusTo === "COMPLETED" ? "Completing..." : "Mark Completed"}
                      </button>
                      <button
                        onClick={() => handleStatusTransition("ON_HOLD")}
                        disabled={Boolean(updatingStatusTo)}
                        className="px-2.5 py-1.5 rounded-lg border border-amber-300 text-amber-800 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {updatingStatusTo === "ON_HOLD" ? "Pausing..." : "On Hold"}
                      </button>
                    </>
                  )}
                  {!isViewer && activeCampaign.status === "ON_HOLD" && (
                    <button
                      onClick={() => handleStatusTransition("IN_PREPARATION")}
                      disabled={Boolean(updatingStatusTo)}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {updatingStatusTo === "IN_PREPARATION" ? "Resuming..." : "Resume Preparation"}
                    </button>
                  )}
                  {!isViewer && !["COMPLETED", "CANCELLED"].includes(activeCampaign.status) && (
                    <button
                      type="button"
                      onClick={() => handleStatusTransition("CANCELLED")}
                      disabled={Boolean(updatingStatusTo)}
                      className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {updatingStatusTo === "CANCELLED" ? "Cancelling..." : "Cancel Campaign"}
                    </button>
                  )}
                  {!isViewer && (
                    <button
                      onClick={() => setFeedbackOpen(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" /> Feedback
                    </button>
                  )}
                  <Link
                    href="/content"
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Open Content Studio
                  </Link>
                  {!isViewer && (
                    <button
                      onClick={() => deleteCampaign(activeCampaign.id)}
                      disabled={deletingId === activeCampaign.id}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-semibold text-rose-700 disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  )}
                </div>
              </div>

              {activeCampaign.versions.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-slate-500">Versions:</span>
                  {activeCampaign.versions.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => setSelectedVersionNum(v.version)}
                      className={`px-2 py-0.5 rounded text-xs font-semibold cursor-pointer ${
                        activeVersion.version === v.version
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      v{v.version}
                    </button>
                  ))}
                </div>
              )}

              {editing && (
                <form onSubmit={saveCampaignEdit} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
                  <div className="font-bold text-slate-800">
                    Edit Campaign Brief ({["BRIEF_DRAFT", "IDEA", "CHANGES_REQUESTED"].includes(activeCampaign.status) ? "updates draft" : "creates new DRAFT version requiring re-approval"})
                  </div>
                  <input required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} placeholder="Campaign Name" className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white" />
                  <textarea rows={2} required value={editForm.objective} onChange={(e) => setEditForm({ ...editForm, objective: e.target.value })} placeholder="Objective" className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white" />
                  <input value={editForm.audience} onChange={(e) => setEditForm({ ...editForm, audience: e.target.value })} placeholder="Target Audience" className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white" />
                  <input value={editForm.coreMessage} onChange={(e) => setEditForm({ ...editForm, coreMessage: e.target.value })} placeholder="Core Message" className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white" />
                  <input value={editForm.offerCta} onChange={(e) => setEditForm({ ...editForm, offerCta: e.target.value })} placeholder="Offer / CTA" className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white" />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {savingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {savingEdit ? "Saving..." : "Save Brief Version"}
                    </button>
                    <button
                      type="button"
                      disabled={savingEdit}
                      onClick={() => setEditing(false)}
                      className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs font-bold uppercase text-slate-400 mb-1">Objective</div>
                  <p className="text-slate-800">{activeVersion.objective}</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs font-bold uppercase text-slate-400 mb-1">Target Audience</div>
                  <p className="text-slate-800">{activeVersion.audience}</p>
                </div>
                <div className="p-4 rounded-xl border border-slate-200">
                  <div className="text-xs font-bold uppercase text-slate-400 mb-1">Core Message</div>
                  <p className="text-slate-800">{activeVersion.coreMessage}</p>
                </div>
                <div className="p-4 rounded-xl border border-slate-200">
                  <div className="text-xs font-bold uppercase text-slate-400 mb-1">Offer & CTA</div>
                  <p className="text-slate-800">{activeVersion.offerCta}</p>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-2">Channels</div>
                <div className="flex flex-wrap gap-2">
                  {(activeVersion.channels || []).map((ch) => (
                    <span
                      key={ch}
                      className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-semibold"
                    >
                      {ch}
                    </span>
                  ))}
                  {activeVersion.optionalBudget && (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                      Indicative Budget: {activeVersion.currency || "USD"} {activeVersion.optionalBudget}
                    </span>
                  )}
                </div>
              </div>

              {activeVersion.milestones?.length > 0 && (
                <div>
                  <div className="text-xs font-bold uppercase text-slate-400 mb-2 flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" /> Milestones
                  </div>
                  <div className="space-y-2">
                    {activeVersion.milestones.map((m, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/50 text-xs"
                      >
                        <span className="font-bold text-indigo-700 min-w-[70px]">{m.week}</span>
                        <span className="text-slate-700">{m.milestone}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2 border-t border-slate-200">
                <div>
                  <div className="font-bold text-slate-700 mb-1">Success Metrics & Rationale</div>
                  <p className="text-slate-600 mb-1.5">{activeVersion.rationale}</p>
                  <ul className="list-disc list-inside text-slate-500">
                    {(activeVersion.successMetrics || []).map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-bold text-slate-700 mb-1">Assumptions & Risks</div>
                  <ul className="list-disc list-inside text-amber-800 space-y-0.5">
                    {(activeVersion.assumptions || []).map((a, i) => (
                      <li key={i}>Assumption: {a}</li>
                    ))}
                    {(activeVersion.risks || []).map((r, i) => (
                      <li key={i}>Risk: {r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <form
            noValidate
            onSubmit={handleCreate}
            className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
              <h3 className="text-lg font-bold text-slate-900">Plan New Campaign</h3>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Campaign Name (optional for AI)
              </label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Spring Product Launch Sprint"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Campaign Objective
              </label>
              <textarea
                rows={3}
                required
                value={form.objective}
                onChange={(e) => setForm({ ...form, objective: e.target.value })}
                placeholder="Drive 500 waitlist signups or qualified demo requests over 4 weeks..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Audience (optional)
                </label>
                <input
                  value={form.audience}
                  onChange={(e) => setForm({ ...form, audience: e.target.value })}
                  placeholder="e.g., Operations & Growth leaders"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Offer & CTA (optional)
                </label>
                <input
                  value={form.offerCta}
                  onChange={(e) => setForm({ ...form, offerCta: e.target.value })}
                  placeholder="e.g., Book a tailored 20-min demo"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Channels</label>
              <div className="flex flex-wrap gap-2">
                {["LINKEDIN", "INSTAGRAM", "FACEBOOK", "X"].map((ch) => (
                  <button
                    type="button"
                    key={ch}
                    onClick={() => toggleChannel(ch)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      form.channels.includes(ch)
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.generateWithAi}
                onChange={(e) => setForm({ ...form, generateWithAi: e.target.checked })}
              />
              Generate full brief, milestones, and launch content batch via AI agents
            </label>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Create Campaign
              </button>
            </div>
          </form>
        </div>
      )}

      {feedbackOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <form onSubmit={submitCampaignFeedback} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
              <h3 className="text-base font-bold text-slate-900">Campaign Feedback</h3>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-4">
              <select value={feedbackRating} onChange={(e) => setFeedbackRating(e.target.value as any)} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm">
                <option value="POSITIVE">Positive</option>
                <option value="CORRECTION">Correction</option>
                <option value="NEGATIVE">Negative</option>
              </select>
              <textarea rows={3} required value={feedbackComment} onChange={(e) => setFeedbackComment(e.target.value)} placeholder="What should Campaign Planner improve?" className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button type="button" onClick={() => setFeedbackOpen(false)} disabled={submittingFeedback} className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-50">Cancel</button>
              <button type="submit" disabled={submittingFeedback} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer">
                {submittingFeedback && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {submittingFeedback ? "Submitting..." : "Submit"}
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
