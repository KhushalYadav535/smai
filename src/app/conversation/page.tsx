"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowUpRight,
  Check,
  Edit3,
  HelpCircle,
  Loader2,
  MoreHorizontal,
  Paperclip,
  Plus,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { apiRequest } from "@/lib/api";
import { useWorkspace } from "@/lib/workspaceContext";

interface ConversationSummary {
  id: string;
  title: string;
  brandId: string;
  updatedAt: string;
  messages?: Array<{ content: string }>;
}

interface MessageItem {
  id: string;
  role: "USER" | "AGENCY_MANAGER" | "SYSTEM";
  content: string;
  intent?: string;
  riskClass?: string;
  structuredPayload?: any;
  attachmentIds?: string[];
  createdAt: string;
}

interface WorkflowSummary {
  id: string;
  title: string;
  status: string;
  progressPct: number;
  currentStep?: string;
  tasks: Array<{ id: string; assignedCapability: string; status: string; objective: string }>;
}

const STARTER_PROMPTS = [
  "Create a marketing strategy focused on organic growth and qualified leads",
  "Plan a 4-week product launch campaign across LinkedIn and Instagram",
  "Draft multi-platform posts announcing our flagship offer for LinkedIn, Instagram, and X",
  "Simulate a $2,500 ad budget over 30 days across Meta, Google, and LinkedIn Ads",
];

