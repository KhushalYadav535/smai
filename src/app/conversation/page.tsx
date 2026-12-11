"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Edit3,
  HelpCircle,
  Image as ImageIcon,
  LayoutGrid,
  Lightbulb,
  ListChecks,
  Loader2,
  LogOut,
  Megaphone,
  MessageSquareText,
  MessagesSquare,
  Mic,
  MicOff,
  MoreHorizontal,
  Paperclip,
  PenTool,
  Plus,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { apiRequest } from "@/lib/api";
import { useWorkspace } from "@/lib/workspaceContext";
import {
  BrandSwitcher,
  NotificationsPopover,
  UI_COMMIT,
  getUserInitials,
  loadApiCommit,
} from "@/components/WorkspaceHeaderControls";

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

interface BriefingCard {
  id: string;
  accent: "purple" | "amber" | "emerald";
  icon: "check" | "lightbulb" | "chart";
  title: string;
  description: string;
  prompt: string;
  workspaceHref: string;
  workspaceLabel: string;
}

interface AgencyBriefing {
  brand: { id: string; name: string; businessId: string; businessName: string };
  userFirstName: string;
  subtitle: string;
  needsOnboarding: boolean;
  cards: BriefingCard[];
  memorySnapshot: {
    confirmedFactsCount: number;
    pendingFactsCount: number;
    pendingApprovalsCount: number;
    draftContentCount: number;
    campaignsCount: number;
    metricsCount: number;
    hasActiveStrategy: boolean;
    activeThreadsCount: number;
  };
}

const PRIMARY_SUGGESTIONS = [
  { label: "Suggest next marketing focus", icon: "sparkles" as const },
  { label: "Plan a campaign", icon: "calendar" as const },
  { label: "Create social media posts", icon: "pen" as const },
  { label: "Review our performance", icon: "chart" as const },
];

const EXTRA_SUGGESTIONS = [
  "Create a marketing strategy focused on organic growth and qualified leads",
  "Simulate a $2,500 ad budget over 30 days across Meta, Google, and LinkedIn Ads",
  "What are the latest industry trends and news for our brand? Give me live sources with links.",
];

const WORKSPACE_GRID_ITEMS = [
  { href: "/strategy", label: "Strategy", icon: Target },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/content", label: "Content Studio", icon: ImageIcon },
  { href: "/responses", label: "Responses", icon: MessagesSquare },
  { href: "/performance", label: "Performance", icon: BarChart3 },
  { href: "/brands", label: "Business & Brands", icon: Building2 },
];

const STEP_CAPABILITY_LABELS: Record<string, string> = {
  research_agent: "Market Research",
  marketing_strategist: "Marketing Strategy",
  campaign_planner: "Campaign Planning",
  content_strategist: "Editorial Calendar",
  content_creator: "Social Copywriting",
  creative_agent: "Visual Concept",
  publishing_assistant: "Publishing Check",
  engagement_agent: "Community Replies",
  performance_analyst: "Performance Review",
  advertising_analyst: "Ad Budget Forecast",
};

function humanizeProgressStep(step?: string): string {
  if (!step) return "Ready";
  const idx = step.indexOf(":");
  if (idx > 0) {
    const rawCap = step.slice(0, idx).trim().toLowerCase().replace(/\s+/g, "_");
    const rest = step.slice(idx + 1).trim();
    const mapped = STEP_CAPABILITY_LABELS[rawCap];
    if (mapped) return rest ? `${mapped} — ${rest}` : mapped;
  }
  return step.replace(/_/g, " ");
}

function getLocalGreeting(firstName: string): string {
  const hour = typeof window !== "undefined" ? new Date().getHours() : 9;
  const period = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return `${period}, ${firstName}!`;
}

