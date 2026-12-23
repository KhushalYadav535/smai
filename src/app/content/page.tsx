"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Loader2,
  PenTool,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { StatusBadge } from "@/components/StatusBadge";
import { apiRequest, resolveAssetPreviewSrc, resolveAssetUrl } from "@/lib/api";
import { useWorkspace } from "@/lib/workspaceContext";

interface CreativeAsset {
  id: string;
  originalFilename: string;
  mimeType: string;
  width?: number;
  height?: number;
  checksum?: string;
  contentItemId?: string | null;
  source: string;
  signedUrl: string;
  publicUrl?: string;
  aiMetadata?: {
    conceptTitle?: string;
    subtitle?: string;
    keyHighlight?: string;
    visualDirection?: string;
    paletteHint?: string;
    captionSuggestion?: string;
    altText?: string;
    tagsSuggestion?: string[];
    confirmed?: boolean;
    svgContent?: string;
    renderMode?: string;
    degradedReason?: string;
    groundingStatus?: string;
    qaWarnings?: string[];
    [key: string]: any;
  };
}

function wrapSvgLines(text: string, maxChars: number, maxLines: number): string[] {
  const cleanText = String(text || "")
    .replace(/(?:\.\.\.|…)+$/g, "")
    .trim();
  const words = cleanText.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = "";
  let overflow = false;
  for (const word of words) {
    const safeWord = word.length > maxChars ? word.slice(0, maxChars) : word;
    if (!current) {
      current = safeWord;
    } else if (`${current} ${safeWord}`.length <= maxChars) {
      current = `${current} ${safeWord}`;
    } else {
      lines.push(current);
      if (lines.length >= maxLines) {
        overflow = true;
        current = "";
        break;
      }
      current = safeWord;
    }
  }
  if (current) {
    if (lines.length < maxLines) {
      lines.push(current);
    } else {
      overflow = true;
    }
  }
  if (overflow && lines.length > 0) {
    const lastIdx = lines.length - 1;
    let last = lines[lastIdx];
    if (last.length + 3 > maxChars) {
      const trimmedWords = last.split(" ");
      while (trimmedWords.length > 1 && trimmedWords.join(" ").length + 3 > maxChars) {
        trimmedWords.pop();
      }
      last = trimmedWords.join(" ");
      if (last.length + 3 > maxChars) {
        last = last.slice(0, Math.max(1, maxChars - 3));
      }
    }
    lines[lastIdx] = `${last}...`;
  }
  return lines.slice(0, maxLines);
}