export default function ConversationPage() {
  const { activeBrand, refreshWorkspace } = useWorkspace();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [threadViewStatus, setThreadViewStatus] = useState<"ACTIVE" | "ARCHIVED">("ACTIVE");
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [renamingConvId, setRenamingConvId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowSummary[]>([]);
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [attachmentIds, setAttachmentIds] = useState<string[]>([]);
  const [attachmentNames, setAttachmentNames] = useState<string[]>([]);
  const [threadMenuOpen, setThreadMenuOpen] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const threadMenuRef = useRef<HTMLDivElement | null>(null);
  const activeConvIdRef = useRef<string | null>(null);
  activeConvIdRef.current = activeConvId;
  const creatingConvPromiseRef = useRef<Promise<string> | null>(null);
  const sendingRef = useRef(false);
  const pendingSendKeyRef = useRef<{ convId: string; text: string; key: string } | null>(null);
  const summaryPollAttemptsRef = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!threadMenuOpen) return;
    function handleMenuKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setThreadMenuOpen(false);
      }
    }
    function handleMenuOutsideClick(e: MouseEvent) {
      if (threadMenuRef.current && !threadMenuRef.current.contains(e.target as Node)) {
        setThreadMenuOpen(false);
      }
    }
    document.addEventListener("keydown", handleMenuKeyDown);
    document.addEventListener("mousedown", handleMenuOutsideClick);
    return () => {
      document.removeEventListener("keydown", handleMenuKeyDown);
      document.removeEventListener("mousedown", handleMenuOutsideClick);
    };
  }, [threadMenuOpen]);

  const loadConversations = useCallback(async (brandIdOverride?: string, silent = false, statusOverride?: "ACTIVE" | "ARCHIVED") => {
    const targetBrandId = brandIdOverride || activeBrand?.id;
    const targetStatus = statusOverride || threadViewStatus;
    if (!targetBrandId) return;
    if (!silent) setLoadingThreads(true);
    try {
      const res = await apiRequest<{ conversations: ConversationSummary[] }>(
        `/conversations?brandId=${targetBrandId}&status=${targetStatus}`
      );
      setConversations(res.conversations || []);
      const urlCid = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("conversationId") : null;
      if (res.conversations.length > 0) {
        setActiveConvId((prev) => {
          if (urlCid && res.conversations.some((c) => c.id === urlCid)) return urlCid;
          return res.conversations.some((c) => c.id === prev) ? prev : res.conversations[0].id;
        });
      } else {
        setActiveConvId(null);
        setMessages([]);
        setWorkflows([]);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load conversations.");
    } finally {
      if (!silent) setLoadingThreads(false);
    }
  }, [activeBrand?.id, threadViewStatus]);

  const loadMessages = useCallback(async (convId: string) => {
    try {
      const res = await apiRequest<{
        conversation: { workflows?: WorkflowSummary[] };
        messages: MessageItem[];
      }>(`/conversations/${convId}/messages`);
      if (activeConvIdRef.current !== convId) return null;
      setMessages(res.messages || []);
      setWorkflows(res.conversation?.workflows || []);
      return res.conversation?.workflows || [];
    } catch (err: any) {
      if (activeConvIdRef.current === convId) {
        setError(err?.message || "Failed to load conversation messages.");
      }
      return null;
    }
  }, []);

  useEffect(() => {
    if (!activeBrand?.id) return;
    setConversations([]);
    activeConvIdRef.current = null;
    setActiveConvId(null);
    setMessages([]);
    setWorkflows([]);
    setThreadMenuOpen(false);
    setLoadingThreads(true);
    setError("");
    loadConversations(activeBrand.id, false, threadViewStatus);
  }, [activeBrand?.id, threadViewStatus, loadConversations]);

  useEffect(() => {
    if (activeConvId) {
      loadMessages(activeConvId);
    } else {
      setMessages([]);
      setWorkflows([]);
    }
  }, [activeConvId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  // Poll active running workflow updates every 2.5s until done AND ensure completed workflows deliver RECOMMENDATION_CARD (Z2)
  const activeRunningWorkflow = workflows.find((w) =>
    ["CREATED", "READY", "RUNNING"].includes(w.status)
  );
  const workflowNeedingSummary = workflows.find(
    (w) =>
      ["COMPLETED", "WAITING_FOR_USER"].includes(w.status) &&
      !messages.some(
        (m) => m.structuredPayload?.type === "RECOMMENDATION_CARD" && m.structuredPayload?.workflowId === w.id
      ) &&
      (summaryPollAttemptsRef.current[w.id] || 0) < 4
  );

  useEffect(() => {
    const targetWf = activeRunningWorkflow || workflowNeedingSummary;
    if (!targetWf || !activeConvId) return;
    const isTerminalMissingSummary = !activeRunningWorkflow && Boolean(workflowNeedingSummary);
    const delayMs = isTerminalMissingSummary ? 1200 : 2500;
    const timer = setInterval(async () => {
      if (isTerminalMissingSummary) {
        const attempts = (summaryPollAttemptsRef.current[targetWf.id] || 0) + 1;
        summaryPollAttemptsRef.current[targetWf.id] = attempts;
        if (attempts > 4) {
          clearInterval(timer);
          return;
        }
      }
      const nextWfs = await loadMessages(activeConvId);
      const stillRunning = (nextWfs || []).some((w) => ["CREATED", "READY", "RUNNING"].includes(w.status));
      if (!stillRunning) {
        refreshWorkspace().catch(() => {});
      }
    }, delayMs);
    return () => clearInterval(timer);
  }, [activeRunningWorkflow?.id, activeRunningWorkflow?.status, workflowNeedingSummary?.id, activeConvId, loadMessages, refreshWorkspace]);

  async function ensureActiveConversationId(titleHint: string) {
    if (activeConvId) return activeConvId;
    if (!activeBrand) throw new Error("Select a brand first.");
    if (creatingConvPromiseRef.current) {
      return creatingConvPromiseRef.current;
    }
    const emptyExisting = conversations.find((c) => !c.messages || c.messages.length <= 1);
    if (emptyExisting) {
      setActiveConvId(emptyExisting.id);
      return emptyExisting.id;
    }
    const promise = apiRequest<{ conversation: ConversationSummary }>("/conversations", {
      method: "POST",
      body: { brandId: activeBrand.id, title: titleHint },
    }).then((created) => {
      setActiveConvId(created.conversation.id);
      setConversations((prev) =>
        prev.some((c) => c.id === created.conversation.id) ? prev : [created.conversation, ...prev]
      );
      return created.conversation.id;
    }).finally(() => {
      creatingConvPromiseRef.current = null;
    });
    creatingConvPromiseRef.current = promise;
    return promise;
  }

  async function handleNewConversation() {
    if (!activeBrand || creatingConvPromiseRef.current) return;
    setError("");
    setThreadMenuOpen(false);
    try {
      const promise = apiRequest<{ conversation: ConversationSummary }>("/conversations", {
        method: "POST",
        body: { brandId: activeBrand.id, title: `${activeBrand.name} Thread` },
      }).finally(() => {
        creatingConvPromiseRef.current = null;
      });
      creatingConvPromiseRef.current = promise.then((res) => res.conversation.id);
      const res = await promise;
      setActiveConvId(res.conversation.id);
      await loadConversations(activeBrand.id);
    } catch (err: any) {
      setError(err?.message || "Could not create conversation.");
    }
  }

  function startRenameConversation(conv: ConversationSummary) {
    setRenamingConvId(conv.id);
    setRenameDraft(conv.title);
    setError("");
  }

  async function saveRenameConversation(convId: string) {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      setRenamingConvId(null);
      return;
    }
    setError("");
    const previousTitle = conversations.find((c) => c.id === convId)?.title;
    // Update thread rail immediately without waiting for network round-trip (R3)
    setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, title: trimmed } : c)));
    setRenamingConvId(null);
    try {
      await apiRequest(`/conversations/${convId}`, { method: "PATCH", body: { title: trimmed } });
      loadConversations(undefined, true);
    } catch (err: any) {
      if (previousTitle !== undefined) {
        setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, title: previousTitle } : c)));
      }
      setError(err?.message || "Could not rename conversation.");
    }
  }

  async function restoreConversation(convId: string) {
    setError("");
    const remaining = conversations.filter((c) => c.id !== convId);
    setConversations(remaining);
    if (activeConvIdRef.current === convId) {
      const nextActive = remaining[0]?.id || null;
      activeConvIdRef.current = nextActive;
      setActiveConvId(nextActive);
      setMessages([]);
      setWorkflows([]);
    }
    try {
      await apiRequest(`/conversations/${convId}`, { method: "PATCH", body: { status: "ACTIVE" } });
      setThreadViewStatus("ACTIVE");
      await loadConversations(activeBrand?.id, false, "ACTIVE");
      activeConvIdRef.current = convId;
      setActiveConvId(convId);
    } catch (err: any) {
      setError(err?.message || "Could not restore conversation.");
      loadConversations(undefined, true);
    }
  }

  async function archiveConversation(convId: string) {
    setError("");
    const remaining = conversations.filter((c) => c.id !== convId);
    setConversations(remaining);
    if (activeConvIdRef.current === convId) {
      const nextActive = remaining[0]?.id || null;
      activeConvIdRef.current = nextActive;
      setActiveConvId(nextActive);
      setMessages([]);
      setWorkflows([]);
    }
    try {
      await apiRequest(`/conversations/${convId}`, { method: "PATCH", body: { status: "ARCHIVED" } });
      await loadConversations(undefined, true);
    } catch (err: any) {
      setError(err?.message || "Could not archive conversation.");
      loadConversations(undefined, true);
    }
  }

  async function deleteConversation(convId: string) {
    setError("");
    const remaining = conversations.filter((c) => c.id !== convId);
    setConversations(remaining);
    if (activeConvIdRef.current === convId) {
      const nextActive = remaining[0]?.id || null;
      activeConvIdRef.current = nextActive;
      setActiveConvId(nextActive);
      setMessages([]);
      setWorkflows([]);
    }
    try {
      await apiRequest(`/conversations/${convId}`, { method: "DELETE" });
      await loadConversations(undefined, true);
    } catch (err: any) {
      setError(err?.message || "Could not delete conversation.");
      loadConversations(undefined, true);
    }
  }

  async function sendMessage(
    textToSend?: string,
    skipClarification = false,
    allowDuplicate = false,
    regenerateReplyOnly = false
  ) {
    setThreadMenuOpen(false);
    if (!activeBrand || sending || sendingRef.current) return;
    const message = (textToSend ?? inputText).trim();
    if (!message) return;

    sendingRef.current = true;
    setSending(true);
    setError("");
    try {
      const convId = await ensureActiveConversationId(message.slice(0, 50));

      let idempotencyKey: string;
      if (
        !allowDuplicate &&
        !regenerateReplyOnly &&
        pendingSendKeyRef.current &&
        pendingSendKeyRef.current.convId === convId &&
        pendingSendKeyRef.current.text === message
      ) {
        idempotencyKey = pendingSendKeyRef.current.key;
      } else {
        idempotencyKey =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `${convId}_${Date.now()}_${Math.random().toString(36).slice(2)}`;
        pendingSendKeyRef.current = { convId, text: message, key: idempotencyKey };
      }

      await apiRequest(`/conversations/${convId}/messages`, {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body: {
          message,
          attachment_ids: attachmentIds,
          skip_clarification: skipClarification,
          allow_duplicate: allowDuplicate || regenerateReplyOnly,
          regenerate_reply: regenerateReplyOnly,
        },
      });

      pendingSendKeyRef.current = null;
      if (!textToSend) setInputText("");
      setAttachmentIds([]);
      setAttachmentNames([]);
      await Promise.all([loadMessages(convId), loadConversations(activeBrand.id, true), refreshWorkspace()]);
    } catch (err: any) {
      setError(err?.message || "Failed to send message.");
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  async function retryWorkflowSafe(workflowId: string, convId: string) {
    if (!workflowId || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setError("");
    try {
      await apiRequest(`/activities/${workflowId}/retry`, { method: "POST" });
      await loadMessages(convId);
    } catch (err: any) {
      setError(err?.message || "Could not retry workflow step.");
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  async function handleAttachmentUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !activeBrand) return;
    setUploading(true);
    setError("");
    try {
      const convId = await ensureActiveConversationId(`${activeBrand.name} Thread`);

      const form = new FormData();
      form.append("file", file);
      const res = await apiRequest<{ attachment: { id: string } }>(
        `/conversations/${convId}/attachments`,
        { method: "POST", body: form, isFormData: true }
      );
      setAttachmentIds((prev) => [...prev, res.attachment.id]);
      setAttachmentNames((prev) => [...prev, file.name]);
    } catch (err: any) {
      setError(err?.message || "Attachment upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <AppShell
      title="Agency Conversation"
      subtitle="Talk to your Agency Manager in plain language. Specialist agents execute research, strategy, campaigns, and content behind the scenes."
      actions={
        <button
          onClick={handleNewConversation}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Conversation
        </button>
      }
    >
      {error && (
        <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Conversation History Rail */}
        <div ref={threadMenuRef} className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs relative">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 truncate">
              {activeBrand?.name} {threadViewStatus === "ARCHIVED" ? "Archived" : "Threads"}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-xs text-slate-400">
                {loadingThreads ? <Loader2 className="h-3 w-3 animate-spin inline" /> : conversations.length}
              </span>
              <button
                type="button"
                onClick={() => setThreadMenuOpen((o) => !o)}
                aria-label="Thread menu"
                aria-expanded={threadMenuOpen}
                aria-haspopup="menu"
                title="Thread options"
                className="p-1 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition-colors cursor-pointer"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="px-3 py-1.5 border-b border-slate-100 bg-white flex gap-1.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setThreadViewStatus("ACTIVE")}
              className={`flex-1 py-1 rounded-md transition-colors cursor-pointer ${
                threadViewStatus === "ACTIVE"
                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                  : "text-slate-500 hover:bg-slate-50"
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setThreadViewStatus("ARCHIVED")}
              className={`flex-1 py-1 rounded-md transition-colors cursor-pointer ${
                threadViewStatus === "ARCHIVED"
                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                  : "text-slate-500 hover:bg-slate-50"
              }`}
            >
              Archived
            </button>
          </div>
          {threadMenuOpen && (
            <div role="menu" aria-label="Thread options" className="absolute right-3 top-11 w-52 bg-white border border-slate-200 rounded-xl shadow-lg z-20 py-1 text-xs">
              <button
                type="button"
                onClick={handleNewConversation}
                className="w-full text-left px-3 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-indigo-600" /> New Thread
              </button>
              <button
                type="button"
                onClick={() => {
                  setThreadMenuOpen(false);
                  setThreadViewStatus((s) => (s === "ARCHIVED" ? "ACTIVE" : "ARCHIVED"));
                }}
                className="w-full text-left px-3 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
              >
                <Archive className="h-3.5 w-3.5 text-amber-600" />{" "}
                {threadViewStatus === "ARCHIVED" ? "View Active Threads" : "View Archived Threads"}
              </button>
              {activeConvId && conversations.some((c) => c.id === activeConvId) && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const activeConv = conversations.find((c) => c.id === activeConvId);
                      setThreadMenuOpen(false);
                      if (activeConv) startRenameConversation(activeConv);
                    }}
                    className="w-full text-left px-3 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5 text-slate-500" /> Rename Active Thread
                  </button>
                  {threadViewStatus === "ARCHIVED" ? (
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = activeConvId;
                        setThreadMenuOpen(false);
                        restoreConversation(targetId);
                      }}
                      className="w-full text-left px-3 py-2 text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Restore Active Thread
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = activeConvId;
                        setThreadMenuOpen(false);
                        archiveConversation(targetId);
                      }}
                      className="w-full text-left px-3 py-2 text-amber-700 hover:bg-amber-50 flex items-center gap-2 cursor-pointer"
                    >
                      <Archive className="h-3.5 w-3.5" /> Archive Active Thread
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = activeConvId;
                      setThreadMenuOpen(false);
                      deleteConversation(targetId);
                    }}
                    className="w-full text-left px-3 py-2 text-rose-700 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete Active Thread
                  </button>
                </>
              )}
            </div>
          )}
          <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
            {loadingThreads && conversations.length === 0 ? (
              <div className="p-5 text-xs text-slate-500 flex items-center justify-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                Loading threads...
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-5 text-xs text-slate-500 text-center space-y-2">
                <div>
                  {threadViewStatus === "ARCHIVED"
                    ? "No archived threads for this brand."
                    : "No conversations yet for this brand. Start a conversation to launch your AI agency."}
                </div>
                {threadViewStatus === "ARCHIVED" && (
                  <button
                    type="button"
                    onClick={() => setThreadViewStatus("ACTIVE")}
                    className="text-indigo-600 font-semibold hover:underline cursor-pointer"
                  >
                    Return to Active Threads
                  </button>
                )}
              </div>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  onClick={() => {
                    if (renamingConvId !== conv.id) setActiveConvId(conv.id);
                  }}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer group ${
                    activeConvId === conv.id
                      ? "bg-indigo-50/70 border-l-2 border-indigo-600"
                      : "hover:bg-slate-50"
                  }`}
                >
                  {renamingConvId === conv.id ? (
                    <div
                      className="flex items-center gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        autoFocus
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            saveRenameConversation(conv.id);
                          } else if (e.key === "Escape") {
                            setRenamingConvId(null);
                          }
                        }}
                        className="flex-1 min-w-0 px-2 py-1 rounded border border-indigo-300 text-xs bg-white text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => saveRenameConversation(conv.id)}
                        title="Save title"
                        className="p-1 rounded bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingConvId(null)}
                        title="Cancel"
                        className="p-1 rounded border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-1">
                      <div className="text-sm font-semibold text-slate-900 truncate">{conv.title}</div>
                      <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => startRenameConversation(conv)} title="Rename" className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer">
                          <Edit3 className="h-3 w-3" />
                        </button>
                        {threadViewStatus === "ARCHIVED" ? (
                          <button
                            onClick={() => restoreConversation(conv.id)}
                            title="Restore / Unarchive"
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[10px] font-semibold cursor-pointer"
                          >
                            <RotateCcw className="h-2.5 w-2.5" /> Restore
                          </button>
                        ) : (
                          <button onClick={() => archiveConversation(conv.id)} title="Archive" className="p-0.5 text-slate-400 hover:text-amber-700 cursor-pointer">
                            <Archive className="h-3 w-3" />
                          </button>
                        )}
                        <button onClick={() => deleteConversation(conv.id)} title="Delete" className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer">
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="text-xs text-slate-500 truncate mt-0.5">
                    {conv.messages?.[0]?.content || "Empty thread"}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Main Chat Workspace */}
        <div className="lg:col-span-9 bg-white border border-slate-200 rounded-2xl shadow-xs flex flex-col min-h-[640px] max-h-[760px]">
          {/* Live Workflow Status Strip */}
          {workflows.length > 0 && (
            <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/90 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {activeRunningWorkflow ? (
                  <Loader2 className="h-4 w-4 text-indigo-600 animate-spin shrink-0" />
                ) : (
                  <Sparkles className="h-4 w-4 text-indigo-600 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {workflows[0].title}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {workflows[0].currentStep || "Ready"}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-28 bg-slate-200 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-indigo-600 h-1.5 rounded-full transition-all"
                    style={{ width: `${workflows[0].progressPct}%` }}
                  />
                </div>
                <StatusBadge status={workflows[0].status} />
                <Link
                  href="/activities"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-0.5"
                >
                  Activities <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}

          {/* Message Feed */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length <= 1 && (
              <div className="bg-indigo-50/50 border border-indigo-100 rounded-xl p-4 mb-2">
                <div className="text-xs font-semibold text-indigo-900 mb-2">
                  Quick prompts for {activeBrand?.name}
                </div>
                <div className="flex flex-wrap gap-2">
                  {STARTER_PROMPTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      disabled={sending}
                      onClick={() => sendMessage(p)}
                      className="text-left text-xs px-3 py-1.5 rounded-lg bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg, idx) => {
              const isUser = msg.role === "USER";
              const payload = msg.structuredPayload;
              const prevUserMsg = !isUser
                ? [...messages.slice(0, idx)].reverse().find((m) => m.role === "USER")
                : null;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-50 border border-slate-200 text-slate-800"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1 text-[11px] font-semibold opacity-80">
                      <div className="flex items-center gap-2">
                        <span>{isUser ? "You" : "Agency Manager"}</span>
                        {!isUser && msg.intent && (
                          <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 text-[10px]">
                            {msg.intent.replace(/_/g, " ")}
                          </span>
                        )}
                      </div>
                      {!isUser && prevUserMsg && payload?.type !== "CLARIFICATION_CARD" && (() => {
                        const linkedWf = payload?.workflowId
                          ? workflows.find((w) => w.id === payload.workflowId)
                          : null;
                        const isFailedWf = linkedWf && ["FAILED", "BLOCKED"].includes(linkedWf.status);
                        const hasLinkedWorkflow = Boolean(
                          payload?.workflowId ||
                            payload?.type === "WORKFLOW_LAUNCHED" ||
                            payload?.type === "RECOMMENDATION_CARD"
                        );
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              if (isFailedWf && activeConvId) {
                                retryWorkflowSafe(linkedWf.id, activeConvId);
                              } else {
                                sendMessage(prevUserMsg.content, true, true, hasLinkedWorkflow);
                              }
                            }}
                            disabled={sending}
                            title={
                              isFailedWf
                                ? "Retry failed workflow step"
                                : hasLinkedWorkflow
                                ? "Generate an alternative summary reply without duplicating workflows"
                                : "Retry generating response"
                            }
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-slate-200 bg-white text-slate-600 hover:text-indigo-700 hover:border-indigo-200 text-[10px] font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            <RotateCcw className="h-2.5 w-2.5" /> Retry
                          </button>
                        );
                      })()}
                    </div>
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                    {((msg.attachmentIds && msg.attachmentIds.length > 0) ||
                      payload?.attachedAssets?.length > 0 ||
                      payload?.attachedDocuments?.length > 0) && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {(payload?.attachedAssets || []).map((a: any) => (
                          <span key={a.id} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium ${isUser ? "bg-indigo-500 text-white" : "bg-white border border-slate-200 text-slate-700"}`}>
                            <Paperclip className="h-3 w-3" /> {a.originalFilename}
                          </span>
                        ))}
                        {(payload?.attachedDocuments || []).map((d: any) => (
                          <span key={d.id} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium ${isUser ? "bg-indigo-500 text-white" : "bg-white border border-slate-200 text-slate-700"}`}>
                            <Paperclip className="h-3 w-3" /> {d.title}
                          </span>
                        ))}
                        {!payload?.attachedAssets && !payload?.attachedDocuments && msg.attachmentIds?.map((id) => (
                          <span key={id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500 text-white text-[11px]">
                            <Paperclip className="h-3 w-3" /> Attachment
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Clarification Card (Progressive Discovery) */}
                    {payload?.type === "CLARIFICATION_CARD" && payload.clarification && (
                      <div className="mt-3 p-3.5 rounded-xl bg-white border border-amber-200 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                            <HelpCircle className="h-4 w-4 text-amber-600" />
                            Focused Clarification
                          </span>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                            {payload.clarification.required ? "Required" : "Optional"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          <span className="font-semibold text-slate-700">Why this matters: </span>
                          {payload.clarification.whyItMatters}
                        </p>
                        {Array.isArray(payload.clarification.suggestedOptions) && (
                          <div className="flex flex-wrap gap-1.5">
                            {payload.clarification.suggestedOptions.map((opt: string) => (
                              <button
                                key={opt}
                                type="button"
                                disabled={sending}
                                onClick={() => sendMessage(opt)}
                                className="text-xs px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-medium disabled:opacity-50 cursor-pointer"
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        )}
                        {!payload.clarification.required && (
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() => sendMessage("Proceed with defaults", true)}
                            className="text-xs font-semibold text-slate-500 hover:text-slate-800 underline disabled:opacity-50 cursor-pointer"
                          >
                            Skip optional question
                          </button>
                        )}
                      </div>
                    )}

                    {/* Structured Recommendation Card (v2.0 Section 4.2) */}
                    {payload?.type === "RECOMMENDATION_CARD" && payload.recommendation && (
                      <div className="mt-3 p-4 rounded-xl bg-white border border-slate-200 space-y-2.5 text-xs">
                        <div className="font-bold text-slate-900 text-sm">
                          Structured Agency Deliverable Summary
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                            <div className="font-semibold text-slate-700 mb-0.5">
                              Recommendation & Objective
                            </div>
                            <p className="text-slate-600">
                              {payload.recommendation.objectiveRationale}
                            </p>
                          </div>
                          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                            <div className="font-semibold text-slate-700 mb-0.5">
                              Evidence & Provenance
                            </div>
                            <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                              {(payload.recommendation.evidence || []).map((ev: string, i: number) => (
                                <li key={i}>{ev}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="p-2.5 rounded-lg bg-amber-50/50 border border-amber-100">
                            <div className="font-semibold text-amber-900 mb-0.5">
                              Assumptions & Expected Outcome
                            </div>
                            <p className="text-amber-800">
                              {(payload.recommendation.assumptions || []).join(" ")} —{" "}
                              {payload.recommendation.expectedOutcome}
                            </p>
                          </div>
                          <div className="p-2.5 rounded-lg bg-indigo-50/50 border border-indigo-100">
                            <div className="font-semibold text-indigo-900 mb-0.5">
                              Decision Required & Next Step
                            </div>
                            <p className="text-indigo-800">
                              {payload.recommendation.decisionRequired} {payload.recommendation.nextStep}
                            </p>
                          </div>
                        </div>

                        {Array.isArray(payload.links) && payload.links.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {payload.links.map((lnk: any, idx: number) => (
                              <Link
                                key={idx}
                                href={lnk.path}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition-colors"
                              >
                                {lnk.label}
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Workflow Launched quick link */}
                    {payload?.type === "WORKFLOW_LAUNCHED" && Array.isArray(payload.links) && (() => {
                      const launchedWf = payload.workflowId
                        ? workflows.find((w) => w.id === payload.workflowId)
                        : null;
                      const isDone = launchedWf && ["COMPLETED", "WAITING_FOR_USER"].includes(launchedWf.status);
                      const hasRecCard = payload.workflowId
                        ? messages.some(
                            (m) =>
                              m.structuredPayload?.type === "RECOMMENDATION_CARD" &&
                              m.structuredPayload?.workflowId === payload.workflowId
                          )
                        : false;
                      const fallbackLinks =
                        isDone && !hasRecCard && msg.intent === "AD_SIMULATION" && !payload.links.some((l: any) => l.path === "/performance?tab=simulation")
                          ? [...payload.links, { label: "Open Ad Simulation", path: "/performance?tab=simulation", id: payload.workflowId }]
                          : payload.links;
                      return (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {fallbackLinks.map((lnk: any, idx: number) => (
                            <Link
                              key={idx}
                              href={lnk.path}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                            >
                              {lnk.label} <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              );
            })}
            {(sending || activeRunningWorkflow) && (
              <div className="flex items-start">
                <div className="rounded-2xl px-4 py-3 bg-indigo-50 border border-indigo-200 text-xs text-indigo-800 flex items-center gap-2.5">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-600 shrink-0" />
                  <div>
                    <div className="font-semibold">
                      {sending
                        ? "Sending request to Agency Manager..."
                        : `Working: ${activeRunningWorkflow?.currentStep || "Executing specialist agents"} (${activeRunningWorkflow?.progressPct || 0}%)`}
                    </div>
                    <div className="text-[11px] text-indigo-600/80 mt-0.5">
                      Results will appear automatically when ready.
                    </div>
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Composer */}
          <div className="border-t border-slate-200 p-4 bg-white rounded-b-2xl">
            {attachmentNames.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2.5">
                {attachmentNames.map((name, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-medium border border-indigo-200"
                  >
                    <Paperclip className="h-3 w-3" /> {name}
                  </span>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="flex items-end gap-2.5"
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.md,.csv"
                onChange={handleAttachmentUpload}
                disabled={uploading}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 cursor-pointer transition-colors shrink-0 h-[44px]"
                title="Attach image or document (PNG, JPG, WebP, PDF, TXT)"
                aria-label="Attach image or document"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                ) : (
                  <Paperclip className="h-4 w-4" />
                )}
              </button>

              <textarea
                rows={2}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder={`Ask your Agency Manager about ${activeBrand?.name || "your brand"}...`}
                className="flex-1 resize-none px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />

              <button
                type="submit"
                disabled={sending || !inputText.trim()}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 h-[44px]"
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Send
              </button>
            </form>
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>
                Switching brands cleanly isolates Brand Brain context. Consequential outputs require your approval.
              </span>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