export default function ConversationPage() {
  const { loading: workspaceLoading, user, tenant, activeBrand, counts, refreshWorkspace, logout } = useWorkspace();

  const [viewMode, setViewMode] = useState<"home" | "chat">("home");
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [threadViewStatus, setThreadViewStatus] = useState<"ACTIVE" | "ARCHIVED">("ACTIVE");
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [renamingConvId, setRenamingConvId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowSummary[]>([]);
  const [briefing, setBriefing] = useState<AgencyBriefing | null>(null);
  const [briefingLoading, setBriefingLoading] = useState(false);

  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  const [optimisticUserPrompt, setOptimisticUserPrompt] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [attachmentIds, setAttachmentIds] = useState<string[]>([]);
  const [attachmentNames, setAttachmentNames] = useState<string[]>([]);

  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [threadsDrawerOpen, setThreadsDrawerOpen] = useState(false);
  const [threadMenuOpen, setThreadMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [statusPopoverOpen, setStatusPopoverOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [morePromptsOpen, setMorePromptsOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const [error, setError] = useState("");
  const [apiCommit, setApiCommit] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const workspaceMenuRef = useRef<HTMLDivElement | null>(null);
  const helpMenuRef = useRef<HTMLDivElement | null>(null);
  const statusMenuRef = useRef<HTMLDivElement | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const threadMenuRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<any>(null);

  const activeConvIdRef = useRef<string | null>(null);
  activeConvIdRef.current = activeConvId;
  const activeBrandIdRef = useRef<string | null>(null);
  activeBrandIdRef.current = activeBrand?.id || null;
  const creatingConvPromiseRef = useRef<Promise<string> | null>(null);
  const sendingRef = useRef(false);
  const pendingSendKeyRef = useRef<{ convId: string; text: string; key: string } | null>(null);
  const summaryPollAttemptsRef = useRef<Record<string, number>>({});
  const briefingSeqRef = useRef(0);

  useEffect(() => {
    let active = true;
    loadApiCommit().then((c) => {
      if (active && c) setApiCommit(c);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      const target = e.target as Node;
      if (workspaceMenuRef.current && !workspaceMenuRef.current.contains(target)) setWorkspaceOpen(false);
      if (helpMenuRef.current && !helpMenuRef.current.contains(target)) setHelpOpen(false);
      if (statusMenuRef.current && !statusMenuRef.current.contains(target)) setStatusPopoverOpen(false);
      if (userMenuRef.current && !userMenuRef.current.contains(target)) setUserMenuOpen(false);
      if (threadMenuRef.current && !threadMenuRef.current.contains(target)) setThreadMenuOpen(false);
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setWorkspaceOpen(false);
        setHelpOpen(false);
        setStatusPopoverOpen(false);
        setUserMenuOpen(false);
        setThreadMenuOpen(false);
        setThreadsDrawerOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const loadBriefing = useCallback(async (brandIdOverride?: string) => {
    const targetBrandId = brandIdOverride || activeBrand?.id;
    if (!targetBrandId) return;
    const seq = ++briefingSeqRef.current;
    setBriefingLoading(true);
    try {
      const res = await apiRequest<{ briefing: AgencyBriefing }>(`/brands/${targetBrandId}/agency-briefing`);
      if (seq !== briefingSeqRef.current || activeBrandIdRef.current !== targetBrandId) return;
      setBriefing(res.briefing || null);
    } catch {
      // Fall back gracefully on transient briefing load errors
    } finally {
      if (seq === briefingSeqRef.current) setBriefingLoading(false);
    }
  }, [activeBrand?.id]);

  const loadConversations = useCallback(
    async (brandIdOverride?: string, silent = false, statusOverride?: "ACTIVE" | "ARCHIVED") => {
      const targetBrandId = brandIdOverride || activeBrand?.id;
      const targetStatus = statusOverride || threadViewStatus;
      if (!targetBrandId) return;
      if (!silent) setLoadingThreads(true);
      try {
        const res = await apiRequest<{ conversations: ConversationSummary[] }>(
          `/conversations?brandId=${targetBrandId}&status=${targetStatus}`
        );
        if (activeBrandIdRef.current !== targetBrandId) return;
        const list = res.conversations || [];
        setConversations(list);
        const urlCid =
          typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("conversationId") : null;
        if (urlCid && list.some((c) => c.id === urlCid)) {
          setActiveConvId(urlCid);
          setViewMode("chat");
        } else if (activeConvIdRef.current && list.some((c) => c.id === activeConvIdRef.current)) {
          // Keep current active selection during silent refresh
        } else if (list.length === 0) {
          setActiveConvId(null);
          setMessages([]);
          setWorkflows([]);
        }
      } catch (err: any) {
        setError(err?.message || "Failed to load conversations.");
      } finally {
        if (!silent) setLoadingThreads(false);
      }
    },
    [activeBrand?.id, threadViewStatus]
  );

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
    setBriefing(null);
    activeConvIdRef.current = null;
    setActiveConvId(null);
    setMessages([]);
    setWorkflows([]);
    setThreadMenuOpen(false);
    setViewMode("home");
    setLoadingThreads(true);
    setError("");
    loadConversations(activeBrand.id, false, threadViewStatus);
    loadBriefing(activeBrand.id);
  }, [activeBrand?.id, threadViewStatus, loadConversations, loadBriefing]);

  useEffect(() => {
    if (activeConvId) {
      loadMessages(activeConvId);
    } else {
      setMessages([]);
      setWorkflows([]);
    }
  }, [activeConvId, loadMessages]);

  useEffect(() => {
    if (viewMode === "chat") {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, viewMode, sending]);

  // Poll active running workflow updates every 2.5s until done AND ensure RECOMMENDATION_CARD arrives (Z2)
  const activeRunningWorkflow = workflows.find((w) => ["CREATED", "READY", "RUNNING"].includes(w.status));
  const workflowNeedingSummary = workflows.find(
    (w) =>
      ["COMPLETED", "WAITING_FOR_USER"].includes(w.status) &&
      !messages.some((m) => m.structuredPayload?.type === "RECOMMENDATION_CARD" && m.structuredPayload?.workflowId === w.id) &&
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
        loadBriefing().catch(() => {});
      }
    }, delayMs);
    return () => clearInterval(timer);
  }, [
    activeRunningWorkflow?.id,
    activeRunningWorkflow?.status,
    workflowNeedingSummary?.id,
    activeConvId,
    loadMessages,
    refreshWorkspace,
    loadBriefing,
  ]);

  async function ensureActiveConversationId(titleHint: string) {
    if (activeConvIdRef.current) return activeConvIdRef.current;
    if (!activeBrand) throw new Error("Select a brand first.");
    if (creatingConvPromiseRef.current) {
      return creatingConvPromiseRef.current;
    }
    const emptyExisting =
      threadViewStatus === "ACTIVE"
        ? conversations.find((c) => !c.messages || c.messages.length <= 1)
        : null;
    if (emptyExisting) {
      activeConvIdRef.current = emptyExisting.id;
      setActiveConvId(emptyExisting.id);
      return emptyExisting.id;
    }
    const cleanTitle = String(titleHint || `${activeBrand.name} Thread`).replace(/\s+/g, " ").trim().slice(0, 60);
    const promise = apiRequest<{ conversation: ConversationSummary }>("/conversations", {
      method: "POST",
      body: { brandId: activeBrand.id, title: cleanTitle },
    })
      .then((created) => {
        activeConvIdRef.current = created.conversation.id;
        setActiveConvId(created.conversation.id);
        setConversations((prev) =>
          prev.some((c) => c.id === created.conversation.id) ? prev : [created.conversation, ...prev]
        );
        return created.conversation.id;
      })
      .finally(() => {
        creatingConvPromiseRef.current = null;
      });
    creatingConvPromiseRef.current = promise;
    return promise;
  }

  function handleReturnHome() {
    setThreadsDrawerOpen(false);
    setThreadMenuOpen(false);
    setViewMode("home");
    activeConvIdRef.current = null;
    setActiveConvId(null);
    setMessages([]);
    setWorkflows([]);
    loadBriefing().catch(() => {});
  }

  async function handleNewConversation() {
    if (!activeBrand || creatingConvPromiseRef.current) return;
    setError("");
    setThreadMenuOpen(false);
    setThreadsDrawerOpen(false);
    try {
      const promise = apiRequest<{ conversation: ConversationSummary }>("/conversations", {
        method: "POST",
        body: { brandId: activeBrand.id, title: `${activeBrand.name} Thread` },
      }).finally(() => {
        creatingConvPromiseRef.current = null;
      });
      creatingConvPromiseRef.current = promise.then((res) => res.conversation.id);
      const res = await promise;
      activeConvIdRef.current = res.conversation.id;
      setActiveConvId(res.conversation.id);
      setViewMode("chat");
      await loadConversations(activeBrand.id, false, "ACTIVE");
    } catch (err: any) {
      setError(err?.message || "Could not create conversation.");
    }
  }

  function openExistingThread(convId: string) {
    activeConvIdRef.current = convId;
    setActiveConvId(convId);
    setViewMode("chat");
    setThreadsDrawerOpen(false);
    setThreadMenuOpen(false);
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
      activeConvIdRef.current = null;
      setActiveConvId(null);
      setMessages([]);
      setWorkflows([]);
    }
    try {
      await apiRequest(`/conversations/${convId}`, { method: "PATCH", body: { status: "ACTIVE" } });
      setThreadViewStatus("ACTIVE");
      await loadConversations(activeBrand?.id, false, "ACTIVE");
      activeConvIdRef.current = convId;
      setActiveConvId(convId);
      setViewMode("chat");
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
      activeConvIdRef.current = null;
      setActiveConvId(null);
      setMessages([]);
      setWorkflows([]);
      setViewMode("home");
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
      activeConvIdRef.current = null;
      setActiveConvId(null);
      setMessages([]);
      setWorkflows([]);
      setViewMode("home");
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
    setWorkspaceOpen(false);
    if (!activeBrand || sending || sendingRef.current) return;
    const message = (textToSend ?? inputText).trim();
    if (!message) return;

    sendingRef.current = true;
    setSending(true);
    setError("");
    setViewMode("chat");
    if (!regenerateReplyOnly) {
      setOptimisticUserPrompt(message);
    }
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
      setOptimisticUserPrompt(null);
      await Promise.all([
        loadMessages(convId),
        loadConversations(activeBrand.id, true),
        refreshWorkspace(),
        loadBriefing(activeBrand.id),
      ]);
    } catch (err: any) {
      setOptimisticUserPrompt(null);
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
      setError(err?.message || "Could not retry step.");
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  async function handleAttachmentUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !activeBrand || uploading) return;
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

  function toggleVoiceDictation() {
    setVoiceNote("");
    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setListening(false);
      return;
    }
    const SpeechRec =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;
    if (!SpeechRec) {
      setVoiceNote("Voice dictation is not supported in this browser — type your message or attach a file.");
      return;
    }
    try {
      const recognition = new SpeechRec();
      recognition.lang = "en-US";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event: any) => {
        const transcript = String(event?.results?.[0]?.[0]?.transcript || "").trim();
        if (transcript) {
          setInputText((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
        }
      };
      recognition.onerror = () => {
        setListening(false);
      };
      recognition.onend = () => {
        setListening(false);
      };
      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setVoiceNote("Could not start voice dictation — please type your message instead.");
    }
  }

  if (workspaceLoading || !user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <div className="h-8 w-8 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
          <p className="text-sm font-medium">Loading your AI agency workspace...</p>
        </div>
      </div>
    );
  }

  const firstName =
    briefing?.userFirstName ||
    String(user.name || "")
      .trim()
      .split(/\s+/)[0] ||
    "there";
  const activeConversation = conversations.find((c) => c.id === activeConvId) || null;
  const latestResumeThread = conversations.find((c) => c.messages && c.messages.length > 0) || conversations[0] || null;
  const userInitials = getUserInitials(user.name);

  return (
    <div className="min-h-screen flex flex-col bg-[#f9fafc] text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleReturnHome}
            className="flex items-center gap-3 text-left cursor-pointer group focus:outline-none"
          >
            <div className="relative flex flex-col leading-none">
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                <span className="text-indigo-950">SM</span>{" "}
                <span className="font-semibold text-slate-800">Management</span>
              </span>
              <svg
                viewBox="0 0 64 10"
                className="w-8 h-2 -mt-0.5 text-amber-500"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M2 2.5C12 8.5 24 8.5 34 2.5"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <span className="hidden sm:inline-block h-5 w-px bg-slate-200" />
            <span className="hidden sm:inline-block text-xs sm:text-sm font-medium text-slate-500 group-hover:text-slate-700 transition-colors">
              Your AI Marketing Agency
            </span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            {counts.pendingApprovals > 0 && (
              <Link
                href="/activities?tab=approvals"
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold hover:bg-amber-100 transition-colors"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-amber-600" />
                {counts.pendingApprovals} Pending Approval{counts.pendingApprovals > 1 ? "s" : ""}
              </Link>
            )}

            {/* Agency Active Status Pill */}
            <div className="relative" ref={statusMenuRef}>
              <button
                type="button"
                onClick={() => setStatusPopoverOpen((o) => !o)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-semibold hover:bg-emerald-100/70 transition-colors cursor-pointer"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Agency Active</span>
              </button>
              {statusPopoverOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 z-50 text-xs space-y-2">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                    Consultative Assist Mode Active
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    Your Agency Manager coordinates research, strategy, campaigns, and content behind the scenes.
                    Human sign-off is required before strategies, campaigns, or posts are finalized.
                  </p>
                  <Link
                    href="/activities"
                    onClick={() => setStatusPopoverOpen(false)}
                    className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline pt-1"
                  >
                    Open Agency Activities <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>

            <NotificationsPopover />

            {/* Help popover */}
            <div className="relative" ref={helpMenuRef}>
              <button
                type="button"
                onClick={() => setHelpOpen((o) => !o)}
                className="p-2 rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                aria-label="How SM Management works"
              >
                <HelpCircle className="h-4 w-4" />
              </button>
              {helpOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 z-50 text-xs space-y-2.5">
                  <div className="font-bold text-slate-900 text-sm">Working with your Agency Manager</div>
                  <ul className="space-y-1.5 text-slate-600 list-disc list-inside leading-relaxed">
                    <li>Describe your goals or questions in plain language — no marketing jargon required.</li>
                    <li>Attach briefs, brand documents, or creative images with <strong>Add file</strong>.</li>
                    <li>Use <strong>Workspace</strong> anytime to inspect Strategy, Campaigns, Content Studio, Responses, Performance, or Brand Brain.</li>
                  </ul>
                  <div
                    className="pt-2 border-t border-slate-100 text-[10px] text-slate-400 flex items-center justify-between"
                    title="Deployed UI and Backend API build commits"
                  >
                    <span>UI {UI_COMMIT}</span>
                    <span>API {apiCommit || "..."}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Avatar Menu */}
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((o) => !o)}
                aria-label="Account menu"
                className="h-9 w-9 rounded-full bg-violet-100 hover:bg-violet-200/80 border border-violet-200 text-violet-800 text-xs font-bold flex items-center justify-center transition-colors cursor-pointer"
              >
                {userInitials}
              </button>
              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-xl py-2 z-50 text-xs">
                  <div className="px-4 py-2.5 border-b border-slate-100">
                    <div className="font-bold text-slate-900 truncate">{user.name}</div>
                    <div className="text-slate-500 truncate">{user.email}</div>
                    <div className="mt-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-semibold text-slate-700">
                      {user.role} · {tenant?.name || "Workspace"}
                    </div>
                  </div>
                  <div
                    className="px-4 py-2 text-[10px] text-slate-400 flex items-center justify-between border-b border-slate-100"
                    title="Deployed UI and Backend API build commits"
                  >
                    <span>UI {UI_COMMIT}</span>
                    <span>API {apiCommit || "..."}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      logout();
                    }}
                    title="Sign out"
                    className="w-full text-left px-4 py-2.5 text-rose-600 hover:bg-rose-50 font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sub-header Toolbar: Business & Brand Switcher + Threads + Workspace Dropdown */}
        <div className="border-t border-slate-100 bg-white/90">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <BrandSwitcher variant="executive" />

            <div className="flex items-center gap-2 sm:gap-2.5">
              {viewMode === "chat" && (
                <button
                  type="button"
                  onClick={handleReturnHome}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Agency Overview
                </button>
              )}

              <button
                type="button"
                onClick={() => setThreadsDrawerOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                <MessageSquareText className="h-3.5 w-3.5 text-indigo-600" />
                <span>Threads</span>
                <span className="px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                  {loadingThreads ? "..." : conversations.length}
                </span>
              </button>

              {viewMode === "chat" && (
                <button
                  type="button"
                  onClick={handleNewConversation}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Chat
                </button>
              )}

              {/* Workspace Dropdown */}
              <div className="relative" ref={workspaceMenuRef}>
                <button
                  type="button"
                  onClick={() => setWorkspaceOpen((o) => !o)}
                  aria-expanded={workspaceOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-violet-200 bg-violet-50/40 hover:bg-violet-50 text-violet-700 text-xs sm:text-sm font-semibold transition-colors cursor-pointer shadow-2xs"
                >
                  <LayoutGrid className="h-4 w-4 text-violet-600" />
                  <span>Workspace</span>
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${workspaceOpen ? "rotate-180" : ""}`} />
                </button>

                {workspaceOpen && (
                  <div
                    role="menu"
                    aria-label="Agency workspaces"
                    className="absolute right-0 mt-2 w-80 sm:w-[340px] bg-white border border-slate-200 rounded-2xl shadow-xl p-2.5 z-50"
                  >
                    <div className="grid grid-cols-2 gap-1">
                      {WORKSPACE_GRID_ITEMS.map((item) => {
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setWorkspaceOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-violet-50/70 hover:text-violet-800 transition-colors"
                          >
                            <Icon className="h-4 w-4 text-violet-500 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                    <div className="border-t border-slate-100 my-1.5" />
                    <Link
                      href="/activities"
                      onClick={() => setWorkspaceOpen(false)}
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-violet-50/70 hover:text-violet-800 transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <ListChecks className="h-4 w-4 text-violet-500 shrink-0" />
                        <span>Agency Activities</span>
                      </span>
                      {counts.pendingApprovals > 0 && (
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-100 text-amber-800">
                          {counts.pendingApprovals} pending
                        </span>
                      )}
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Surface */}
      <main className="flex-1 relative overflow-x-hidden bg-[radial-gradient(ellipse_at_22%_12%,_rgba(237,233,254,0.62)_0%,_rgba(255,247,237,0.52)_40%,_rgba(249,250,252,1)_85%)]">
        {error && (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4">
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700 flex items-center justify-between gap-2">
              <span>{error}</span>
              <button type="button" onClick={() => setError("")} className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {viewMode === "home" ? (
          /* ================= FIRST SCREEN (EXECUTIVE BRIEFING HOME) ================= */
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-14">
            {/* Hero Greeting Row */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-8 text-center sm:text-left">
              <div className="relative shrink-0">
                <div className="p-1 rounded-full bg-gradient-to-br from-amber-200 via-amber-100 to-violet-100 shadow-md">
                  <img
                    src="/agency-manager.jpg"
                    alt="Your Agency Manager"
                    className="h-28 w-28 sm:h-32 sm:w-32 rounded-full object-cover border-2 border-white"
                  />
                </div>
                <span
                  className="absolute bottom-2 right-2 h-4 w-4 rounded-full bg-emerald-500 ring-2 ring-white shadow-xs"
                  title="Agency Manager active"
                />
              </div>

              <div className="max-w-xl">
                <div className="text-sm font-semibold text-violet-700 tracking-tight">
                  Your Agency Manager
                </div>
                <div className="inline-block mt-1">
                  <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                    {getLocalGreeting(firstName)}
                  </h1>
                  <svg
                    viewBox="0 0 220 12"
                    className="w-40 sm:w-48 h-2.5 mt-0.5 text-amber-400 mx-auto sm:mx-0"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 8.5C55 2.5 140 2 215 8"
                      stroke="currentColor"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
                <p className="mt-2.5 text-base sm:text-[17px] text-slate-600 leading-relaxed">
                  {briefing?.subtitle ||
                    `I've been reviewing your marketing activities${
                      activeBrand?.name ? ` for ${activeBrand.name}` : ""
                    } and have a few recommendations and updates for you.`}
                </p>
              </div>
            </div>

            {/* 3 Dynamic Proactive Briefing Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-8 sm:mt-10">
              {briefingLoading && !briefing
                ? [0, 1, 2].map((idx) => (
                    <div
                      key={idx}
                      className="h-24 rounded-2xl bg-white/80 border border-slate-200/80 p-4 animate-pulse flex items-center gap-3"
                    >
                      <div className="h-10 w-10 rounded-xl bg-slate-200/70 shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3.5 bg-slate-200/80 rounded w-3/4" />
                        <div className="h-3 bg-slate-100 rounded w-5/6" />
                      </div>
                    </div>
                  ))
                : (briefing?.cards || []).map((card) => {
                    const palette =
                      card.accent === "purple"
                        ? "border-l-4 border-l-violet-500 bg-gradient-to-br from-violet-50/85 via-white to-white hover:border-violet-300"
                        : card.accent === "amber"
                        ? "border-l-4 border-l-amber-400 bg-gradient-to-br from-amber-50/85 via-white to-white hover:border-amber-300"
                        : "border-l-4 border-l-emerald-500 bg-gradient-to-br from-emerald-50/85 via-white to-white hover:border-emerald-300";

                    const iconStyle =
                      card.accent === "purple"
                        ? "bg-violet-100/80 text-violet-600"
                        : card.accent === "amber"
                        ? "bg-amber-100/80 text-amber-600"
                        : "bg-emerald-100/80 text-emerald-600";

                    const IconComp =
                      card.icon === "check"
                        ? CheckCircle2
                        : card.icon === "lightbulb"
                        ? Lightbulb
                        : BarChart3;

                    return (
                      <button
                        key={card.id}
                        type="button"
                        disabled={sending || !activeBrand}
                        onClick={() => sendMessage(card.prompt)}
                        className={`text-left rounded-2xl border border-slate-200/90 p-4 shadow-xs hover:shadow-md transition-all flex items-center justify-between gap-3 cursor-pointer disabled:opacity-60 group ${palette}`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${iconStyle}`}
                          >
                            <IconComp className="h-5 w-5" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-slate-900 leading-snug">
                              {card.title}
                            </div>
                            <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                              {card.description}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>
                    );
                  })}
            </div>

            {/* Elevated Conversational Input Box */}
            <div className="max-w-3xl mx-auto mt-8">
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_14px_40px_-14px_rgba(79,70,229,0.16)] p-4 sm:p-5">
                {attachmentNames.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-3">
                    {attachmentNames.map((name, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-medium border border-indigo-200"
                      >
                        <Paperclip className="h-3 w-3" /> {name}
                      </span>
                    ))}
                  </div>
                )}

                {voiceNote && (
                  <div className="mb-2.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center justify-between">
                    <span>{voiceNote}</span>
                    <button type="button" onClick={() => setVoiceNote("")} className="text-amber-600 hover:text-amber-800 cursor-pointer">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendMessage();
                  }}
                >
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
                    placeholder="What would you like to discuss today?"
                    aria-label="What would you like to discuss today?"
                    className="w-full resize-none border-0 bg-transparent text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-0"
                  />

                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div>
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
                        disabled={uploading || !activeBrand}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
                        title="Attach image or document (PNG, JPG, WebP, PDF, TXT)"
                      >
                        {uploading ? (
                          <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                        ) : (
                          <Paperclip className="h-4 w-4 text-slate-500" />
                        )}
                        <span>{uploading ? "Uploading..." : "Add file"}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={toggleVoiceDictation}
                        title={listening ? "Stop voice dictation" : "Dictate message"}
                        aria-label={listening ? "Stop voice dictation" : "Dictate message"}
                        className={`p-2 rounded-full transition-colors cursor-pointer ${
                          listening
                            ? "bg-rose-100 text-rose-600 animate-pulse"
                            : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                        }`}
                      >
                        {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                      </button>

                      <button
                        type="submit"
                        disabled={sending || !inputText.trim() || !activeBrand}
                        aria-label="Send message"
                        className="h-9 w-9 rounded-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 text-white flex items-center justify-center transition-colors shadow-sm cursor-pointer"
                      >
                        {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>

            {/* Starter Suggestion Pills ("Or try asking me...") */}
            <div className="max-w-4xl mx-auto mt-7 text-center">
              <div className="text-xs font-medium text-slate-500 mb-3">Or try asking me...</div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {PRIMARY_SUGGESTIONS.map((item) => {
                  const Icon =
                    item.icon === "sparkles"
                      ? Sparkles
                      : item.icon === "calendar"
                      ? CalendarDays
                      : item.icon === "pen"
                      ? PenTool
                      : BarChart3;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      disabled={sending || !activeBrand}
                      onClick={() => sendMessage(item.label)}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-slate-200/90 hover:border-indigo-300 hover:bg-indigo-50/40 text-xs font-semibold text-slate-700 shadow-2xs transition-all cursor-pointer disabled:opacity-50"
                    >
                      <Icon className="h-3.5 w-3.5 text-violet-600" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setMorePromptsOpen((o) => !o)}
                  aria-expanded={morePromptsOpen}
                  title="More suggestions"
                  className="inline-flex items-center justify-center h-8 w-10 rounded-full bg-white border border-slate-200/90 hover:border-indigo-300 text-slate-500 hover:text-slate-800 shadow-2xs transition-all cursor-pointer"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </div>

              {morePromptsOpen && (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  {EXTRA_SUGGESTIONS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={sending || !activeBrand}
                      onClick={() => sendMessage(prompt)}
                      className="text-left text-xs px-3 py-1.5 rounded-full bg-indigo-50/70 border border-indigo-200 text-indigo-700 hover:bg-indigo-100/70 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              {latestResumeThread && (
                <div className="mt-7 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => openExistingThread(latestResumeThread.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline cursor-pointer"
                  >
                    <span>Continue recent conversation: &ldquo;{latestResumeThread.title}&rdquo;</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ================= ACTIVE CHAT CONVERSATION VIEW ================= */
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-col min-h-[640px] max-h-[calc(100vh-180px)]">
              {/* Chat Header */}
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3 rounded-t-2xl">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src="/agency-manager.jpg"
                    alt="Agency Manager"
                    className="h-9 w-9 rounded-full object-cover border border-amber-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 truncate">
                        {activeConversation?.title || `${activeBrand?.name || "Brand"} Conversation`}
                      </span>
                      {activeConversation && (
                        <button
                          type="button"
                          onClick={() => {
                            startRenameConversation(activeConversation);
                            setThreadsDrawerOpen(true);
                          }}
                          title="Rename conversation"
                          className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Agency Manager · {activeBrand?.name}
                    </div>
                  </div>
                </div>

                {workflows.length > 0 && (
                  <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl px-3 py-1.5">
                    {activeRunningWorkflow ? (
                      <Loader2 className="h-3.5 w-3.5 text-indigo-600 animate-spin shrink-0" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                    )}
                    <div className="min-w-0 max-w-[200px]">
                      <div className="text-[11px] font-semibold text-slate-900 truncate">{workflows[0].title}</div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {humanizeProgressStep(workflows[0].currentStep)}
                      </div>
                    </div>
                    <StatusBadge status={workflows[0].status} />
                    <Link
                      href="/activities"
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-0.5 shrink-0"
                    >
                      Activities <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                )}
              </div>

              {/* Message Feed */}
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {messages.map((msg, idx) => {
                  const isUser = msg.role === "USER";
                  const payload = msg.structuredPayload;
                  const prevUserMsg = !isUser
                    ? [...messages.slice(0, idx)].reverse().find((m) => m.role === "USER")
                    : null;
                  const showPayloadLinksStandalone =
                    Array.isArray(payload?.links) &&
                    payload.links.length > 0 &&
                    payload?.type !== "RECOMMENDATION_CARD" &&
                    payload?.type !== "WORKFLOW_LAUNCHED";

                  return (
                    <div key={msg.id} className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}>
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
                          {!isUser &&
                            prevUserMsg &&
                            payload?.type !== "CLARIFICATION_CARD" &&
                            (() => {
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
                                      ? "Retry step"
                                      : hasLinkedWorkflow
                                      ? "Generate an alternative summary reply"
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
                              <span
                                key={a.id}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium ${
                                  isUser ? "bg-indigo-500 text-white" : "bg-white border border-slate-200 text-slate-700"
                                }`}
                              >
                                <Paperclip className="h-3 w-3" /> {a.originalFilename}
                              </span>
                            ))}
                            {(payload?.attachedDocuments || []).map((d: any) => (
                              <span
                                key={d.id}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium ${
                                  isUser ? "bg-indigo-500 text-white" : "bg-white border border-slate-200 text-slate-700"
                                }`}
                              >
                                <Paperclip className="h-3 w-3" /> {d.title}
                              </span>
                            ))}
                            {!payload?.attachedAssets &&
                              !payload?.attachedDocuments &&
                              msg.attachmentIds?.map((id) => (
                                <span
                                  key={id}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500 text-white text-[11px]"
                                >
                                  <Paperclip className="h-3 w-3" /> Attachment
                                </span>
                              ))}
                          </div>
                        )}

                        {/* Standalone Consultative / Status Workspace Links & Suggested Follow-ups */}
                        {showPayloadLinksStandalone && (
                          <div className="mt-3 pt-2.5 border-t border-slate-200/70 space-y-2">
                            <div className="flex flex-wrap gap-2">
                              {payload.links.map((lnk: any, lIdx: number) => (
                                <Link
                                  key={lIdx}
                                  href={lnk.path}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 transition-colors"
                                >
                                  {lnk.label} <ArrowUpRight className="h-3.5 w-3.5" />
                                </Link>
                              ))}
                            </div>
                            {Array.isArray(payload?.suggestedActions) && payload.suggestedActions.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {payload.suggestedActions.map((act: string) => (
                                  <button
                                    key={act}
                                    type="button"
                                    disabled={sending}
                                    onClick={() => sendMessage(act)}
                                    className="text-xs px-2.5 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-medium disabled:opacity-50 cursor-pointer"
                                  >
                                    {act}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Clarification Card */}
                        {payload?.type === "CLARIFICATION_CARD" && payload.clarification && (
                          <div className="mt-3 p-3.5 rounded-xl bg-white border border-amber-200 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                                <HelpCircle className="h-4 w-4 text-amber-600" />
                                Quick Question
                              </span>
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                                {payload.clarification.required ? "Helpful Detail" : "Optional"}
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

                        {/* Structured Recommendation Card */}
                        {payload?.type === "RECOMMENDATION_CARD" && payload.recommendation && (
                          <div className="mt-3 p-4 rounded-xl bg-white border border-slate-200 space-y-2.5 text-xs">
                            <div className="font-bold text-slate-900 text-sm">Agency Deliverable Summary</div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                                <div className="font-semibold text-slate-700 mb-0.5">Recommendation & Objective</div>
                                <p className="text-slate-600">{payload.recommendation.objectiveRationale}</p>
                              </div>
                              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                                <div className="font-semibold text-slate-700 mb-0.5">Evidence & Provenance</div>
                                <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                                  {(payload.recommendation.evidence || []).map((ev: string, i: number) => (
                                    <li key={i}>{ev}</li>
                                  ))}
                                </ul>
                              </div>
                              <div className="p-2.5 rounded-lg bg-amber-50/50 border border-amber-100">
                                <div className="font-semibold text-amber-900 mb-0.5">Assumptions & Expected Outcome</div>
                                <p className="text-amber-800">
                                  {(payload.recommendation.assumptions || []).join(" ")} —{" "}
                                  {payload.recommendation.expectedOutcome}
                                </p>
                              </div>
                              <div className="p-2.5 rounded-lg bg-indigo-50/50 border border-indigo-100">
                                <div className="font-semibold text-indigo-900 mb-0.5">Decision Required & Next Step</div>
                                <p className="text-indigo-800">
                                  {payload.recommendation.decisionRequired} {payload.recommendation.nextStep}
                                </p>
                              </div>
                            </div>

                            {Array.isArray(payload.links) && payload.links.length > 0 && (
                              <div className="flex flex-wrap gap-2 pt-1">
                                {payload.links.map((lnk: any, lIdx: number) => (
                                  <Link
                                    key={lIdx}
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

                        {/* Workflow Launched quick links */}
                        {payload?.type === "WORKFLOW_LAUNCHED" &&
                          Array.isArray(payload.links) &&
                          (() => {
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
                              isDone &&
                              !hasRecCard &&
                              msg.intent === "AD_SIMULATION" &&
                              !payload.links.some((l: any) => l.path === "/performance?tab=simulation")
                                ? [
                                    ...payload.links,
                                    {
                                      label: "Open Ad Simulation",
                                      path: "/performance?tab=simulation",
                                      id: payload.workflowId,
                                    },
                                  ]
                                : payload.links;
                            return (
                              <div className="mt-2.5 flex flex-wrap gap-2">
                                {fallbackLinks.map((lnk: any, lIdx: number) => (
                                  <Link
                                    key={lIdx}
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

                {optimisticUserPrompt && sending && (
                  <div className="flex flex-col items-end">
                    <div className="max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed bg-indigo-600 text-white">
                      <div className="text-[11px] font-semibold opacity-80 mb-1">You</div>
                      <div className="whitespace-pre-wrap">{optimisticUserPrompt}</div>
                    </div>
                  </div>
                )}

                {(sending || activeRunningWorkflow) && (
                  <div className="flex items-start">
                    <div className="rounded-2xl px-4 py-3 bg-indigo-50 border border-indigo-200 text-xs text-indigo-800 flex items-center gap-2.5">
                      <Loader2 className="h-4 w-4 animate-spin text-indigo-600 shrink-0" />
                      <div>
                        <div className="font-semibold">
                          {sending
                            ? "Agency Manager is reviewing your request..."
                            : `In progress: ${humanizeProgressStep(activeRunningWorkflow?.currentStep)} (${
                                activeRunningWorkflow?.progressPct || 0
                              }%)`}
                        </div>
                        <div className="text-[11px] text-indigo-600/80 mt-0.5">
                          Updates appear automatically as soon as deliverables are ready.
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Chat Composer */}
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
                    {uploading ? <Loader2 className="h-4 w-4 animate-spin text-indigo-600" /> : <Paperclip className="h-4 w-4" />}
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
                    placeholder={`Message your Agency Manager about ${activeBrand?.name || "your brand"}...`}
                    className="flex-1 resize-none px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />

                  <button
                    type="button"
                    onClick={toggleVoiceDictation}
                    title={listening ? "Stop voice dictation" : "Dictate message"}
                    aria-label={listening ? "Stop voice dictation" : "Dictate message"}
                    className={`p-2.5 rounded-xl border cursor-pointer transition-colors shrink-0 h-[44px] ${
                      listening
                        ? "border-rose-300 bg-rose-50 text-rose-600 animate-pulse"
                        : "border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600"
                    }`}
                  >
                    {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </button>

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
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Brand Brain context stays strictly isolated to {activeBrand?.name}. Human approval is enforced for deliverables.
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Slide-over Conversation Threads Drawer */}
      {threadsDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-slate-900/30" onClick={() => setThreadsDrawerOpen(false)} />
          <aside
            ref={threadMenuRef}
            className="relative z-10 w-full max-w-sm bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col"
          >
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/80">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  {activeBrand?.name} {threadViewStatus === "ARCHIVED" ? "Archived" : "Threads"}
                </div>
                <div className="text-[11px] text-slate-500">
                  {loadingThreads ? "Loading..." : `${conversations.length} conversation(s)`}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setThreadMenuOpen((o) => !o)}
                  aria-label="Thread menu"
                  aria-expanded={threadMenuOpen}
                  aria-haspopup="menu"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 cursor-pointer"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setThreadsDrawerOpen(false)}
                  aria-label="Close threads"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {threadMenuOpen && (
              <div
                role="menu"
                aria-label="Thread options"
                className="absolute right-4 top-12 w-56 bg-white border border-slate-200 rounded-xl shadow-lg z-20 py-1 text-xs"
              >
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

            <div className="px-3 py-2 border-b border-slate-100 flex gap-1.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setThreadViewStatus("ACTIVE")}
                className={`flex-1 py-1.5 rounded-lg transition-colors cursor-pointer ${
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
                className={`flex-1 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  threadViewStatus === "ARCHIVED"
                    ? "bg-amber-50 text-amber-800 border border-amber-200"
                    : "text-slate-500 hover:bg-slate-50"
                }`}
              >
                Archived
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {loadingThreads && conversations.length === 0 ? (
                <div className="p-6 text-xs text-slate-500 flex items-center justify-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                  Loading threads...
                </div>
              ) : conversations.length === 0 ? (
                <div className="p-6 text-xs text-slate-500 text-center space-y-2">
                  <div>
                    {threadViewStatus === "ARCHIVED"
                      ? "No archived threads for this brand."
                      : "No conversations yet for this brand."}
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
                      if (renamingConvId !== conv.id) openExistingThread(conv.id);
                    }}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer group ${
                      activeConvId === conv.id && viewMode === "chat"
                        ? "bg-indigo-50/70 border-l-2 border-indigo-600"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    {renamingConvId === conv.id ? (
                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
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
                        <div
                          className="flex items-center gap-1 opacity-70 group-hover:opacity-100 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => startRenameConversation(conv)}
                            title="Rename"
                            className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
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
                            <button
                              onClick={() => archiveConversation(conv.id)}
                              title="Archive"
                              className="p-0.5 text-slate-400 hover:text-amber-700 cursor-pointer"
                            >
                              <Archive className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            onClick={() => deleteConversation(conv.id)}
                            title="Delete"
                            className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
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
          </aside>
        </div>
      )}
    </div>
  );
}
