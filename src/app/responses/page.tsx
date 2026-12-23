"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Loader2,
  MessagesSquare,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { StatusBadge } from "@/components/StatusBadge";
import { apiRequest } from "@/lib/api";
import { useWorkspace } from "@/lib/workspaceContext";

interface Interaction {
  id: string;
  platform: string;
  interactionType: string;
  authorName: string;
  authorHandle?: string;
  messageText: string;
  intent?: string;
  topic?: string;
  sentiment: string;
  draftReply?: string;
  draftConfidence?: string;
  uncertaintyNotes?: string;
  status: string;
  receivedAt: string;
}

export default function ResponsesPage() {
  const { activeBrand, user: currentUser } = useWorkspace();
  const isViewer = currentUser?.role === "VIEWER";
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [redraftingId, setRedraftingId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const redraftingRef = useRef(false);
  const savingRef = useRef(false);
  const [banner, setBanner] = useState("");
  const [error, setError] = useState("");
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [form, setForm] = useState({
    platform: "LINKEDIN",
    interactionType: "COMMENT",
    authorName: "",
    authorHandle: "",
    messageText: "",
  });

  const loadInteractions = useCallback(async (silent = false) => {
    const brandId = activeBrand?.id;
    if (!brandId) return;
    if (!silent) setLoading(true);
    try {
      const res = await apiRequest<{ interactions: Interaction[] }>(
        `/brands/${brandId}/interactions`
      );
      setInteractions(res.interactions || []);
    } catch (err: any) {
      setError(err?.message || "Failed to load interactions.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [activeBrand?.id]);

  useEffect(() => {
    setBanner("");
    loadInteractions(false);
  }, [loadInteractions]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(""), 6500);
    return () => clearTimeout(t);
  }, [banner]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBrand || submittingRef.current) return;
    const missing: string[] = [];
    if (!form.authorName.trim()) missing.push("Author Name");
    if (!form.messageText.trim()) missing.push("Message Text");
    if (missing.length > 0) {
      setBanner("");
      setError(`Required field(s) missing: ${missing.join(", ")}.`);
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    setError("");
    setBanner("");
    try {
      const res = await apiRequest<{ interaction: Interaction }>(`/brands/${activeBrand.id}/interactions`, {
        method: "POST",
        body: { ...form, autoDraft: true },
      });
      setAddOpen(false);
      setForm({
        platform: "LINKEDIN",
        interactionType: "COMMENT",
        authorName: "",
        authorHandle: "",
        messageText: "",
      });
      setInteractions((prev) => [res.interaction, ...prev]);
      setBanner("Interaction classified and draft reply generated.");
      loadInteractions(true);
    } catch (err: any) {
      setError(err?.message || "Failed to classify and draft reply.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  async function regenerateDraft(id: string) {
    if (redraftingRef.current) return;
    redraftingRef.current = true;
    setRedraftingId(id);
    setError("");
    setBanner("");
    try {
      const res = await apiRequest<{ interaction: Interaction }>(`/interactions/${id}/draft`, {
        method: "POST",
      });
      setInteractions((prev) => prev.map((it) => (it.id === id ? res.interaction : it)));
      setBanner("Generated a fresh alternative draft reply.");
    } catch (err: any) {
      setError(err?.message || "Failed to regenerate draft.");
    } finally {
      redraftingRef.current = false;
      setRedraftingId(null);
    }
  }

  async function saveReview(id: string, status = "REVIEWED", draftOverride?: string) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSavingId(id);
    setError("");
    setBanner("");
    try {
      const res = await apiRequest<{ interaction: Interaction }>(`/interactions/${id}`, {
        method: "PATCH",
        body: {
          ...(draftOverride !== undefined ? { draftReply: draftOverride } : {}),
          status,
        },
      });
      setInteractions((prev) => prev.map((it) => (it.id === id ? res.interaction : it)));
      setEditingId(null);
      setBanner(
        status === "EXPORTED"
          ? "Approved reply for manual export (ready to copy and publish manually)."
          : `Marked reply as ${status}.`
      );
    } catch (err: any) {
      setError(err?.message || "Failed to save reviewed reply.");
    } finally {
      savingRef.current = false;
      setSavingId(null);
    }
  }

  function copyReply(id: string, text: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    } else if (typeof document !== "undefined") {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        // Ignore clipboard fallback failures
      }
    }
    setCopiedId(id);
    setBanner("Draft reply copied to clipboard.");
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
  }

  function deleteInteraction(id: string) {
    const target = interactions.find((it) => it.id === id);
    setConfirmState({
      title: "Delete Interaction",
      description: `Delete interaction from "${target?.authorName || "this contact"}"? This cannot be undone.`,
      confirmLabel: "Delete Interaction",
      action: async () => {
        try {
          setInteractions((prev) => prev.filter((it) => it.id !== id));
          await apiRequest(`/interactions/${id}`, { method: "DELETE" });
          setBanner("Interaction deleted.");
        } catch (err: any) {
          setError(err?.message || "Failed to delete interaction.");
          loadInteractions(true);
        }
      },
    });
  }

  return (
    <AppShell
      title="Response Management"
      subtitle="Import or supply incoming comments and messages, classify intent & sentiment, and review AI-drafted replies."
      actions={
        !isViewer ? (
          <button
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Import / Supply Interaction
          </button>
        ) : undefined
      }
    >
      <div className="mb-5 p-3.5 rounded-xl bg-sky-50 border border-sky-200 flex items-center gap-2.5 text-xs text-sky-900">
        <ShieldCheck className="h-4 w-4 text-sky-600 shrink-0" />
        <span>
          <strong>MVP Assist Mode:</strong> Engagement Agent classifies interactions and prepares
          brand-safe draft replies for your review and manual copy/export. Automated reply sending
          is disabled in MVP.
        </span>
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

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-indigo-600" />
          Loading social interactions...
        </div>
      ) : interactions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <MessagesSquare className="h-10 w-10 text-indigo-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900">No interactions imported yet</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto mt-1 mb-5">
            Supply a customer comment, DM, or mention for {activeBrand?.name} to test AI
            classification and brand-grounded reply drafting.
          </p>
          {!isViewer && (
            <button
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Supply First Interaction
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {interactions.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-bold">
                    {item.platform} • {item.interactionType}
                  </span>
                  <span className="text-sm font-semibold text-slate-900">{item.authorName}</span>
                  {item.authorHandle && (
                    <span className="text-xs text-slate-500">{item.authorHandle}</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={item.sentiment} />
                  <StatusBadge status={item.status} />
                  {!isViewer && (
                    <button
                      onClick={() => deleteInteraction(item.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Delete interaction"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800">
                {item.messageText}
              </div>

              <div className="flex flex-wrap gap-3 text-xs text-slate-600">
                <span>
                  <strong>Intent:</strong> {item.intent || "Unclassified"}
                </span>
                <span>
                  <strong>Topic:</strong> {item.topic || "General"}
                </span>
                {item.draftConfidence && (
                  <span className="inline-flex items-center gap-1">
                    <strong>Draft Confidence:</strong>
                    <span
                      className={`px-1.5 py-0.5 rounded font-semibold text-[11px] ${
                        item.draftConfidence === "HIGH"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : item.draftConfidence === "LOW"
                          ? "bg-rose-50 text-rose-700 border border-rose-200"
                          : "bg-amber-50 text-amber-800 border border-amber-200"
                      }`}
                    >
                      {item.draftConfidence}
                    </span>
                  </span>
                )}
              </div>

              {item.draftReply && (
                <div className="p-4 rounded-xl bg-indigo-50/40 border border-indigo-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-900">
                      Suggested Brand Reply
                    </span>
                    <div className="flex items-center gap-2">
                      {!isViewer && (
                        <button
                          onClick={() => regenerateDraft(item.id)}
                          disabled={redraftingId === item.id}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-indigo-700 disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${redraftingId === item.id ? "animate-spin" : ""}`} />
                          {redraftingId === item.id ? "Redrafting..." : "Redraft"}
                        </button>
                      )}
                      <button
                        onClick={() => copyReply(item.id, item.draftReply || "")}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 cursor-pointer"
                      >
                        {copiedId === item.id ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" /> Copy Reply
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {editingId === item.id ? (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-indigo-300 bg-white text-sm"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => saveReview(item.id, "REVIEWED", replyDraft)}
                          disabled={savingId === item.id}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {savingId === item.id ? "Saving..." : "Save & Mark Reviewed"}
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          disabled={savingId === item.id}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 disabled:opacity-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm text-slate-800 whitespace-pre-wrap">
                        {item.draftReply}
                      </p>
                      {item.uncertaintyNotes ? (
                        <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                          <strong>Uncertainty / Review Note:</strong> {item.uncertaintyNotes}
                        </div>
                      ) : (
                        item.draftConfidence === "HIGH" && (
                          <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                            <strong>Grounded:</strong> Fully backed by confirmed Brand Brain details — no uncertainty noted.
                          </div>
                        )
                      )}
                      {!isViewer && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            onClick={() => {
                              setEditingId(item.id);
                              setReplyDraft(item.draftReply || "");
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            Edit & Review
                          </button>
                          {!["EXPORTED", "ARCHIVED"].includes(item.status) && (
                            <button
                              onClick={() => saveReview(item.id, "EXPORTED")}
                              disabled={savingId === item.id}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                            >
                              {savingId === item.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                              {savingId === item.id ? "Approving..." : "Approve for Manual Export"}
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {addOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <form
            noValidate
            onSubmit={handleAdd}
            className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
              <h3 className="text-lg font-bold text-slate-900">Supply Social Interaction</h3>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Platform</label>
                <select
                  value={form.platform}
                  onChange={(e) => setForm({ ...form, platform: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  <option value="LINKEDIN">LinkedIn</option>
                  <option value="INSTAGRAM">Instagram</option>
                  <option value="FACEBOOK">Facebook</option>
                  <option value="X">X</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
                <select
                  value={form.interactionType}
                  onChange={(e) => setForm({ ...form, interactionType: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  <option value="COMMENT">Comment</option>
                  <option value="DM">Direct Message</option>
                  <option value="MENTION">Mention</option>
                  <option value="REVIEW">Review</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Author Name</label>
                <input
                  required
                  value={form.authorName}
                  onChange={(e) => setForm({ ...form, authorName: e.target.value })}
                  placeholder="Elena Rostova"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Handle (optional)</label>
                <input
                  value={form.authorHandle}
                  onChange={(e) => setForm({ ...form, authorHandle: e.target.value })}
                  placeholder="@erostova"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Message Text</label>
              <textarea
                rows={3}
                required
                value={form.messageText}
                onChange={(e) => setForm({ ...form, messageText: e.target.value })}
                placeholder="Does your starter kit work for teams of 25+ people?"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
              >
                {submitting ? "Classifying & Drafting..." : "Import & Draft Reply"}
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