function AssetThumbnail({ asset, heightClass = "h-44" }: { asset: CreativeAsset; heightClass?: string }) {
  const meta = asset.aiMetadata;
  const isSvgAsset = asset.mimeType === "image/svg+xml";

  if (isSvgAsset && meta) {
    const rawMetaTitle = meta.headline || meta.rawHeadline || meta.conceptTitle || asset.originalFilename.replace(/\.[^.]+$/, "");
    const title = String(rawMetaTitle || "Brand Visual Concept").replace(/(?:\.\.\.|…)+\s*$/g, "").trim();
    const subtext = String(meta.subtext || meta.keyHighlight || meta.subtitle || meta.captionSuggestion || meta.altText || "");
    const brandLabel = String(meta.brandName || "Brand Concept").slice(0, 24);
    const ctaLabel = String(meta.ctaText || "Learn More").slice(0, 18);
    const accent = /^#[0-9a-fA-F]{3,8}$/.test(String(meta.accentColor || ""))
      ? String(meta.accentColor)
      : "#4F46E5";
    const titleLines = wrapSvgLines(title, 32, 3);
    const subLines = wrapSvgLines(subtext, 50, 3);
    const line1 = titleLines[0] || "";
    const line2 = titleLines[1] || "";
    const line3 = titleLines[2] || "";
    const sub1 = subLines[0] || "";
    const sub2 = subLines[1] || "";
    const sub3 = subLines[2] || "";
    const titleFont = titleLines.length >= 3 ? 16 : titleLines.length === 2 ? 18 : 21;
    const subBaseY = titleLines.length >= 3 ? 174 : line2 ? 162 : 140;

    return (
      <div className={`${heightClass} w-full bg-slate-50 flex items-center justify-center overflow-hidden p-1.5`}>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 600 340"
          role="img"
          aria-label={meta.altText || title}
          className="w-full h-full rounded-lg"
        >
          <defs>
            <linearGradient id={`bg-${asset.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="55%" stopColor="#EEF2FF" />
              <stop offset="100%" stopColor="#E0E7FF" />
            </linearGradient>
          </defs>
          <rect width="600" height="340" rx="14" fill={`url(#bg-${asset.id})`} />
          <circle cx="530" cy="68" r="95" fill={accent} opacity="0.14" />
          <circle cx="72" cy="300" r="70" fill={accent} opacity="0.08" />
          <rect x="24" y="24" width="552" height="292" rx="16" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
          <rect x="408" y="44" width="144" height="252" rx="12" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1" />
          <circle cx="480" cy="138" r="46" fill={accent} opacity="0.14" />
          <circle cx="480" cy="138" r="26" fill={accent} opacity="0.26" />
          <rect x="438" y="204" width="84" height="8" rx="4" fill="#CBD5E1" />
          <rect x="452" y="220" width="56" height="6" rx="3" fill="#E2E8F0" />
          <circle cx="458" cy="264" r="7" fill={accent} />
          <circle cx="480" cy="264" r="7" fill="#0F172A" />
          <circle cx="502" cy="264" r="7" fill="#38BDF8" />
          <rect x="46" y="46" width="150" height="24" rx="12" fill={accent} opacity="0.14" />
          <text x="121" y="62" fontFamily="Inter, Arial, sans-serif" fontSize="11" fontWeight="700" fill={accent} textAnchor="middle">
            {brandLabel}
          </text>
          <text x="46" y={titleLines.length >= 3 ? 98 : line2 ? 104 : 112} fontFamily="Inter, Arial, sans-serif" fontSize={titleFont} fontWeight="700" fill="#0F172A">
            {line1}
          </text>
          {line2 && (
            <text x="46" y={titleLines.length >= 3 ? 120 : 130} fontFamily="Inter, Arial, sans-serif" fontSize={titleFont} fontWeight="700" fill="#0F172A">
              {line2}
            </text>
          )}
          {line3 && (
            <text x="46" y="142" fontFamily="Inter, Arial, sans-serif" fontSize={titleFont} fontWeight="700" fill="#0F172A">
              {line3}
            </text>
          )}
          {sub1 && (
            <text x="46" y={subBaseY} fontFamily="Inter, Arial, sans-serif" fontSize="12" fill="#475569">
              {sub1}
            </text>
          )}
          {sub2 && (
            <text x="46" y={subBaseY + 17} fontFamily="Inter, Arial, sans-serif" fontSize="12" fill="#475569">
              {sub2}
            </text>
          )}
          {sub3 && (
            <text x="46" y={subBaseY + 34} fontFamily="Inter, Arial, sans-serif" fontSize="12" fill="#475569">
              {sub3}
            </text>
          )}
          <rect x="46" y="250" width="128" height="32" rx="8" fill={accent} />
          <text x="110" y="270" fontFamily="Inter, Arial, sans-serif" fontSize="12" fontWeight="600" fill="#FFFFFF" textAnchor="middle">
            {ctaLabel}
          </text>
          <text x="388" y="270" fontFamily="Inter, Arial, sans-serif" fontSize="10" fill="#94A3B8" textAnchor="end">
            AI Concept Card • Template Preview
          </text>
        </svg>
      </div>
    );
  }

  const [imgState, setImgState] = useState<"loading" | "loaded" | "error">("loading");
  const imgRef = useRef<HTMLImageElement | null>(null);
  const loadedSrcRef = useRef<string | null>(null);
  const previewSrc = resolveAssetPreviewSrc(asset);
  const directUrl = resolveAssetUrl(asset.signedUrl || "");

  const syncDecodedState = useCallback(
    (el: HTMLImageElement | null) => {
      imgRef.current = el;
      if (!el) return;
      if (el.complete) {
        if (el.naturalWidth > 0) {
          loadedSrcRef.current = previewSrc;
          setImgState("loaded");
        } else {
          setImgState("error");
        }
      } else if (typeof el.decode === "function") {
        el.decode()
          .then(() => {
            if (imgRef.current === el) {
              loadedSrcRef.current = previewSrc;
              setImgState("loaded");
            }
          })
          .catch(() => {
            if (imgRef.current === el && el.complete && el.naturalWidth === 0) {
              setImgState("error");
            }
          });
      }
    },
    [previewSrc]
  );

  useEffect(() => {
    // Z131 / Z156 / Z176: Never revert an already-decoded previewSrc back to "loading" and clear promptly once complete/decoded.
    if (loadedSrcRef.current === previewSrc) {
      setImgState("loaded");
      return;
    }
    const el = imgRef.current;
    if (el && el.complete) {
      if (el.naturalWidth > 0) {
        loadedSrcRef.current = previewSrc;
        setImgState("loaded");
      } else {
        setImgState("error");
      }
      return;
    }
    setImgState("loading");
    let cancelled = false;
    if (el && typeof el.decode === "function") {
      el.decode()
        .then(() => {
          if (!cancelled) {
            loadedSrcRef.current = previewSrc;
            setImgState("loaded");
          }
        })
        .catch(() => {
          if (!cancelled && el.complete && el.naturalWidth === 0) {
            setImgState("error");
          }
        });
    }
    const timer = setTimeout(() => {
      setImgState((curr) => (curr === "loading" ? "error" : curr));
    }, 6000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [previewSrc]);

  return (
    <div className={`${heightClass} relative w-full shrink-0 bg-slate-100 flex items-center justify-center overflow-hidden`}>
      {imgState === "loading" && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-slate-100 text-slate-400 animate-pulse">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span className="text-[10px] font-medium">Loading preview...</span>
        </div>
      )}
      {imgState === "error" ? (
        <div className="w-full h-full px-3 flex flex-col items-center justify-center text-center gap-1 bg-slate-100 text-slate-600">
          <span className="text-xs font-semibold truncate max-w-full">{asset.originalFilename || "Creative Asset"}</span>
          <span className="text-[10px] text-slate-500">
            Preview unavailable ({asset.mimeType || "image"}) — timed out or failed to decode.
          </span>
          {directUrl && (
            <a
              href={directUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[10px] font-semibold text-indigo-600 hover:underline"
            >
              Open signed URL
            </a>
          )}
        </div>
      ) : (
        <img
          ref={syncDecodedState}
          key={`${asset.id}:${previewSrc}`}
          src={previewSrc}
          loading="eager"
          onLoad={() => {
            loadedSrcRef.current = previewSrc;
            setImgState("loaded");
          }}
          onError={() => setImgState("error")}
          alt={asset.originalFilename}
          className={`w-full h-full transition-opacity ${imgState === "loaded" ? "opacity-100" : "opacity-0"} ${
            asset.mimeType === "image/svg+xml" ? "object-contain p-1.5" : "object-cover"
          }`}
        />
      )}
    </div>
  );
}

interface ContentVersion {
  id: string;
  version: number;
  coreCopy: string;
  platformVariants: Array<{
    platform: string;
    copy: string;
    cta: string;
    hashtags: string[];
    formatTip?: string;
  }>;
  cta?: string;
  hashtags: string[];
  creativeBrief?: string;
  rationale?: string;
  qualityGateStatus?: string;
  qualityChecks: Array<{ check: string; status: string; detail: string }>;
  status: string;
}

interface ContentItem {
  id: string;
  topic: string;
  objective: string;
  origin?: string;
  needsReviewReason?: string;
  contentType: string;
  platforms: string[];
  status: string;
  currentVersion: number;
  scheduledFor?: string | null;
  campaign?: { id: string; name: string } | null;
  contentPlan?: { id: string; title: string } | null;
  postRecords?: Array<{ id: string; platform: string; postedAt: string; postUrl?: string; notes?: string }>;
  versions: ContentVersion[];
  assets: CreativeAsset[];
}

const CHAR_LIMITS: Record<string, number> = {
  LINKEDIN: 3000,
  INSTAGRAM: 2200,
  FACEBOOK: 63206,
  X: 280,
};

export default function ContentStudioPage() {
  const { activeBrand, user: currentUser, refreshWorkspace, adjustPendingApprovals } = useWorkspace();
  const isViewer = currentUser?.role === "VIEWER";
  const [tab, setTab] = useState<"library" | "plans" | "calendar" | "assets">("library");
  const [readinessView, setReadinessView] = useState(false);
  const [items, setItems] = useState<ContentItem[]>([]);
  const [contentPlans, setContentPlans] = useState<any[]>([]);
  const [assets, setAssets] = useState<CreativeAsset[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  selectedIdRef.current = selectedId;
  const [selectedVer, setSelectedVer] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadedBrandId, setLoadedBrandId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [planObjective, setPlanObjective] = useState("");
  const [planCadence, setPlanCadence] = useState("3");
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [confirmingAssetId, setConfirmingAssetId] = useState<string | null>(null);
  const [queueingPostId, setQueueingPostId] = useState<string | null>(null);
  const [regeneratingVariants, setRegeneratingVariants] = useState(false);
  const [generatingVisual, setGeneratingVisual] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const creatingRef = useRef(false);
  const generatingPlanRef = useRef(false);
  const regeneratingRef = useRef(false);
  const generatingVisualRef = useRef(false);
  const savingEditRef = useRef(false);
  const [editing, setEditing] = useState(false);
  const [editCopy, setEditCopy] = useState("");
  const [editCta, setEditCta] = useState("");
  const [editHashtags, setEditHashtags] = useState("");
  const [editSchedule, setEditSchedule] = useState("");
  const [editVariants, setEditVariants] = useState<any[]>([]);
  const [autoAdaptVariants, setAutoAdaptVariants] = useState(true);
  const [variantsEditedManually, setVariantsEditedManually] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingIds, setDeletingIds] = useState<Record<string, boolean>>({});
  const isDeleting = (id: string) => Boolean(deletingIds[id]);
  const markDeleting = (id: string, active: boolean) =>
    setDeletingIds((prev) => {
      if (active) return { ...prev, [id]: true };
      const next = { ...prev };
      delete next[id];
      return next;
    });
  const [exportPreview, setExportPreview] = useState<any>(null);
  const [assetPickerOpen, setAssetPickerOpen] = useState(false);
  const [attachingAssetId, setAttachingAssetId] = useState<string | null>(null);
  const [recordingPostItem, setRecordingPostItem] = useState<any | null>(null);
  const [postRecordForm, setPostRecordForm] = useState({ platform: "LINKEDIN", postUrl: "", notes: "", postedAt: "" });
  const [recordingPost, setRecordingPost] = useState(false);
  const [editingSlot, setEditingSlot] = useState<{
    planId: string;
    index: number;
    dayLabel: string;
    platform: string;
    pillar: string;
    contentType: string;
    topic: string;
  } | null>(null);
  const [savingSlot, setSavingSlot] = useState(false);
  const [submittingPlanId, setSubmittingPlanId] = useState<string | null>(null);
  const [batchApprovingPlanId, setBatchApprovingPlanId] = useState<string | null>(null);
  const [planFormError, setPlanFormError] = useState("");
  const [createContentError, setCreateContentError] = useState("");
  const [banner, setBanner] = useState("");
  const [error, setError] = useState("");
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const confirmBusyRef = useRef(false);
  const autoSyncPrefRef = useRef<Record<string, boolean>>({});

  const [form, setForm] = useState({
    topic: "",
    objective: "",
    coreCopy: "",
    cta: "",
    hashtags: "",
    contentPlanId: "" as string,
    slotId: "" as string,
    contentType: "SINGLE_IMAGE",
    platforms: ["LINKEDIN", "INSTAGRAM"],
    scheduledFor: "",
    generateWithAi: true,
    generateVisualCard: true,
    submitForApproval: true,
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const t = sp.get("tab");
      if (t === "library" || t === "plans" || t === "calendar" || t === "assets") {
        setTab(t);
      }
      if (sp.get("readiness") === "1") {
        setReadinessView(true);
      }
    }
  }, []);

  useEffect(() => {
    if (!exportPreview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportPreview(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [exportPreview]);

  const loadContent = useCallback(async (silent = false) => {
    const brandId = activeBrand?.id;
    if (!brandId) return;
    if (!silent) setLoading(true);
    try {
      const [contentRes, assetsRes, plansRes] = await Promise.all([
        apiRequest<{ contentItems: ContentItem[] }>(`/brands/${brandId}/content`),
        apiRequest<{ assets: CreativeAsset[] }>(`/brands/${brandId}/assets`),
        apiRequest<{ contentPlans: any[] }>(`/brands/${brandId}/content-plans`),
      ]);
      setItems(contentRes.contentItems || []);
      setAssets(assetsRes.assets || []);
      setContentPlans(plansRes.contentPlans || []);
      setLoadedBrandId(brandId);
      if (contentRes.contentItems.length > 0) {
        const currentSelected = selectedIdRef.current;
        const target =
          contentRes.contentItems.find((i) => i.id === currentSelected) || contentRes.contentItems[0];
        setSelectedId(target.id);
        setSelectedVer(target.currentVersion);
      } else {
        setSelectedId(null);
        setSelectedVer(null);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load Content Studio.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [activeBrand?.id]);

  useEffect(() => {
    setSelectedId(null);
    loadContent(false);
  }, [activeBrand?.id, loadContent]);

  const activeItem = items.find((i) => i.id === selectedId) || null;
  // Z120: Auto-sync selectedVer whenever an item is first shown or its latest currentVersion advances,
  // while still letting operators click older version pills manually.
  const lastSeenVersionByItemRef = useRef<Record<string, number>>({});
  useEffect(() => {
    if (!activeItem) return;
    const prevSeen = lastSeenVersionByItemRef.current[activeItem.id];
    if (prevSeen === undefined || activeItem.currentVersion > prevSeen) {
      lastSeenVersionByItemRef.current[activeItem.id] = activeItem.currentVersion;
      setSelectedVer(activeItem.currentVersion);
    }
  }, [activeItem?.id, activeItem?.currentVersion]);
  const activeVersion =
    activeItem?.versions.find((v) => v.version === selectedVer) ||
    activeItem?.versions.find((v) => v.version === activeItem.currentVersion) ||
    activeItem?.versions[0] ||
    null;
  const latestApprovedVersion =
    activeItem?.versions.find((v) => ["APPROVED", "READY"].includes(v.status)) || null;
  const exportableVersionNum =
    activeVersion && ["APPROVED", "READY"].includes(activeVersion.status)
      ? activeVersion.version
      : latestApprovedVersion?.version ?? (activeItem && ["APPROVED", "READY"].includes(activeItem.status) ? activeItem.currentVersion : null);
  const exportDisabledReason = !exportableVersionNum
    ? "Approve a content version in Approvals first to enable export."
    : "";
  const activeAssetQaWarnings = (activeItem?.assets || [])
    .filter(
      (a) =>
        a.aiMetadata?.groundingStatus === "WARNING" ||
        (Array.isArray(a.aiMetadata?.qaWarnings) && a.aiMetadata.qaWarnings.length > 0)
    )
    .map((a) => {
      const warns =
        Array.isArray(a.aiMetadata?.qaWarnings) && a.aiMetadata.qaWarnings.length > 0
          ? a.aiMetadata.qaWarnings.join(" ")
          : "Flagged by visual grounding QA check.";
      return `${a.originalFilename}: ${warns}`;
    });

  async function handleCreateContent(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBrand || creatingRef.current) return;
    const missing: string[] = [];
    if (!form.topic.trim()) missing.push("Topic / Idea");
    if (!Array.isArray(form.platforms) || form.platforms.length === 0) missing.push("at least one Platform");
    if (!form.generateWithAi && !form.coreCopy.trim()) missing.push("Core Copy (manual mode)");
    if (!form.generateWithAi && form.submitForApproval && !form.cta.trim()) missing.push("Call to Action (CTA)");
    if (missing.length > 0) {
      setBanner("");
      setError("");
      setCreateContentError(`Required Content field(s) missing: ${missing.join(", ")}.`);
      return;
    }
    setCreateContentError("");
    creatingRef.current = true;
    setCreating(true);
    setError("");
    setBanner("");
    try {
      const submittedForApproval = Boolean(form.submitForApproval);
      const parsedHashtags = form.hashtags
        .split(/[\s,]+/)
        .map((h) => h.trim())
        .filter(Boolean)
        .map((h) => (h.startsWith("#") ? h : `#${h}`));
      const res = await apiRequest<{
        contentItem: ContentItem;
        autonomy?: { autoApproved?: boolean; routedToHumanReview?: boolean; reason?: string; autonomyLevel?: string; queuedJobs?: any[] };
        visualCardError?: string;
      }>(`/brands/${activeBrand.id}/content`, {
        method: "POST",
        timeoutMs: form.generateWithAi || form.generateVisualCard ? 95000 : 45000,
        body: {
          topic: form.topic,
          objective: form.objective,
          coreCopy: form.coreCopy || undefined,
          cta: form.cta || undefined,
          hashtags: parsedHashtags.length > 0 ? parsedHashtags : undefined,
          contentType: form.contentType,
          contentPlanId: form.contentPlanId || null,
          slotId: form.slotId || null,
          platforms: Array.from(new Set(form.platforms)),
          scheduledFor: form.scheduledFor || null,
          generateWithAi: form.generateWithAi,
          generateVisualCard: form.generateVisualCard,
          submitForApproval: form.submitForApproval,
        },
      });
      setCreateOpen(false);
      setForm({ ...form, topic: "", objective: "", coreCopy: "", cta: "", hashtags: "", contentPlanId: "", slotId: "" });
      setItems((prev) => [res.contentItem, ...prev.filter((i) => i.id !== res.contentItem.id)]);
      setSelectedId(res.contentItem.id);
      setSelectedVer(res.contentItem.currentVersion);
      if (res.visualCardError) {
        setError(`Post "${res.contentItem.topic}" was created, but the visual concept card failed: ${res.visualCardError}`);
      }
      if (res.autonomy?.autoApproved) {
        const queuedCount = Array.isArray(res.autonomy.queuedJobs) ? res.autonomy.queuedJobs.length : 0;
        setBanner(
          `Auto-approved (${res.autonomy.autonomyLevel}) — "${res.contentItem.topic}" v${res.contentItem.currentVersion}${
            queuedCount > 0 ? ` and queued ${queuedCount} publish job(s).` : "."
          }`
        );
      } else if (res.autonomy?.routedToHumanReview && res.autonomy?.reason) {
        setBanner(
          `Created "${res.contentItem.topic}" v${res.contentItem.currentVersion} — held for human review: ${res.autonomy.reason}`
        );
        if (submittedForApproval) adjustPendingApprovals(activeBrand.id, 1);
      } else {
        setBanner(`Created "${res.contentItem.topic}" v${res.contentItem.currentVersion}.`);
        if (submittedForApproval) adjustPendingApprovals(activeBrand.id, 1);
      }
      loadContent(true);
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Failed to generate content.");
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  }

  async function handleUploadImage(e: React.ChangeEvent<HTMLInputElement>, attachToItem = false) {
    const file = e.target.files?.[0];
    if (!file || !activeBrand) return;
    setUploadingAsset(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("brandId", activeBrand.id);
      if (attachToItem && activeItem) {
        fd.append("contentItemId", activeItem.id);
      }
      fd.append("runAiAnalysis", "true");

      const uploadRes = await apiRequest<{ asset?: CreativeAsset; deduplicated?: boolean }>("/assets/upload", {
        method: "POST",
        body: fd,
        isFormData: true,
      });
      if (uploadRes.asset) {
        setAssets((prev) => [uploadRes.asset!, ...prev.filter((a) => a.id !== uploadRes.asset!.id)]);
        if (attachToItem && activeItem) {
          setItems((prev) =>
            prev.map((it) =>
              it.id === activeItem.id
                ? {
                    ...it,
                    assets: [
                      uploadRes.asset!,
                      ...(it.assets || []).filter((a) => a.id !== uploadRes.asset!.id),
                    ],
                  }
                : it
            )
          );
        }
      }
      setBanner(
        uploadRes.deduplicated
          ? attachToItem && activeItem
            ? `Identical asset "${uploadRes.asset?.originalFilename || file.name}" already exists — reused and attached to "${activeItem.topic}".`
            : `Identical asset "${uploadRes.asset?.originalFilename || file.name}" already exists — reused.`
          : attachToItem && activeItem
          ? `Attached "${file.name}" to "${activeItem.topic}".`
          : `Uploaded "${file.name}" with draft AI caption & tag suggestions.`
      );
      await loadContent(true);
    } catch (err: any) {
      setError(err?.message || "Image upload failed.");
    } finally {
      setUploadingAsset(false);
      e.target.value = "";
    }
  }

  async function attachExistingAsset(assetId: string) {
    if (!activeItem || attachingAssetId) return;
    setAttachingAssetId(assetId);
    setError("");
    try {
      const res = await apiRequest<{ asset?: CreativeAsset; contentItem?: ContentItem }>(
        `/content/${activeItem.id}/assets`,
        { method: "POST", body: { assetId } }
      );
      if (res.contentItem) {
        setItems((prev) => prev.map((i) => (i.id === res.contentItem!.id ? res.contentItem! : i)));
      }
      // Z208: Immediately sync Creative Assets list & count when attaching/re-attaching without waiting for reload.
      if (res.asset) {
        setAssets((prev) => [res.asset!, ...prev.filter((a) => a.id !== res.asset!.id)]);
      }
      setAssetPickerOpen(false);
      setBanner(`Attached "${res.asset?.originalFilename || "asset"}" to "${activeItem.topic}".`);
      loadContent(true).catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Could not attach asset.");
    } finally {
      setAttachingAssetId(null);
    }
  }

  async function confirmAssetMetadata(assetId: string) {
    if (confirmingAssetId) return;
    setConfirmingAssetId(assetId);
    setError("");
    try {
      await apiRequest(`/assets/${assetId}/confirm-metadata`, { method: "POST", body: {} });
      // Z79: Immediately flip confirmed badge & show confirmation banner
      setAssets((prev) =>
        prev.map((a) =>
          a.id === assetId
            ? { ...a, aiMetadata: { ...(a.aiMetadata || {}), confirmed: true } }
            : a
        )
      );
      setItems((prev) =>
        prev.map((it) => ({
          ...it,
          assets: (it.assets || []).map((a) =>
            a.id === assetId
              ? { ...a, aiMetadata: { ...(a.aiMetadata || {}), confirmed: true } }
              : a
          ),
        }))
      );
      setBanner("AI caption & tags confirmed.");
      await loadContent(true);
    } catch (err: any) {
      setError(err?.message || "Failed to confirm metadata.");
    } finally {
      setConfirmingAssetId(null);
    }
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeItem || savingEditRef.current) return;
    savingEditRef.current = true;
    setSavingEdit(true);
    setError("");
    setBanner("");
    const shouldAutoSyncVariants = autoAdaptVariants && !variantsEditedManually;
    try {
      const parsedHashtags = editHashtags
        .split(/[\s,]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => (t.startsWith("#") ? t : `#${t}`));
      const res = await apiRequest<{ contentItem: ContentItem }>(`/content/${activeItem.id}`, {
        method: "PATCH",
        body: {
          coreCopy: editCopy,
          cta: editCta,
          hashtags: parsedHashtags,
          syncVariantsFromCore: shouldAutoSyncVariants,
          platformVariants: shouldAutoSyncVariants
            ? undefined
            : editVariants.length
              ? editVariants
              : undefined,
          scheduledFor: editSchedule || null,
          expectedVersion: activeItem.currentVersion,
        },
      });
      setEditing(false);
      autoSyncPrefRef.current[res.contentItem.id] = shouldAutoSyncVariants;
      setItems((prev) => prev.map((i) => (i.id === res.contentItem.id ? res.contentItem : i)));
      setSelectedVer(res.contentItem.currentVersion);
      setBanner(
        variantsEditedManually
          ? `Saved v${res.contentItem.currentVersion} (${res.contentItem.status}) with manually edited platform variants.`
          : shouldAutoSyncVariants
          ? `Saved v${res.contentItem.currentVersion} (${res.contentItem.status}) with synced platform variants.`
          : `Saved v${res.contentItem.currentVersion} (${res.contentItem.status}) — platform variants kept unchanged (auto-sync OFF).`
      );
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Update failed.");
    } finally {
      savingEditRef.current = false;
      setSavingEdit(false);
    }
  }

  function deleteContentItem(contentId: string) {
    if (isDeleting(contentId)) return;
    const targetTopic = items.find((i) => i.id === contentId)?.topic || "this content item";
    setConfirmState({
      title: "Delete Content Item",
      description: `Delete content item "${targetTopic}" and all versions? This cannot be undone.`,
      confirmLabel: "Delete Content",
      action: async () => {
        if (isDeleting(contentId)) return;
        markDeleting(contentId, true);
        setError("");
        if (selectedId === contentId) {
          setSelectedId(null);
          setSelectedVer(null);
        }
        setItems((prev) => prev.filter((i) => i.id !== contentId));
        try {
          await apiRequest(`/content/${contentId}`, { method: "DELETE", timeoutMs: 30000 });
          setBanner("Content item deleted.");
          loadContent(true).catch(() => {});
          refreshWorkspace().catch(() => {});
        } catch (err: any) {
          setError(err?.message || "Failed to delete content item.");
          loadContent(true).catch(() => {});
        } finally {
          markDeleting(contentId, false);
        }
      },
    });
  }

  function deleteContentPlan(planId: string) {
    if (isDeleting(planId)) return;
    const targetTitle = contentPlans.find((p) => p.id === planId)?.title || "this content plan";
    setConfirmState({
      title: "Delete Content Plan",
      description: `Delete content plan "${targetTitle}"? This cannot be undone.`,
      confirmLabel: "Delete Plan",
      action: async () => {
        if (isDeleting(planId)) return;
        markDeleting(planId, true);
        setError("");
        setContentPlans((prev) => prev.filter((p) => p.id !== planId));
        try {
          await apiRequest(`/content-plans/${planId}`, { method: "DELETE", timeoutMs: 30000 });
          setBanner("Content plan deleted.");
          loadContent(true).catch(() => {});
        } catch (err: any) {
          setError(err?.message || "Failed to delete content plan.");
          loadContent(true).catch(() => {});
        } finally {
          markDeleting(planId, false);
        }
      },
    });
  }

  async function submitPlanForApproval(planId: string) {
    if (submittingPlanId) return;
    setSubmittingPlanId(planId);
    setError("");
    try {
      await apiRequest(`/content-plans/${planId}/submit`, { method: "POST" });
      setBanner("Content plan submitted for human review & approval.");
      await loadContent(true);
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Could not submit content plan.");
    } finally {
      setSubmittingPlanId(null);
    }
  }

  async function batchApprovePlanContent(planId: string) {
    if (!activeBrand || batchApprovingPlanId) return;
    setBatchApprovingPlanId(planId);
    setError("");
    setBanner("Approving drafted posts in this content plan...");
    try {
      const res = await apiRequest<{ decidedCount: number }>(`/brands/${activeBrand.id}/content/approve-batch`, {
        method: "POST",
        body: { contentPlanId: planId, comments: "Batch approved from Content Plans." },
      });
      setBanner(`Approved ${res.decidedCount} pending content item(s) for manual export.`);
      await loadContent(true);
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Batch approval failed.");
    } finally {
      setBatchApprovingPlanId(null);
    }
  }

  async function submitRecordPosted(e: React.FormEvent) {
    e.preventDefault();
    if (!recordingPostItem || recordingPost) return;
    setRecordingPost(true);
    setError("");
    try {
      await apiRequest(`/content/${recordingPostItem.id}/record-posted`, {
        method: "POST",
        body: {
          platform: postRecordForm.platform,
          postUrl: postRecordForm.postUrl || null,
          notes: postRecordForm.notes || null,
          ...(postRecordForm.postedAt
            ? { postedAt: new Date(postRecordForm.postedAt).toISOString() }
            : {}),
        },
      });
      setBanner(`Recorded "${recordingPostItem.topic}" as posted on ${postRecordForm.platform}.`);
      setRecordingPostItem(null);
      setPostRecordForm({ platform: "LINKEDIN", postUrl: "", notes: "", postedAt: "" });
      await loadContent(true);
    } catch (err: any) {
      setError(err?.message || "Could not record live post.");
    } finally {
      setRecordingPost(false);
    }
  }

  function deleteAsset(assetId: string) {
    if (isDeleting(assetId)) return;
    const assetName = assets.find((a) => a.id === assetId)?.originalFilename || "this creative asset";
    setConfirmState({
      title: "Delete Creative Asset",
      description: `Delete creative asset "${assetName}"? This cannot be undone.`,
      confirmLabel: "Delete Asset",
      action: async () => {
        if (isDeleting(assetId)) return;
        markDeleting(assetId, true);
        setError("");
        setAssets((prev) => prev.filter((a) => a.id !== assetId));
        try {
          await apiRequest(`/assets/${assetId}`, { method: "DELETE", timeoutMs: 30000 });
          setBanner("Creative asset deleted.");
          loadContent(true).catch(() => {});
        } catch (err: any) {
          setError(err?.message || "Failed to delete asset.");
          loadContent(true).catch(() => {});
        } finally {
          markDeleting(assetId, false);
        }
      },
    });
  }

  async function regenerateVariants() {
    if (!activeItem || regeneratingRef.current) return;
    const prevStatus = activeItem.status;
    const prevVer = activeItem.currentVersion;
    regeneratingRef.current = true;
    setRegeneratingVariants(true);
    setError("");
    setBanner("");
    try {
      const res = await apiRequest<{ contentItem: ContentItem }>(
        `/content/${activeItem.id}/generate-variants`,
        {
          method: "POST",
          body: {
            coreCopy: activeVersion?.coreCopy,
            cta: activeVersion?.cta,
          },
        }
      );
      setItems((prev) => prev.map((i) => (i.id === res.contentItem.id ? res.contentItem : i)));
      setSelectedVer(res.contentItem.currentVersion);
      const nextVer = res.contentItem.currentVersion;
      // Z146: Explain status transition to DRAFT whenever regenerating from APPROVED/READY/IN_REVIEW
      if (["APPROVED", "READY"].includes(prevStatus)) {
        setBanner(
          `Regenerated platform variants as v${nextVer} (DRAFT) — approved v${prevVer} stays immutable and exportable until v${nextVer} is re-approved.`
        );
      } else if (prevStatus === "IN_REVIEW") {
        setBanner(
          `Regenerated platform variants as v${nextVer} (DRAFT) — pending review for v${prevVer} was withdrawn (superseded by v${nextVer}). Submit v${nextVer} when ready.`
        );
      } else {
        setBanner(`Regenerated platform variants as v${nextVer} (DRAFT) — review and submit when ready.`);
      }
    } catch (err: any) {
      setError(err?.message || "Variant regeneration failed.");
    } finally {
      regeneratingRef.current = false;
      setRegeneratingVariants(false);
    }
  }

  async function generateVisualConcept() {
    if (!activeBrand || !activeItem || generatingVisualRef.current) return;
    generatingVisualRef.current = true;
    setGeneratingVisual(true);
    setError("");
    setBanner("");
    try {
      const res = await apiRequest<{ asset?: CreativeAsset; deduplicated?: boolean }>("/assets/generate-concept", {
        method: "POST",
        body: {
          brandId: activeBrand.id,
          contentItemId: activeItem.id,
          headline: activeItem.topic,
          subtext: activeVersion?.cta || activeBrand.positioning || "",
        },
      });
      // Z208: Update Creative Assets list & attached item immediately so Creative Assets (N) updates without reload.
      if (res?.asset) {
        setAssets((prev) => [res.asset!, ...prev.filter((a) => a.id !== res.asset!.id)]);
        setItems((prev) =>
          prev.map((it) =>
            it.id === activeItem.id
              ? {
                  ...it,
                  assets: [res.asset!, ...(it.assets || []).filter((a) => a.id !== res.asset!.id)],
                }
              : it
          )
        );
      }
      setBanner(
        res?.deduplicated
          ? `Identical visual card already exists for "${activeItem.topic}" — reused existing asset.`
          : `Generated and attached a new AI visual concept card to "${activeItem.topic}".`
      );
      loadContent(true).catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Visual concept generation failed.");
    } finally {
      generatingVisualRef.current = false;
      setGeneratingVisual(false);
    }
  }

  async function createPlan(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBrand || generatingPlanRef.current) return;
    if (!planObjective.trim()) {
      setBanner("");
      setError("");
      setPlanFormError("Content Plan objective is required.");
      return;
    }
    const cadenceNum = Number(planCadence || 0);
    if (!Number.isFinite(cadenceNum) || cadenceNum < 1 || cadenceNum > 21) {
      setBanner("");
      setError("");
      setPlanFormError("Posts per week must be between 1 and 21.");
      return;
    }
    setPlanFormError("");
    generatingPlanRef.current = true;
    setGeneratingPlan(true);
    setError("");
    setBanner("");
    try {
      await apiRequest(`/brands/${activeBrand.id}/content-plans`, {
        method: "POST",
        body: { objective: planObjective, cadencePerWeek: Number(planCadence || 3) },
      });
      setPlanObjective("");
      setBanner("Content plan created by Content Strategist.");
      await loadContent(true);
    } catch (err: any) {
      setError(err?.message || "Failed to generate content plan.");
    } finally {
      generatingPlanRef.current = false;
      setGeneratingPlan(false);
    }
  }

  async function submitApproval() {
    if (!activeItem || !activeBrand || submittingRef.current) return;
    const targetItem = activeItem;
    const targetBrandId = activeBrand.id;
    submittingRef.current = true;
    setSubmitting(true);
    setError("");
    setBanner("");
    try {
      const submitRes = await apiRequest<{
        status?: string;
        autonomy?: { autoApproved?: boolean; autonomyLevel?: string; queuedJobs?: any[] };
        qualityGate?: { warnings?: string[]; status?: string };
      }>(`/content/${targetItem.id}/submit`, { method: "POST" });
      const wasAutoApproved = Boolean(submitRes?.autonomy?.autoApproved || submitRes?.status === "APPROVED");
      const nextStatus = wasAutoApproved ? "APPROVED" : "IN_REVIEW";
      setItems((prev) =>
        prev.map((i) =>
          i.id === targetItem.id
            ? {
                ...i,
                status: nextStatus,
                versions: (i.versions || []).map((v) =>
                  v.version === targetItem.currentVersion ? { ...v, status: nextStatus } : v
                ),
              }
            : i
        )
      );
      const warns = submitRes?.qualityGate?.warnings || [];
      if (wasAutoApproved) {
        const queuedCount = Array.isArray(submitRes?.autonomy?.queuedJobs)
          ? submitRes.autonomy.queuedJobs.length
          : 0;
        setBanner(
          `Auto-approved (${submitRes?.autonomy?.autonomyLevel || "L2+"}) — v${targetItem.currentVersion} passed QA${
            queuedCount > 0 ? ` and queued ${queuedCount} publish job(s).` : "."
          }`
        );
      } else {
        setBanner(
          warns.length > 0
            ? `Submitted v${targetItem.currentVersion} for approval. QA warnings: ${warns.join(" · ")}`
            : `Submitted v${targetItem.currentVersion} for approval.`
        );
        adjustPendingApprovals(targetBrandId, 1);
      }
      await loadContent(true);
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Submit failed.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const [exportHoldState, setExportHoldState] = useState<{
    versionNum: number | null;
    message: string;
    warnings: string[];
    acknowledged: boolean;
    busy: boolean;
  } | null>(null);

  async function openExportPackage(versionNum?: number | null, acknowledge = false) {
    if (!activeItem) return;
    setError("");
    setBanner("");
    try {
      const params = new URLSearchParams();
      if (versionNum) params.set("version", String(versionNum));
      if (acknowledge) params.set("acknowledgeVisualWarnings", "true");
      const qs = params.toString() ? `?${params.toString()}` : "";
      const res = await apiRequest<{ exportPackage: any }>(`/content/${activeItem.id}/export${qs}`);
      setExportHoldState(null);
      setExportPreview(res.exportPackage);
    } catch (err: any) {
      const msg = String(err?.message || "Export failed.");
      // Z207: When export is held by AI visual QA warnings, open an explicit in-app acknowledgement dialog (never leak API param names).
      if (/visual qa warning/i.test(msg)) {
        const warns = Array.isArray(err?.details)
          ? err.details.map((w: any) => String(w))
          : activeAssetQaWarnings.length > 0
          ? activeAssetQaWarnings
          : [msg];
        setExportHoldState({
          versionNum: versionNum ?? null,
          message: msg,
          warnings: warns,
          acknowledged: false,
          busy: false,
        });
      } else {
        setError(msg);
      }
    }
  }

  function togglePlatform(p: string) {
    setForm((prev) => ({
      ...prev,
      platforms: prev.platforms.includes(p)
        ? prev.platforms.filter((x) => x !== p)
        : [...prev.platforms, p],
    }));
  }

  return (
    <AppShell
      title="Content Studio"
      subtitle="Generate multi-platform social posts, upload external creatives, manage versions, and prepare ready export packages."
      actions={
        <div className="flex gap-2">
          {!isViewer && (
            <button
              onClick={() => {
                const preferred =
                  activeBrand?.preferredChannels && activeBrand.preferredChannels.length > 0
                    ? activeBrand.preferredChannels
                    : ["LINKEDIN", "INSTAGRAM"];
                // Z152: Always reset form completely when opening Create / Generate Post so prior slot prefills never leak.
                setForm({
                  topic: "",
                  objective: "",
                  coreCopy: "",
                  cta: "",
                  hashtags: "",
                  contentPlanId: "",
                  slotId: "",
                  contentType: "SINGLE_IMAGE",
                  platforms: [...preferred],
                  scheduledFor: "",
                  generateWithAi: true,
                  generateVisualCard: false,
                  submitForApproval: false,
                });
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Create / Generate Post
            </button>
          )}
        </div>
      }
    >
      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-5 border-b border-slate-200 pb-3">
        {[
          { id: "library", label: loading || (activeBrand && loadedBrandId !== activeBrand.id) ? "Content Library" : `Content Library (${items.length})`, icon: PenTool },
          { id: "plans", label: loading || (activeBrand && loadedBrandId !== activeBrand.id) ? "Content Plans" : `Content Plans (${contentPlans.length})`, icon: Sparkles },
          { id: "calendar", label: "Content Calendar", icon: Calendar },
          { id: "assets", label: loading ? "Creative Assets" : `Creative Assets (${assets.length})`, icon: ImageIcon },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => {
                setBanner("");
                setError("");
                setTab(t.id as any);
                // Z136: Refresh plans/content when switching tabs so APPROVED status syncs immediately after /activities approval.
                if (t.id === "plans" || t.id === "library") {
                  loadContent(true).catch(() => {});
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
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

      {readinessView && !loading && (
        <div className="mb-5 p-4 rounded-2xl bg-teal-50/70 border border-teal-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-teal-900 space-y-0.5">
            <div className="font-bold text-sm">Publishing Readiness Overview</div>
            <div>
              {(() => {
                const exportableItems = items.filter(
                  (i) =>
                    ["APPROVED", "READY"].includes(i.status) ||
                    i.versions.some((v) => ["APPROVED", "READY"].includes(v.status))
                );
                return exportableItems.length > 0
                  ? `${exportableItems.length} content item(s) have an APPROVED or READY version ready for manual Export Ready Package.`
                  : "No content versions are APPROVED or READY for export yet. Submit a draft and approve it in Approvals to unlock Export Ready Package.";
              })()}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReadinessView(false)}
            className="px-2.5 py-1 rounded-lg border border-teal-300 bg-white text-xs font-semibold text-teal-800 hover:bg-teal-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading || (activeBrand && loadedBrandId !== activeBrand.id) ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-indigo-600" />
          Loading Content Studio...
        </div>
      ) : tab === "assets" ? (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Upload External Creative (PNG, JPG, WebP)</h2>
              <p className="text-xs text-slate-500">
                Files undergo signature validation, immutable storage, signed URL access, and optional AI caption suggestions.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer">
              {uploadingAsset ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Upload Image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => handleUploadImage(e, false)}
                disabled={uploadingAsset}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {assets.map((asset) => (
              <div
                key={asset.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs flex flex-col"
              >
                <AssetThumbnail asset={asset} heightClass="h-44" />
                <div className="p-4 space-y-2 text-xs flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 truncate">
                        {asset.originalFilename}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {asset.mimeType === "image/svg+xml" && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-semibold">
                            Template Card
                          </span>
                        )}
                        <StatusBadge status={asset.source} />
                      </div>
                    </div>
                    {asset.aiMetadata?.captionSuggestion && (
                      <div className="mt-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div className="font-semibold text-slate-700 mb-0.5">
                          AI Suggestion ({asset.aiMetadata.confirmed ? "Confirmed" : "Draft — Unconfirmed"})
                        </div>
                        <p className="text-slate-600">{asset.aiMetadata.captionSuggestion}</p>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    {asset.aiMetadata && !asset.aiMetadata.confirmed ? (
                      <button
                        disabled={confirmingAssetId === asset.id}
                        onClick={() => confirmAssetMetadata(asset.id)}
                        className="flex-1 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {confirmingAssetId === asset.id ? "Confirming..." : "Confirm AI Caption & Tags"}
                      </button>
                    ) : asset.aiMetadata?.confirmed ? (
                      <span className="flex-1 py-1.5 px-2 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-700 font-semibold text-center">
                        Caption &amp; Tags Confirmed
                      </span>
                    ) : null}
                    <button
                      onClick={() => deleteAsset(asset.id)}
                      disabled={isDeleting(asset.id)}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : tab === "plans" ? (
        <div className="space-y-5">
          <form noValidate onSubmit={createPlan} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Generate Editorial Content Plan</h2>
            {planFormError && (
              <div role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {planFormError}
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-2 text-xs">
              <input
                required
                value={planObjective}
                onChange={(e) => setPlanObjective(e.target.value)}
                placeholder="Objective (e.g., 2-week product education and customer proof series)"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300"
              />
              <input
                type="number"
                min={1}
                max={21}
                value={planCadence}
                onChange={(e) => setPlanCadence(e.target.value)}
                className="w-28 px-3 py-2 rounded-lg border border-slate-300"
                title="Posts per week"
              />
              {!isViewer && (
                <button
                  type="submit"
                  disabled={generatingPlan}
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold cursor-pointer"
                >
                  {generatingPlan ? "Generating..." : "Build Content Plan"}
                </button>
              )}
            </div>
          </form>

          {contentPlans.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
              No content plans created for {activeBrand?.name} yet.
            </div>
          ) : (
            <div className="space-y-4">
              {contentPlans.map((plan) => (
                <div key={plan.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{plan.title}</h3>
                      <p className="text-xs text-slate-500">Cadence: {plan.cadencePerWeek} posts/week • {plan.rationale}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <StatusBadge status={plan.origin || "AGENCY_GENERATED"} />
                      <StatusBadge status={plan.status} />
                      {!isViewer && ["DRAFT", "CHANGES_REQUESTED", "NEEDS_REVIEW"].includes(plan.status) && (
                        <button
                          type="button"
                          onClick={() => submitPlanForApproval(plan.id)}
                          disabled={submittingPlanId === plan.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {submittingPlanId === plan.id ? "Submitting..." : "Submit Plan for Approval"}
                        </button>
                      )}
                      {!isViewer && (plan.status === "APPROVED" ||
                        items.some((i) => i.contentPlan?.id === plan.id && i.status === "IN_REVIEW")) && (
                        <button
                          type="button"
                          onClick={() => batchApprovePlanContent(plan.id)}
                          disabled={batchApprovingPlanId === plan.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {batchApprovingPlanId === plan.id ? "Approving..." : "Batch Approve Drafted Posts"}
                        </button>
                      )}
                      {!isViewer && (
                        <button
                          onClick={() => deleteContentPlan(plan.id)}
                          disabled={isDeleting(plan.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[11px] font-semibold text-rose-700 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      )}
                    </div>
                  </div>
                  {plan.status === "NEEDS_REVIEW" && plan.needsReviewReason && (
                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                      <strong>Review Needed:</strong> {plan.needsReviewReason}
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {(plan.slots?.length ? plan.slots : plan.calendarItems || []).map((slot: any, idx: number) => (
                      <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900">{slot.dayLabel} • {slot.platform}</div>
                          <div className="text-slate-700 mt-0.5">{slot.topic}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">Pillar: {slot.pillar} • {slot.contentType}</div>
                        </div>
                        <div className="flex flex-col gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setForm({
                                ...form,
                                topic: slot.topic,
                                objective: `Execute ${slot.pillar} slot for ${slot.dayLabel}`,
                                coreCopy: "",
                                cta: "",
                                hashtags: "",
                                contentPlanId: plan.id || "",
                                slotId: slot.id || "",
                                contentType: ["TEXT_POST", "SINGLE_IMAGE", "CAROUSEL", "SHORT_VIDEO_SCRIPT", "CAPTION_VARIANTS"].includes(slot.contentType)
                                  ? slot.contentType
                                  : "SINGLE_IMAGE",
                                platforms: [slot.platform || "LINKEDIN"],
                              });
                              setCreateOpen(true);
                            }}
                            className="px-2.5 py-1 rounded bg-indigo-600 text-white font-semibold cursor-pointer"
                          >
                            Draft Post
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingSlot({
                                planId: plan.id,
                                index: idx,
                                dayLabel: slot.dayLabel || "",
                                platform: slot.platform || "LINKEDIN",
                                pillar: slot.pillar || "",
                                contentType: ["TEXT_POST", "SINGLE_IMAGE", "CAROUSEL", "SHORT_VIDEO_SCRIPT", "CAPTION_VARIANTS"].includes(slot.contentType)
                                  ? slot.contentType
                                  : "SINGLE_IMAGE",
                                topic: slot.topic || "",
                              })
                            }
                            className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 font-semibold cursor-pointer"
                          >
                            Edit Slot
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === "calendar" ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Scheduled & Ready Content Calendar</h2>
          {items.length === 0 ? (
            <p className="text-sm text-slate-500">No content items yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {items.map((item) => (
                <div key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{item.topic}</div>
                    <div className="text-xs text-slate-500">
                      Platforms: {(item.platforms || []).join(", ")} •{" "}
                      {item.scheduledFor
                        ? `Target date: ${new Date(item.scheduledFor).toLocaleDateString()}`
                        : "Unscheduled"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={item.status} />
                    <button
                      onClick={() => {
                        setSelectedId(item.id);
                        setTab("library");
                      }}
                      className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                    >
                      Inspect
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <Sparkles className="h-10 w-10 text-indigo-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900">Content Studio is ready</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto mt-1 mb-5">
            Turn one idea into tailored posts across LinkedIn, Instagram, Facebook, and X — with
            version tracking and human approval gates.
          </p>
          <button
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Generate First Content Batch
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 space-y-2.5">
            {items.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setSelectedId(item.id);
                  setSelectedVer(item.currentVersion);
                  setEditing(false);
                }}
                className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-center gap-3 ${
                  activeItem?.id === item.id
                    ? "bg-white border-indigo-400 ring-2 ring-indigo-500/10"
                    : "bg-white border-slate-200 hover:border-slate-300"
                }`}
              >
                {item.assets && item.assets.length > 0 && (
                  <div className="w-16 h-12 rounded-lg overflow-hidden border border-slate-200 shrink-0 bg-slate-50">
                    <AssetThumbnail asset={item.assets[0]} heightClass="h-12" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-sm text-slate-900 leading-snug break-words">{item.topic}</div>
                    <StatusBadge status={item.status} />
                  </div>
                  <div className="text-xs text-slate-500 mt-1.5 flex items-center justify-between">
                    <span>{(item.platforms || []).join(", ")}</span>
                    <span>v{item.currentVersion}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {activeItem && activeVersion && (
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg font-bold text-slate-900">{activeItem.topic}</h2>
                    <StatusBadge status={activeItem.origin || "AGENCY_GENERATED"} />
                    <StatusBadge status={activeVersion.status} />
                    {(activeVersion.qualityGateStatus === "NEEDS_REVIEW" || activeAssetQaWarnings.length > 0) &&
                      activeVersion.status !== "NEEDS_REVIEW" && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-semibold">
                        QA: NEEDS REVIEW
                      </span>
                    )}
                  </div>
                  {(activeVersion.qualityGateStatus === "NEEDS_REVIEW" || activeAssetQaWarnings.length > 0) && (
                    <div
                      role="alert"
                      className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-900"
                    >
                      <strong>QA Hold — NEEDS REVIEW:</strong>{" "}
                      {activeAssetQaWarnings.length > 0
                        ? `Approval and export are held due to AI visual QA warning(s) (${activeAssetQaWarnings.join(" | ")}). Replace the flagged asset or acknowledge the warning before approving/exporting.`
                        : "This content version carries QA grounding warnings requiring human review before approval."}
                    </div>
                  )}
                  {activeItem.status === "NEEDS_REVIEW" && (
                    <div className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                      <strong>Review Needed:</strong> {activeItem.needsReviewReason || "Upstream strategy, campaign, or calendar changed — review copy and resubmit."}
                    </div>
                  )}
                  {Array.isArray(activeItem.postRecords) && activeItem.postRecords.length > 0 && (
                    <div className="mt-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                      <strong>Recorded Posted ({activeItem.postRecords.length}):</strong>{" "}
                      {activeItem.postRecords
                        .slice(0, 3)
                        .map((pr) => `${pr.platform} (${new Date(pr.postedAt).toLocaleDateString()})`)
                        .join(" • ")}
                    </div>
                  )}
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-xs text-slate-500">Version:</span>
                    {activeItem.versions.map((v) => (
                      <button
                        key={v.id}
                        onClick={() => setSelectedVer(v.version)}
                        className={`px-2 py-0.5 rounded text-xs font-semibold cursor-pointer ${
                          activeVersion.version === v.version
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        v{v.version}
                      </button>
                    ))}
                    {activeVersion.version !== activeItem.currentVersion && (
                      <button
                        type="button"
                        onClick={() => setSelectedVer(activeItem.currentVersion)}
                        className="text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-0.5 cursor-pointer"
                      >
                        Viewing v{activeVersion.version} · jump to latest v{activeItem.currentVersion}
                      </button>
                    )}
                  </div>
                </div>

                {!isViewer && (
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" /> Attach Image
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handleUploadImage(e, true)}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setAssetPickerOpen(true)}
                    disabled={assets.length === 0}
                    title={assets.length === 0 ? "Upload an asset in Creative Assets first" : "Attach an existing brand image to this post"}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50 cursor-pointer"
                  >
                    <ImageIcon className="h-3.5 w-3.5" /> Pick Asset
                  </button>
                  <button
                    onClick={regenerateVariants}
                    disabled={regeneratingVariants}
                    title="Creates a new DRAFT version (v+1) without overwriting prior approved versions"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-semibold cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {regeneratingVariants ? "Regenerating..." : "Regenerate Variants"}
                  </button>
                  <button
                    onClick={generateVisualConcept}
                    disabled={generatingVisual}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    {generatingVisual ? "Generating..." : "Visual Card"}
                  </button>
                  <button
                    onClick={() => {
                      const savedPref = autoSyncPrefRef.current[activeItem.id];
                      setEditCopy(activeVersion.coreCopy);
                      setEditCta(activeVersion.cta || "");
                      setEditHashtags((activeVersion.hashtags || []).join(" "));
                      setEditSchedule(activeItem.scheduledFor ? activeItem.scheduledFor.slice(0, 10) : "");
                      setEditVariants((activeVersion.platformVariants || []).map((v) => ({ ...v })));
                      setAutoAdaptVariants(savedPref !== undefined ? savedPref : true);
                      setVariantsEditedManually(false);
                      setEditing(true);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    {["DRAFT", "CHANGES_REQUESTED"].includes(activeItem.status)
                      ? "Edit Draft"
                      : "Edit (New Draft Version)"}
                  </button>
                  {["DRAFT", "CHANGES_REQUESTED", "NEEDS_REVIEW"].includes(activeItem.status) && (
                    <button
                      type="button"
                      onClick={submitApproval}
                      disabled={submitting}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                    >
                      {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}{" "}
                      {submitting ? "Submitting..." : "Submit"}
                    </button>
                  )}
                  {["APPROVED", "READY"].includes(activeItem.status) && (
                    <>
                      <button
                        type="button"
                        disabled={queueingPostId === activeItem.id}
                        onClick={async () => {
                          if (!activeItem || queueingPostId) return;
                          setQueueingPostId(activeItem.id);
                          setError("");
                          setBanner("");
                          try {
                            const targets = (activeItem.platforms || []).filter((p) =>
                              ["LINKEDIN", "FACEBOOK", "INSTAGRAM", "X"].includes(p)
                            );
                            if (targets.length === 0) {
                              setError("No supported publishing platforms configured on this item.");
                              return;
                            }
                            let createdCount = 0;
                            const scheduledDateIso = activeItem.scheduledFor || undefined;
                            for (const platform of targets) {
                              const res = await apiRequest<{ created?: boolean }>("/publish-queue", {
                                method: "POST",
                                body: {
                                  contentItemId: activeItem.id,
                                  contentVersion: exportableVersionNum || activeItem.currentVersion,
                                  platform,
                                  ...(scheduledDateIso ? { publishAt: scheduledDateIso } : {}),
                                },
                              });
                              if (res.created !== false) createdCount += 1;
                            }
                            const schedNote = scheduledDateIso
                              ? ` (scheduled for ${new Date(scheduledDateIso).toLocaleDateString()})`
                              : "";
                            setBanner(
                              createdCount > 0
                                ? `Queued ${createdCount} new job(s) for ${targets.join(", ")}${schedNote} in Automation & Publish Queue.`
                                : `0 new job(s) added — already queued for ${targets.join(", ")} in Automation & Publish Queue.`
                            );
                            // Z176: Clear "Queueing..." button state immediately upon enqueue success (do not wait on secondary reload).
                            setQueueingPostId(null);
                            loadContent(true).catch(() => {});
                          } catch (err: any) {
                            setError(err?.message || "Failed to queue item for publishing.");
                          } finally {
                            setQueueingPostId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {queueingPostId === activeItem.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}{" "}
                        {queueingPostId === activeItem.id ? "Queueing..." : "Queue for Publish"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPostRecordForm({
                            platform: (activeItem.platforms || ["LINKEDIN"])[0] || "LINKEDIN",
                            postUrl: "",
                            notes: "",
                            postedAt: "",
                          });
                          setRecordingPostItem(activeItem);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Record What Was Posted
                      </button>
                    </>
                  )}
                  <div className="inline-flex flex-col items-end gap-1">
                    <button
                      onClick={() => openExportPackage(exportableVersionNum)}
                      disabled={!exportableVersionNum}
                      aria-label={exportDisabledReason || "Export Ready Package"}
                      title={
                        exportDisabledReason ||
                        (activeAssetQaWarnings.length > 0
                          ? "Export held due to unresolved AI visual QA warning(s) — click to see details"
                          : `Export approved v${exportableVersionNum} ready package`)
                      }
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        exportableVersionNum
                          ? "bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
                          : "bg-slate-100 border border-slate-200 text-slate-400 cursor-not-allowed"
                      }`}
                    >
                      <Download className="h-3.5 w-3.5" />
                      {exportableVersionNum && activeVersion && !["APPROVED", "READY"].includes(activeVersion.status)
                        ? `Export Ready Package (v${exportableVersionNum})`
                        : "Export Ready Package"}
                    </button>
                    {exportDisabledReason && (
                      <span className="text-[10px] text-slate-500 font-medium">{exportDisabledReason}</span>
                    )}
                  </div>
                  <button
                    onClick={() => deleteContentItem(activeItem.id)}
                    disabled={isDeleting(activeItem.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-semibold text-rose-700 disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
                )}
                {isViewer && (
                  <div className="inline-flex flex-col items-end gap-1">
                    <button
                      onClick={() => openExportPackage(exportableVersionNum)}
                      disabled={!exportableVersionNum}
                      aria-label={exportDisabledReason || "Export Ready Package"}
                      title={
                        exportDisabledReason ||
                        (activeAssetQaWarnings.length > 0
                          ? "Export held due to unresolved AI visual QA warning(s) — click to see details"
                          : `Export approved v${exportableVersionNum} ready package`)
                      }
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        exportableVersionNum
                          ? "bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
                          : "bg-slate-100 border border-slate-200 text-slate-400 cursor-not-allowed"
                      }`}
                    >
                      <Download className="h-3.5 w-3.5" /> Export Ready Package
                    </button>
                    {exportDisabledReason && (
                      <span className="text-[10px] text-slate-500 font-medium">{exportDisabledReason}</span>
                    )}
                  </div>
                )}
              </div>

              {editing ? (
                <form onSubmit={saveEdit} className="space-y-3">
                  {error && (
                    <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                      {error}
                    </div>
                  )}
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                    {["DRAFT", "CHANGES_REQUESTED"].includes(activeItem.status)
                      ? "Editing a DRAFT updates the current version in place without creating a new version; submit for approval when ready."
                      : "Editing approved/ready content automatically creates a new DRAFT version requiring re-approval."}
                  </div>
                  <textarea
                    rows={4}
                    value={editCopy}
                    onChange={(e) => setEditCopy(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      value={editCta}
                      onChange={(e) => setEditCta(e.target.value)}
                      placeholder="Call to action"
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                    <input
                      type="date"
                      value={editSchedule}
                      onChange={(e) => setEditSchedule(e.target.value)}
                      className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-600">
                      Hashtags (shown in UI and matched 1:1 in Export JSON)
                    </label>
                    <input
                      value={editHashtags}
                      onChange={(e) => setEditHashtags(e.target.value)}
                      placeholder="#YourBrand #ProductTopic"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
                    />
                  </div>
                  {editVariants.length > 0 && (
                    <div className="space-y-2.5 pt-2 border-t border-slate-200">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-bold text-slate-700">Platform Variant Copy</div>
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={autoAdaptVariants && !variantsEditedManually}
                            onChange={(e) => {
                              setAutoAdaptVariants(e.target.checked);
                              if (e.target.checked) setVariantsEditedManually(false);
                            }}
                            className="rounded border-slate-300 text-indigo-600"
                          />
                          Auto-sync variants from Core Copy
                        </label>
                      </div>
                      {autoAdaptVariants && !variantsEditedManually && (
                        <p className="text-[11px] text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg px-2.5 py-1.5">
                          Platform variants will automatically refresh to match your updated Core Copy and CTA on save. Edit any variant box below to override manually.
                        </p>
                      )}
                      {editVariants.map((pv, idx) => {
                        const max = CHAR_LIMITS[pv.platform] || 3000;
                        return (
                          <div key={pv.platform} className="space-y-1">
                            <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                              <span>{pv.platform}</span>
                              <span>{(pv.copy || "").length} / {max}</span>
                            </div>
                            <textarea
                              rows={2}
                              value={pv.copy}
                              onChange={(e) => {
                                setVariantsEditedManually(true);
                                setAutoAdaptVariants(false);
                                setEditVariants((prev) =>
                                  prev.map((item, j) => (j === idx ? { ...item, copy: e.target.value } : item))
                                );
                              }}
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {savingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Save Version
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      disabled={savingEdit}
                      className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 disabled:opacity-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  {/* Attached Assets */}
                  {activeItem.assets?.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] text-slate-500">
                        Attached assets ({activeItem.assets.length}) — Visual Card/Pick Asset adds or reuses matching assets; exported packages match these tiles verbatim.
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {activeItem.assets.map((asset) => (
                        <div
                          key={asset.id}
                          className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50"
                        >
                          <AssetThumbnail asset={asset} heightClass="h-40" />
                          <div className="px-3 py-2 text-[11px] text-slate-600 space-y-1">
                            <div className="flex justify-between items-center gap-2">
                              <span className="truncate">{asset.originalFilename}</span>
                              <span className="shrink-0 font-semibold">
                                {asset.aiMetadata?.renderMode === "REAL_IMAGE_MODEL"
                                  ? "AI IMAGE"
                                  : asset.mimeType === "image/svg+xml"
                                  ? "TEMPLATE SVG"
                                  : asset.source}
                              </span>
                            </div>
                            {asset.aiMetadata?.degradedReason && (
                              <div className="text-[10px] text-amber-700 leading-tight">
                                Fallback: {asset.aiMetadata.degradedReason}
                              </div>
                            )}
                            {Array.isArray(asset.aiMetadata?.qaWarnings) && asset.aiMetadata.qaWarnings.length > 0 && (
                              <div className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-1.5 py-1 leading-tight">
                                QA Warning: {asset.aiMetadata.qaWarnings.join(" ")}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                      </div>
                    </div>
                  )}

                  {/* Core Copy & CTA (always reflects latest version even when auto-sync is OFF) */}
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase text-slate-400">Core Copy</span>
                      {activeVersion.cta && (
                        <span className="text-[11px] px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-200 text-indigo-800 font-semibold">
                          CTA: {activeVersion.cta}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-800 whitespace-pre-wrap">{activeVersion.coreCopy}</p>
                    {Array.isArray(activeVersion.hashtags) && activeVersion.hashtags.length > 0 && (
                      <div className="pt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-slate-500">Hashtags (exported):</span>
                        {activeVersion.hashtags.map((tag, idx) => (
                          <span
                            key={idx}
                            className="text-[11px] px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-100 font-medium"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Platform Variants */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <h3 className="text-xs font-bold uppercase text-slate-400">
                        Platform-Adapted Variants
                      </h3>
                      <span className="text-[11px] text-slate-500">
                        Copy, CTA, and hashtags below match Export JSON verbatim.
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {(activeVersion.platformVariants || []).map((v, i) => {
                        const max = CHAR_LIMITS[v.platform] || 3000;
                        const resolvedTileCta = v.cta || activeVersion.cta || "";
                        const resolvedTileTags = Array.isArray(v.hashtags)
                          ? v.hashtags
                          : Array.isArray(activeVersion.hashtags)
                          ? activeVersion.hashtags
                          : [];
                        return (
                          <div
                            key={i}
                            className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-indigo-700">{v.platform}</span>
                              <span className="text-[11px] text-slate-500">
                                {v.copy.length} / {max} chars
                              </span>
                            </div>
                            <p className="text-xs text-slate-800 whitespace-pre-wrap">{v.copy}</p>
                            {resolvedTileCta && (
                              <div className="text-[11px] text-slate-700 font-medium border-t border-slate-200/70 pt-1.5">
                                CTA: {resolvedTileCta}
                              </div>
                            )}
                            {resolvedTileTags.length > 0 && (
                              <div className="text-[11px] text-indigo-600">
                                Hashtags: {resolvedTileTags.join(" ")}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {activeVersion.creativeBrief && (
                    <div className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-100 text-xs">
                      <span className="font-semibold text-indigo-900">Creative Brief: </span>
                      <span className="text-indigo-800">{activeVersion.creativeBrief}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {(activeVersion.qualityChecks || []).map((qc, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-700"
                      >
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        {qc.detail}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Create Content Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <form
            noValidate
            onSubmit={handleCreateContent}
            className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
              <h3 className="text-lg font-bold text-slate-900">Generate Multi-Platform Content</h3>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-4">
            {createContentError && (
              <div role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {createContentError}
              </div>
            )}
            {form.slotId && (
              <div className="text-[11px] px-2.5 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800">
                Linked Content Plan slot — topic preserved verbatim into draft and export.
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Topic / Idea</label>
              <input
                required
                value={form.topic}
                onChange={(e) => setForm({ ...form, topic: e.target.value })}
                placeholder="e.g., How real-time cohort analytics saves RevOps teams 8 hours/week"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Objective</label>
              <input
                value={form.objective}
                onChange={(e) => setForm({ ...form, objective: e.target.value })}
                placeholder="Educate and drive sandbox signups"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Format</label>
                <select
                  value={form.contentType}
                  onChange={(e) => setForm({ ...form, contentType: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  <option value="SINGLE_IMAGE">Single Image Post</option>
                  <option value="TEXT_POST">Text Post</option>
                  <option value="CAROUSEL">Carousel Concept</option>
                  <option value="SHORT_VIDEO_SCRIPT">Short Video / Reel Script</option>
                  <option value="CAPTION_VARIANTS">Caption Variants</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Calendar Date
                </label>
                <input
                  type="date"
                  value={form.scheduledFor}
                  onChange={(e) => setForm({ ...form, scheduledFor: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Platforms</label>
              <div className="flex flex-wrap gap-2">
                {["LINKEDIN", "INSTAGRAM", "FACEBOOK", "X"].map((p) => {
                  const checked = form.platforms.includes(p);
                  return (
                    <label
                      key={p}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer select-none ${
                        checked
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePlatform(p)}
                        className="h-3.5 w-3.5 rounded accent-white"
                      />
                      <span>{p}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2 text-xs text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.generateWithAi}
                  onChange={(e) => setForm({ ...form, generateWithAi: e.target.checked })}
                />
                Generate platform-adapted copy via Content Creator agent
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.generateVisualCard}
                  onChange={(e) => setForm({ ...form, generateVisualCard: e.target.checked })}
                />
                Generate brand visual concept card
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.submitForApproval}
                  onChange={(e) => setForm({ ...form, submitForApproval: e.target.checked })}
                />
                Submit immediately for human approval
              </label>
            </div>

            {!form.generateWithAi && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <p className="text-[11px] font-medium text-slate-600">
                  Manual mode (AI copy off): your copy, CTA, and hashtags are saved verbatim. QA requires Core Copy (&ge; 15 chars) and CTA (&ge; 3 chars) when submitting.
                </p>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Core Copy</label>
                  <textarea
                    rows={3}
                    value={form.coreCopy}
                    onChange={(e) => setForm({ ...form, coreCopy: e.target.value })}
                    placeholder="Write your post copy directly..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Call to Action (CTA)</label>
                    <input
                      required={form.submitForApproval}
                      value={form.cta}
                      onChange={(e) => setForm({ ...form, cta: e.target.value })}
                      placeholder="e.g., Shop refill kits"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Hashtags (comma/space)</label>
                    <input
                      value={form.hashtags}
                      onChange={(e) => setForm({ ...form, hashtags: e.target.value })}
                      placeholder="#BrandName #Refill"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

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
                disabled={creating || form.platforms.length === 0}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
              >
                {creating ? "Generating..." : "Create Content"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Export Visual QA Hold & Acknowledgement Modal (Z207) */}
      {exportHoldState && activeItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => !exportHoldState.busy && setExportHoldState(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="bg-white rounded-2xl border border-amber-300 max-w-lg w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-amber-200 bg-amber-50 flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-base font-bold text-amber-900">Export Held — Visual QA Warning</h3>
              <button
                type="button"
                aria-label="Close export hold dialog"
                onClick={() => setExportHoldState(null)}
                disabled={exportHoldState.busy}
                className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-100 cursor-pointer disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-3 text-xs text-slate-700">
              <p className="font-medium text-amber-900">
                Export for <strong>{activeItem.topic}</strong> is held because an attached AI visual triggered grounding QA warning(s):
              </p>
              <ul className="list-disc list-inside space-y-1 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900">
                {exportHoldState.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
              <p className="text-slate-600">
                You can replace the flagged asset in Content Studio, or explicitly acknowledge the warning(s) below to proceed with manual export.
              </p>
              <label className="flex items-start gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={exportHoldState.acknowledged}
                  onChange={(e) =>
                    setExportHoldState((curr) =>
                      curr ? { ...curr, acknowledged: e.target.checked } : curr
                    )
                  }
                  className="mt-0.5 rounded border-amber-300 text-amber-600"
                />
                <span className="font-semibold text-slate-800">
                  Acknowledge AI visual QA warning(s)
                </span>
              </label>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                onClick={() => setExportHoldState(null)}
                disabled={exportHoldState.busy}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!exportHoldState.acknowledged || exportHoldState.busy}
                onClick={async () => {
                  const ver = exportHoldState.versionNum;
                  setExportHoldState((curr) => (curr ? { ...curr, busy: true } : curr));
                  await openExportPackage(ver, true);
                  setExportHoldState((curr) => (curr ? { ...curr, busy: false } : curr));
                }}
                className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {exportHoldState.busy ? "Exporting..." : "Export with Acknowledgement"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Export Modal */}
      {exportPreview && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4"
          onClick={() => setExportPreview(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0 bg-white">
              <div className="flex items-center gap-2.5">
                <h3 className="text-base font-bold text-slate-900">Ready Export Package</h3>
                <StatusBadge status="READY" />
              </div>
              <button
                type="button"
                aria-label="Close export modal"
                onClick={() => setExportPreview(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
              <p className="text-xs text-slate-500 shrink-0">
                MVP Assist Mode: Prepared and approved for manual publishing — not automatically posted.
              </p>
              {exportPreview.sourceVersionNote && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 font-medium shrink-0">
                  {exportPreview.sourceVersionNote}
                </div>
              )}
              <pre className="flex-1 min-h-0 overflow-auto p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800">
                {JSON.stringify(exportPreview, null, 2)}
              </pre>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                onClick={() => {
                  const filename = `content-export-v${exportPreview.version}.json`;
                  const blob = new Blob([JSON.stringify(exportPreview, null, 2)], {
                    type: "application/json",
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = filename;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  setTimeout(() => URL.revokeObjectURL(url), 1500);
                  setBanner(`Downloaded ${filename}.`);
                }}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
              >
                Download JSON Bundle
              </button>
              <button
                type="button"
                onClick={() => setExportPreview(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Existing Creative Asset Picker Modal (Z4) */}
      {assetPickerOpen && activeItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0 bg-white">
              <h3 className="text-base font-bold text-slate-900 truncate">Attach Brand Asset to "{activeItem.topic}"</h3>
              <button
                type="button"
                onClick={() => setAssetPickerOpen(false)}
                className="px-3 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer shrink-0"
              >
                Close
              </button>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
              {assets.map((asset) => {
                const alreadyAttached = (activeItem.assets || []).some(
                  (a) =>
                    a.id === asset.id ||
                    a.aiMetadata?.linkedFromAssetId === asset.id ||
                    (asset.checksum && a.checksum === asset.checksum)
                );
                return (
                  <div key={asset.id} className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50 flex flex-col">
                    <AssetThumbnail asset={asset} heightClass="h-32" />
                    <div className="p-3 flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800 truncate">{asset.originalFilename}</span>
                      <button
                        type="button"
                        disabled={alreadyAttached || attachingAssetId === asset.id}
                        onClick={() => attachExistingAsset(asset.id)}
                        className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold disabled:opacity-50 shrink-0 cursor-pointer"
                      >
                        {alreadyAttached ? "Attached" : attachingAssetId === asset.id ? "Attaching..." : "Attach to Post"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Record What Was Posted Modal (FR-SC-10) */}
      {recordingPostItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <form
            onSubmit={submitRecordPosted}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden text-xs"
          >
            <div className="px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
              <h3 className="text-base font-bold text-slate-900">Record What Was Posted</h3>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-4">
            <p className="text-slate-500">
              Log the live channel and post link after manual publishing so monthly metrics checks stay accurate.
            </p>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Channel</label>
              <select
                value={postRecordForm.platform}
                onChange={(e) => setPostRecordForm({ ...postRecordForm, platform: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              >
                {(recordingPostItem.platforms?.length ? recordingPostItem.platforms : ["LINKEDIN", "INSTAGRAM", "FACEBOOK", "X"]).map((p: string) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Live Post URL (optional)</label>
              <input
                type="url"
                value={postRecordForm.postUrl}
                onChange={(e) => setPostRecordForm({ ...postRecordForm, postUrl: e.target.value })}
                placeholder="https://www.linkedin.com/feed/update/..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Posted At (optional)</label>
              <input
                type="datetime-local"
                value={postRecordForm.postedAt}
                onChange={(e) => setPostRecordForm({ ...postRecordForm, postedAt: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Notes (optional)</label>
              <textarea
                rows={2}
                value={postRecordForm.notes}
                onChange={(e) => setPostRecordForm({ ...postRecordForm, notes: e.target.value })}
                placeholder="Boosted post or audience tag note..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                onClick={() => setRecordingPostItem(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={recordingPost}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold disabled:opacity-50 cursor-pointer"
              >
                {recordingPost ? "Saving..." : "Save Live Record"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Content Plan Slot Modal */}
      {editingSlot && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (savingSlot) return;
              const targetPlan = contentPlans.find((p) => p.id === editingSlot.planId);
              if (!targetPlan) return;
              setSavingSlot(true);
              setError("");
              try {
                const baseSlots = targetPlan.slots?.length
                  ? [...targetPlan.slots]
                  : [...(targetPlan.calendarItems || [])];
                baseSlots[editingSlot.index] = {
                  ...baseSlots[editingSlot.index],
                  dayLabel: editingSlot.dayLabel,
                  platform: editingSlot.platform,
                  pillar: editingSlot.pillar,
                  contentType: editingSlot.contentType,
                  topic: editingSlot.topic,
                };
                const patchRes = await apiRequest<{ contentPlan?: any }>(`/content-plans/${editingSlot.planId}`, {
                  method: "PATCH",
                  body: { calendarItems: baseSlots },
                });
                // Z94 / Z81: Prefer server-returned contentPlan (preserving canonical slot UUIDs) so Draft Post never hits stale slotId errors
                setContentPlans((prev) =>
                  prev.map((p) =>
                    p.id === editingSlot.planId
                      ? patchRes?.contentPlan
                        ? patchRes.contentPlan
                        : {
                            ...p,
                            calendarItems: baseSlots,
                            slots: p.slots?.length ? baseSlots : p.slots,
                          }
                      : p
                  )
                );
                setEditingSlot(null);
                setBanner("Content plan slot updated.");
                await loadContent(true);
              } catch (err: any) {
                setError(err?.message || "Failed to update content plan slot.");
              } finally {
                setSavingSlot(false);
              }
            }}
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden text-xs"
          >
            <div className="px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
              <h3 className="text-base font-bold text-slate-900">Edit Content Plan Slot</h3>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Day / Slot</label>
                <input
                  required
                  value={editingSlot.dayLabel}
                  onChange={(e) => setEditingSlot({ ...editingSlot, dayLabel: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Platform</label>
                <select
                  value={editingSlot.platform}
                  onChange={(e) => setEditingSlot({ ...editingSlot, platform: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                >
                  {["LINKEDIN", "INSTAGRAM", "FACEBOOK", "X"].map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Topic</label>
              <input
                required
                value={editingSlot.topic}
                onChange={(e) => setEditingSlot({ ...editingSlot, topic: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pillar</label>
                <input
                  value={editingSlot.pillar}
                  onChange={(e) => setEditingSlot({ ...editingSlot, pillar: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Format</label>
                <input
                  value={editingSlot.contentType}
                  onChange={(e) => setEditingSlot({ ...editingSlot, contentType: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSlot}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-semibold disabled:opacity-50 cursor-pointer"
              >
                {savingSlot ? "Saving..." : "Save Slot"}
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
          const current = confirmState;
          if (!current || confirmBusyRef.current) return;
          confirmBusyRef.current = true;
          setConfirmBusy(true);
          try {
            await current.action();
          } finally {
            confirmBusyRef.current = false;
            setConfirmBusy(false);
            setConfirmState(null);
          }
        }}
      />
    </AppShell>
  );
}
