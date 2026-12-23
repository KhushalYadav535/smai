"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Brain,
  Building2,
  CheckCircle2,
  Edit3,
  FileText,
  Globe,
  History,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { StatusBadge } from "@/components/StatusBadge";
import { apiRequest } from "@/lib/api";
import { useWorkspace } from "@/lib/workspaceContext";

interface BrainFact {
  id: string;
  scopeType: string;
  category: string;
  key: string;
  title: string;
  value: string;
  origin?: string;
  needsReview?: boolean;
  needsReviewReason?: string;
  provenance: string;
  confidence?: number;
  sourceType: string;
  sourceRef?: string;
  sourceUrl?: string;
  version: number;
  hasConflict: boolean;
  conflictDetail?: any;
}

interface KnowledgeDocument {
  id: string;
  title: string;
  originalFilename?: string;
  origin?: string;
  version?: number;
  sourceType: string;
  extractionStatus: string;
  proposedFacts: any[];
  sourceUrl?: string;
  errorMessage?: string;
}

interface ResearchPermission {
  generalWeb: boolean;
  marketIndustry: boolean;
  competitorResearch: boolean;
  audienceTrends: boolean;
  specifiedWebsitesOnly: boolean;
  allowedDomains: string[];
  connectedSocialData: boolean;
}

export default function BrandsPage() {
  const { user: currentUser, tenant, businesses, activeBusiness, activeBrand, selectBrand, refreshWorkspace, updateTenantInfo, patchBusinessLocal, patchBrandLocal, addBusinessLocal, addBrandLocal, removeBusinessLocal, removeBrandLocal, logout } = useWorkspace();
  const isViewer = currentUser?.role === "VIEWER";
  const [tab, setTab] = useState<"brain" | "knowledge" | "permissions" | "org" | "team">("brain");
  const [facts, setFacts] = useState<BrainFact[]>([]);
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [permissions, setPermissions] = useState<ResearchPermission | null>(null);
  const [researchJobs, setResearchJobs] = useState<any[]>([]);
  const [socialAccounts, setSocialAccounts] = useState<any[]>([]);
  const [oauthStatus, setOauthStatus] = useState<any>(null);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [brandMembers, setBrandMembers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [retentionInfo, setRetentionInfo] = useState<{
    retentionDays: number;
    expiredArchivedConversations: number;
    communicationCadence?: "CONSERVATIVE" | "BALANCED" | "PROACTIVE";
  } | null>(null);
  const [cadenceInput, setCadenceInput] = useState<"CONSERVATIVE" | "BALANCED" | "PROACTIVE">("BALANCED");
  const [retentionDaysInput, setRetentionDaysInput] = useState("365");
  const [loading, setLoading] = useState(true);
  const [loadedBrandId, setLoadedBrandId] = useState<string | null>(null);

  const [factOpen, setFactOpen] = useState(false);
  const [factForm, setFactForm] = useState({
    scopeType: "BRAND",
    category: "PROFILE",
    key: "",
    title: "",
    value: "",
  });
  const [editingFact, setEditingFact] = useState<BrainFact | null>(null);
  const [editFactForm, setEditFactForm] = useState({ title: "", value: "", category: "PROFILE" });
  const [historyFact, setHistoryFact] = useState<any | null>(null);
  const [conflictEdits, setConflictEdits] = useState<Record<string, string>>({});

  const [urlInput, setUrlInput] = useState("");
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [ingestingUrl, setIngestingUrl] = useState(false);
  const [domainText, setDomainText] = useState("");
  const [researchQuery, setResearchQuery] = useState("");
  const [researchCategory, setResearchCategory] = useState("COMPETITOR");
  const [targetUrlsText, setTargetUrlsText] = useState("");

  const [newBizOpen, setNewBizOpen] = useState(false);
  const [bizFormError, setBizFormError] = useState("");
  const [editBizTarget, setEditBizTarget] = useState<any | null>(null);
  const [bizForm, setBizForm] = useState({ name: "", industry: "", geography: "", description: "" });
  const [newBrandOpen, setNewBrandOpen] = useState(false);
  const [newBrandBusinessId, setNewBrandBusinessId] = useState("");
  const [editBrandTarget, setEditBrandTarget] = useState<any | null>(null);
  const [brandForm, setBrandForm] = useState({
    name: "",
    description: "",
    toneOfVoice: "",
    positioning: "",
    shareBusinessFacts: true,
  });

  const [socialForm, setSocialForm] = useState({ platform: "LINKEDIN", accountHandle: "", displayName: "" });
  const [socialFormError, setSocialFormError] = useState("");
  const [factFormError, setFactFormError] = useState("");
  const [brandFormError, setBrandFormError] = useState("");
  const [urlFormError, setUrlFormError] = useState("");
  const [inviteForm, setInviteForm] = useState({ name: "", email: "", password: "", role: "OPERATOR" });
  const [restrictConfirmMember, setRestrictConfirmMember] = useState<{ userId: string; label: string; role: string } | null>(null);

  const [deletingIds, setDeletingIds] = useState<Record<string, boolean>>({});
  const isDeleting = (id: string) => Boolean(deletingIds[id]);
  const markDeleting = (id: string, active: boolean) =>
    setDeletingIds((prev) => {
      if (active) return { ...prev, [id]: true };
      const next = { ...prev };
      delete next[id];
      return next;
    });
  const [executingResearch, setExecutingResearch] = useState(false);
  const [docUploadNotice, setDocUploadNotice] = useState<{
    kind: "ok" | "dedupe" | "error";
    message: string;
  } | null>(null);
  const [researchNotice, setResearchNotice] = useState<{
    kind: "ok" | "denied" | "error";
    message: string;
  } | null>(null);
  const [savingDomains, setSavingDomains] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [savingFact, setSavingFact] = useState(false);
  const [savingFactEdit, setSavingFactEdit] = useState(false);
  const [invitingMember, setInvitingMember] = useState(false);
  const [creatingBusiness, setCreatingBusiness] = useState(false);
  const [creatingBrand, setCreatingBrand] = useState(false);
  const [savingBizEdit, setSavingBizEdit] = useState(false);
  const [savingBrandEdit, setSavingBrandEdit] = useState(false);
  const [confirmingDocId, setConfirmingDocId] = useState<string | null>(null);
  const [attachingSocial, setAttachingSocial] = useState(false);
  const savingFactRef = useRef(false);
  const savingFactEditRef = useRef(false);
  const creatingBusinessRef = useRef(false);
  const creatingBrandRef = useRef(false);
  const savingBizEditRef = useRef(false);
  const savingBrandEditRef = useRef(false);
  const confirmingDocRef = useRef<string | null>(null);
  const attachingSocialRef = useRef(false);
  const uploadingDocRef = useRef(false);
  const ingestingUrlRef = useRef(false);
  const invitingMemberRef = useRef(false);
  const savingPolicyRef = useRef(false);
  const [updatingMemberId, setUpdatingMemberId] = useState<string | null>(null);
  const [savingPermField, setSavingPermField] = useState<string | null>(null);
  const [readiness, setReadiness] = useState<any | null>(null);
  const [uploadOrigin, setUploadOrigin] = useState<"CLIENT_SUPPLIED" | "THIRD_PARTY_REFERENCE">("CLIENT_SUPPLIED");
  const [replacingDocId, setReplacingDocId] = useState<string | null>(null);
  const [replaceToast, setReplaceToast] = useState<string | null>(null);
  const [confirmingPending, setConfirmingPending] = useState(false);
  const [erasingBrandData, setErasingBrandData] = useState(false);
  const [purgingArchives, setPurgingArchives] = useState(false);
  const [purgeResult, setPurgeResult] = useState<{
    purgedArchivedConversations: number;
    erasedDocuments: number;
    erasedAssets: number;
    error?: string;
  } | null>(null);
  const [banner, setBanner] = useState("");
  const [error, setError] = useState("");
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    requireTypedText?: string;
    requireTypedLabel?: string;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const confirmBusyRef = useRef(false);
  const permQueueRef = useRef<Record<string, Promise<void>>>({});
  const permSeqRef = useRef<Record<string, number>>({});
  const brandLoadSeqRef = useRef(0);
  const adminLoadSeqRef = useRef(0);
  const tabRef = useRef(tab);
  tabRef.current = tab;

  const loadAdminData = useCallback(async () => {
    const brandId = activeBrand?.id;
    if (!brandId || !["OWNER", "ADMIN"].includes(currentUser?.role || "")) return;
    const seq = ++adminLoadSeqRef.current;
    setLoadingMembers(true);
    try {
      const [membersRes, rolesRes, retRes, bmRes] = await Promise.allSettled([
        apiRequest<{ members: any[] }>("/team/members"),
        apiRequest<{ roles: any[] }>("/team/roles"),
        apiRequest<{
          retentionDays: number;
          expiredArchivedConversations: number;
          communicationCadence?: "CONSERVATIVE" | "BALANCED" | "PROACTIVE";
        }>("/tenant/retention"),
        apiRequest<{ members: any[] }>(`/brands/${brandId}/members`),
      ]);
      if (seq !== adminLoadSeqRef.current) return;
      if (membersRes.status === "fulfilled") {
        setTeamMembers(membersRes.value.members || []);
      }
      if (rolesRes.status === "fulfilled") {
        setRoles(rolesRes.value.roles || []);
      }
      if (retRes.status === "fulfilled") {
        const r = retRes.value;
        setRetentionInfo(r);
        if (r.communicationCadence && !savingPolicyRef.current) {
          setCadenceInput(r.communicationCadence);
        }
        if (typeof r.retentionDays === "number" && !savingPolicyRef.current) {
          setRetentionDaysInput(String(r.retentionDays));
        }
        if (!savingPolicyRef.current) {
          updateTenantInfo({
            ...(r.communicationCadence ? { communicationCadence: r.communicationCadence } : {}),
            ...(typeof r.retentionDays === "number" ? { retentionDays: r.retentionDays } : {}),
          });
        }
      }
      if (bmRes.status === "fulfilled") {
        setBrandMembers(bmRes.value.members || []);
      }
    } finally {
      if (seq === adminLoadSeqRef.current) setLoadingMembers(false);
    }
  }, [activeBrand?.id, currentUser?.role, updateTenantInfo]);

  const loadBrandWorkspace = useCallback(async (silent = false) => {
    const brandId = activeBrand?.id;
    if (!brandId) return;
    const seq = ++brandLoadSeqRef.current;
    if (!silent) setLoading(true);
    try {
      const [brainRes, socialRes, readyRes] = await Promise.all([
        apiRequest<{
          allFacts: BrainFact[];
          documents: KnowledgeDocument[];
          researchPermissions: ResearchPermission;
          researchJobs: any[];
        }>(`/brands/${brandId}/brain`),
        apiRequest<{ accounts: any[]; platformOAuthConfigured: any }>(
          `/brands/${brandId}/social-accounts`
        ),
        apiRequest<{ readiness: any }>(`/brands/${brandId}/readiness`).catch(() => ({ readiness: null })),
      ]);
      if (seq !== brandLoadSeqRef.current) return;
      setFacts(brainRes.allFacts || []);
      setDocuments(brainRes.documents || []);
      setPermissions(brainRes.researchPermissions || null);
      setDomainText((brainRes.researchPermissions?.allowedDomains || []).join(", "));
      setResearchJobs(brainRes.researchJobs || []);
      setSocialAccounts(socialRes.accounts || []);
      setOauthStatus(socialRes.platformOAuthConfigured || null);
      setReadiness(readyRes?.readiness || null);
      setLoadedBrandId(brandId);
      if (tab === "team" || tab === "org") {
        loadAdminData();
      }
    } catch (err: any) {
      if (seq !== brandLoadSeqRef.current) return;
      setError(err?.message || "Failed to load Business & Brand Brain.");
    } finally {
      if (!silent && seq === brandLoadSeqRef.current) setLoading(false);
    }
  }, [activeBrand?.id, tab, loadAdminData]);

  useEffect(() => {
    if (tenant && !savingPolicyRef.current) {
      setCadenceInput(tenant.communicationCadence || "BALANCED");
      setRetentionDaysInput(String(tenant.retentionDays || 365));
    }
  }, [tenant?.communicationCadence, tenant?.retentionDays]);

  useEffect(() => {
    const isAdminTab = tabRef.current === "org" || tabRef.current === "team";
    if (!isAdminTab) {
      setLoading(true);
    }
    setFacts([]);
    setDocuments([]);
    setPermissions(null);
    setResearchJobs([]);
    setResearchNotice(null);
    setDocUploadNotice(null);
    setSocialFormError("");
    setFactFormError("");
    setBrandFormError("");
    setUrlFormError("");
    setBanner("");
    setError("");
    setSocialAccounts([]);
    setReadiness(null);
    setBrandMembers([]);
    loadBrandWorkspace(isAdminTab && !loading);
    if (isAdminTab) {
      loadAdminData();
    }
  }, [activeBrand?.id]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(""), 6500);
    return () => clearTimeout(t);
  }, [banner]);

  useEffect(() => {
    if (tab === "team" || tab === "org") {
      loadAdminData();
    }
  }, [tab, loadAdminData]);

  async function saveFact(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBrand || !activeBusiness || savingFactRef.current) return;
    const missing: string[] = [];
    if (!factForm.title.trim()) missing.push("Title");
    if (!factForm.value.trim()) missing.push("Value / Fact Content");
    if (missing.length > 0) {
      setBanner("");
      setError("");
      setFactFormError(`Required Brain Fact field(s) missing: ${missing.join(", ")}.`);
      return;
    }
    setFactFormError("");
    savingFactRef.current = true;
    setSavingFact(true);
    setError("");
    setBanner("");
    try {
      const res = await apiRequest<{ fact?: BrainFact; conflictDetected: boolean; readiness?: any }>("/brain/facts", {
        method: "POST",
        body: {
          businessId: activeBusiness.id,
          brandId: factForm.scopeType === "BUSINESS" ? null : activeBrand.id,
          scopeType: factForm.scopeType,
          category: factForm.category,
          key: factForm.key || factForm.title.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
          title: factForm.title,
          value: factForm.value,
          provenance: "USER_CONFIRMED",
        },
      });
      if (res.fact) {
        setFacts((prev) => [res.fact!, ...prev.filter((f) => f.id !== res.fact!.id)]);
      }
      // Z39: Update full readiness (including nextQuestions!) directly from save response
      if (res.readiness) {
        setReadiness(res.readiness);
      }
      setFactOpen(false);
      setFactForm({ scopeType: "BRAND", category: "PROFILE", key: "", title: "", value: "" });
      setBanner(
        res.conflictDetected
          ? "Conflict detected against an existing confirmed fact! Resolve it below."
          : "Confirmed fact saved to Brand Brain."
      );
      await loadBrandWorkspace(true);
    } catch (err: any) {
      setError(err?.message || "Failed to save fact.");
    } finally {
      savingFactRef.current = false;
      setSavingFact(false);
    }
  }

  async function resolveConflict(factId: string, resolution: "KEEP_EXISTING" | "ACCEPT_NEW" | "EDIT") {
    try {
      await apiRequest(`/brain/facts/${factId}/resolve-conflict`, {
        method: "POST",
        body: {
          resolution,
          ...(resolution === "EDIT" ? { editedValue: conflictEdits[factId] || "" } : {}),
        },
      });
      setBanner(`Conflict resolved (${resolution}).`);
      await loadBrandWorkspace(true);
    } catch (err: any) {
      setError(err?.message || "Conflict resolution failed.");
    }
  }

  async function saveFactEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingFact || savingFactEditRef.current) return;
    savingFactEditRef.current = true;
    setSavingFactEdit(true);
    setError("");
    setBanner("");
    try {
      const editRes = await apiRequest<{ fact?: BrainFact; readiness?: any }>(`/brain/facts/${editingFact.id}`, {
        method: "PATCH",
        body: { ...editFactForm, provenance: "USER_CONFIRMED" },
      });
      if (editRes?.readiness) setReadiness(editRes.readiness);
      const targetId = editingFact.id;
      setFacts((prev) =>
        prev.map((f) =>
          f.id === targetId
            ? {
                ...f,
                title: editRes?.fact?.title ?? editFactForm.title,
                value: editRes?.fact?.value ?? editFactForm.value,
                category: editRes?.fact?.category ?? editFactForm.category,
                version: editRes?.fact?.version ?? f.version + 1,
                provenance: editRes?.fact?.provenance ?? "USER_CONFIRMED",
              }
            : f
        )
      );
      setEditingFact(null);
      setBanner("Brain fact updated with version history preserved.");
      await loadBrandWorkspace(true);
    } catch (err: any) {
      setError(err?.message || "Failed to update fact.");
    } finally {
      savingFactEditRef.current = false;
      setSavingFactEdit(false);
    }
  }

  async function openFactHistory(factId: string) {
    try {
      const res = await apiRequest<{ fact: any }>(`/brain/facts/${factId}/versions`);
      setHistoryFact(res.fact);
    } catch (err: any) {
      setError(err?.message || "Could not load fact version history.");
    }
  }

  async function handleDocUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !activeBrand || !activeBusiness) return;
    setUploadingDoc(true);
    setBanner("");
    setError("");
    setDocUploadNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("businessId", activeBusiness.id);
      fd.append("brandId", activeBrand.id);
      fd.append("title", file.name);
      fd.append("origin", uploadOrigin);
      const res = await apiRequest<{
        document?: KnowledgeDocument;
        deduplicated?: boolean;
        message?: string;
      }>("/knowledge/documents", {
        method: "POST",
        body: fd,
        isFormData: true,
      });
      if (res.document) {
        setDocuments((prev) => [res.document!, ...prev.filter((d) => d.id !== res.document!.id)]);
      }
      // Z140 / Z179 / Z184 / Z190: Emit ONE single explicit inline notice per upload (no duplicate top banner + inline box).
      const msg = res.deduplicated
        ? res.message || `Duplicate document detected: "${res.document?.originalFilename || file.name}" already exists — reused existing record without creating a duplicate.`
        : res.message || `Uploaded "${file.name}" and extracted candidate facts for your confirmation.`;
      setBanner("");
      setError("");
      setDocUploadNotice({ kind: res.deduplicated ? "dedupe" : "ok", message: msg });
      // Z179 / Z182: Clear upload spinner immediately once API resolves; refresh workspace counts non-blocking.
      setUploadingDoc(false);
      e.target.value = "";
      loadBrandWorkspace(true).catch(() => {});
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      const msg = err?.message || "Document upload failed.";
      setBanner("");
      setError("");
      setDocUploadNotice({ kind: "error", message: msg });
    } finally {
      setUploadingDoc(false);
      e.target.value = "";
    }
  }

  async function handleUrlIngest(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBrand || !activeBusiness || ingestingUrlRef.current) return;
    const trimmedUrl = urlInput.trim();
    if (!trimmedUrl) {
      setBanner("");
      setError("");
      setDocUploadNotice(null);
      setUrlFormError("Reference URL is required before extracting.");
      return;
    }
    if (!/^https?:\/\/\S+$/i.test(trimmedUrl)) {
      setBanner("");
      setError("");
      setDocUploadNotice(null);
      setUrlFormError("Enter a valid Reference URL starting with https:// or http://.");
      return;
    }
    setUrlFormError("");
    ingestingUrlRef.current = true;
    setIngestingUrl(true);
    setError("");
    setBanner("");
    setDocUploadNotice(null);
    try {
      const res = await apiRequest<{ document?: KnowledgeDocument }>("/knowledge/documents", {
        method: "POST",
        body: { businessId: activeBusiness.id, brandId: activeBrand.id, url: urlInput, origin: uploadOrigin },
      });
      if (res.document) {
        setDocuments((prev) => [res.document!, ...prev.filter((d) => d.id !== res.document!.id)]);
      }
      setUrlInput("");
      if (res.document?.extractionStatus === "FAILED") {
        setError(res.document.errorMessage || "Unable to fetch or extract facts from that reference URL.");
      } else {
        setBanner("Reference URL processed. Review extracted facts before confirming.");
      }
      await loadBrandWorkspace(true);
    } catch (err: any) {
      setError(err?.message || "URL ingestion failed.");
    } finally {
      ingestingUrlRef.current = false;
      setIngestingUrl(false);
    }
  }

  async function confirmDocFacts(doc: KnowledgeDocument) {
    if (confirmingDocRef.current) return;
    confirmingDocRef.current = doc.id;
    setConfirmingDocId(doc.id);
    setError("");
    setBanner("");
    try {
      const confirmRes = await apiRequest<{ facts?: BrainFact[]; confirmedFacts?: BrainFact[]; readiness?: any }>(
        `/knowledge/documents/${doc.id}/confirm-extraction`,
        {
          method: "POST",
          body: { approvedFacts: doc.proposedFacts || [] },
        }
      );
      setDocuments((prev) =>
        prev.map((d) => (d.id === doc.id ? { ...d, extractionStatus: "CONFIRMED" } : d))
      );
      // Z211: Update confirmed Brand Brain facts & readiness counts immediately before refetch.
      const addedFacts = confirmRes?.confirmedFacts || confirmRes?.facts;
      if (Array.isArray(addedFacts) && addedFacts.length > 0) {
        setFacts((prev) => {
          const ids = new Set(addedFacts.map((f) => f.id));
          return [...addedFacts, ...prev.filter((f) => !ids.has(f.id))];
        });
      }
      if (confirmRes?.readiness) setReadiness(confirmRes.readiness);
      setBanner(`Confirmed facts from "${doc.title}" into Brand Brain.`);
      loadBrandWorkspace(true).catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Confirmation failed.");
    } finally {
      confirmingDocRef.current = null;
      setConfirmingDocId(null);
    }
  }

  async function handleReplaceDoc(docId: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setReplacingDocId(docId);
    setError("");
    setBanner("");
    setDocUploadNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", file.name);
      await apiRequest(`/knowledge/documents/${docId}/replace`, {
        method: "POST",
        body: fd,
        isFormData: true,
      });
      const msg = `Replaced document with "${file.name}" and flagged dependent items for review.`;
      setBanner(msg);
      setDocUploadNotice({ kind: "ok", message: msg });
      setReplaceToast(msg);
      setTimeout(() => setReplaceToast((cur) => (cur === msg ? null : cur)), 6500);
      await loadBrandWorkspace(true);
    } catch (err: any) {
      setError(err?.message || "Document replacement failed.");
    } finally {
      setReplacingDocId(null);
      e.target.value = "";
    }
  }

  async function confirmAllPendingFacts() {
    if (!activeBrand || confirmingPending) return;
    setConfirmingPending(true);
    setError("");
    try {
      const res = await apiRequest<{ confirmedCount: number; readiness?: any }>("/brain/confirm-pending", {
        method: "POST",
        body: { brandId: activeBrand.id },
      });
      // Z211: Flip pending facts to USER_CONFIRMED immediately so counts/badges update on the same frame.
      setFacts((prev) =>
        prev.map((f) => (f.provenance === "PENDING_CONFIRMATION" ? { ...f, provenance: "USER_CONFIRMED" } : f))
      );
      if (res.readiness) setReadiness(res.readiness);
      setBanner(`Confirmed ${res.confirmedCount} pending Brand Brain note(s).`);
      loadBrandWorkspace(true).catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Failed to confirm pending facts.");
    } finally {
      setConfirmingPending(false);
    }
  }

  function togglePermission(field: keyof ResearchPermission, value: boolean) {
    if (!activeBrand) return;
    const brandIdSnapshot = activeBrand.id;
    const fieldKey = `${brandIdSnapshot}:${String(field)}`;
    const nextSeq = (permSeqRef.current[fieldKey] || 0) + 1;
    permSeqRef.current[fieldKey] = nextSeq;
    setSavingPermField(String(field));
    setError("");
    setPermissions((prev) => (prev ? { ...prev, [field]: value } : prev));

    const prevQueue = permQueueRef.current[fieldKey] || Promise.resolve();
    const runNext = prevQueue.then(async () => {
      try {
        const res = await apiRequest<{ permissions: ResearchPermission }>(
          `/brands/${brandIdSnapshot}/research-permissions`,
          {
            method: "PATCH",
            body: { [field]: value },
          }
        );
        if (permSeqRef.current[fieldKey] === nextSeq) {
          setPermissions((prev) =>
            prev ? { ...prev, ...res.permissions, [field]: res.permissions[field] } : res.permissions
          );
          setBanner("Research permissions updated.");
        }
      } catch (err: any) {
        if (permSeqRef.current[fieldKey] === nextSeq) {
          setPermissions((prev) => (prev ? { ...prev, [field]: !value } : prev));
          setError(err?.message || "Could not update permissions.");
        }
      } finally {
        if (permSeqRef.current[fieldKey] === nextSeq) {
          setSavingPermField((curr) => (curr === String(field) ? null : curr));
        }
      }
    });
    permQueueRef.current[fieldKey] = runNext;
  }

  async function saveDomains() {
    if (!activeBrand || savingDomains) return;
    setSavingDomains(true);
    setBanner("");
    setError("");
    try {
      const allowedDomains = domainText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiRequest<{ permissions: ResearchPermission }>(
        `/brands/${activeBrand.id}/research-permissions`,
        { method: "PATCH", body: { allowedDomains } }
      );
      setPermissions((prev) =>
        prev ? { ...prev, allowedDomains: res.permissions.allowedDomains } : res.permissions
      );
      setBanner("Allowed research domains saved.");
    } catch (err: any) {
      setError(err?.message || "Failed to update allowed domains.");
    } finally {
      setSavingDomains(false);
    }
  }

  function deleteCurrentWorkspace() {
    if (!tenant || currentUser?.role !== "OWNER") return;
    if (tenant.slug === "acme-growth-group") {
      setError("The seeded demo workspace (Acme Growth Group) is protected and cannot be deleted.");
      return;
    }
    setConfirmState({
      title: `Permanently Delete Workspace "${tenant.name}"?`,
      description:
        "This permanently deletes the entire workspace, including all businesses, brands, users, chats, documents, assets, strategies, campaigns, content, and publish history. This cannot be undone.",
      confirmLabel: "Permanently Delete Workspace",
      requireTypedText: tenant.name,
      requireTypedLabel: `Type "${tenant.name}" to confirm deletion`,
      action: async () => {
        setError("");
        setBanner("");
        try {
          await apiRequest("/tenant", {
            method: "DELETE",
            body: { confirmName: tenant.name },
            timeoutMs: 30000,
          });
          logout();
          if (typeof window !== "undefined") {
            window.location.assign("/login");
          }
        } catch (err: any) {
          setError(err?.message || "Failed to delete workspace.");
        }
      },
    });
  }

  async function executeResearchRequest(category: string, question: string, rawUrls: string, clearInputs: boolean) {
    if (!activeBrand) {
      setBanner("");
      setError("");
      setResearchNotice({ kind: "error", message: "Select a brand before running research." });
      return;
    }
    const trimmedQ = question.trim();
    if (!trimmedQ) {
      setBanner("");
      setError("");
      setResearchNotice({ kind: "error", message: "Enter a research question before clicking Execute." });
      return;
    }
    if (trimmedQ.length < 4) {
      setBanner("");
      setError("");
      setResearchNotice({ kind: "error", message: "Enter at least 4 characters for your research question." });
      return;
    }
    if (executingResearch) return;
    setExecutingResearch(true);
    setError("");
    setBanner("");
    setResearchNotice(null);
    try {
      const targetUrls = rawUrls
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiRequest<{ allowed: boolean; job: any; findings?: any[]; confirmedBrandFactCount?: number }>(
        `/brands/${activeBrand.id}/research-jobs`,
        {
          method: "POST",
          body: { category, question: trimmedQ, targetUrls },
        }
      );
      const createdJob = {
        ...res.job,
        findings: res.job?.findings || res.findings || [],
        confirmedBrandFactCount: res.confirmedBrandFactCount,
      };
      setResearchJobs((prev) => [createdJob, ...prev.filter((j) => j.id !== createdJob.id)]);
      // Z191: Emit ONE single inline researchNotice (never duplicate top banner + inline notice).
      if (!res.allowed) {
        const reason = createdJob.blockedReason || "This research category is disabled in Brand Research Permissions.";
        setResearchNotice({ kind: "denied", message: `Research denied: ${reason}` });
      } else if (createdJob.status === "FAILED") {
        const reason =
          createdJob.blockedReason ||
          (Array.isArray(createdJob.gaps) && createdJob.gaps[0]) ||
          "Target URL could not be fetched.";
        setResearchNotice({ kind: "error", message: `Research job failed: ${reason}` });
      } else {
        if (clearInputs) {
          setResearchQuery("");
          setTargetUrlsText("");
        }
        const factNote =
          typeof res.confirmedBrandFactCount === "number"
            ? ` Grounded against ${res.confirmedBrandFactCount} confirmed Brand Brain fact(s).`
            : "";
        setResearchNotice({
          kind: "ok",
          message: `Research job completed with ${createdJob.findings.length} recorded finding(s).${factNote}`,
        });
      }
    } catch (err: any) {
      setResearchNotice({
        kind: "error",
        message: err?.message || "Research execution failed or is not permitted for your role.",
      });
    } finally {
      setExecutingResearch(false);
    }
  }

  async function runTestResearch(e: React.FormEvent) {
    e.preventDefault();
    await executeResearchRequest(researchCategory, researchQuery, targetUrlsText, true);
  }

  async function retryResearchJob(job: any) {
    await executeResearchRequest(
      job.category || researchCategory,
      job.question || researchQuery,
      Array.isArray(job.targetUrls) ? job.targetUrls.join(", ") : targetUrlsText,
      false
    );
  }

  async function saveBusinessEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editBizTarget || savingBizEditRef.current) return;
    savingBizEditRef.current = true;
    setSavingBizEdit(true);
    setError("");
    setBanner("");
    try {
      await apiRequest(`/businesses/${editBizTarget.id}`, {
        method: "PATCH",
        body: {
          name: editBizTarget.name,
          industry: editBizTarget.industry || "",
          geography: editBizTarget.geography || "",
          description: editBizTarget.description || "",
        },
      });
      patchBusinessLocal(editBizTarget.id, {
        name: editBizTarget.name,
        industry: editBizTarget.industry || "",
        geography: editBizTarget.geography || "",
        description: editBizTarget.description || "",
      });
      setEditBizTarget(null);
      setBanner("Business profile updated.");
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Failed to update business.");
    } finally {
      savingBizEditRef.current = false;
      setSavingBizEdit(false);
    }
  }

  async function saveBrandEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editBrandTarget || savingBrandEditRef.current) return;
    savingBrandEditRef.current = true;
    setSavingBrandEdit(true);
    setError("");
    setBanner("");
    try {
      await apiRequest(`/brands/${editBrandTarget.id}`, {
        method: "PATCH",
        body: {
          name: editBrandTarget.name,
          description: editBrandTarget.description || "",
          toneOfVoice: editBrandTarget.toneOfVoice || "",
          positioning: editBrandTarget.positioning || "",
          shareBusinessFacts: Boolean(editBrandTarget.shareBusinessFacts),
        },
      });
      patchBrandLocal(editBrandTarget.id, {
        name: editBrandTarget.name,
        description: editBrandTarget.description || "",
        toneOfVoice: editBrandTarget.toneOfVoice || "",
        positioning: editBrandTarget.positioning || "",
        shareBusinessFacts: Boolean(editBrandTarget.shareBusinessFacts),
      });
      setEditBrandTarget(null);
      setBanner("Brand profile updated.");
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Failed to update brand.");
    } finally {
      savingBrandEditRef.current = false;
      setSavingBrandEdit(false);
    }
  }

  async function connectSocialAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBrand || attachingSocialRef.current) return;
    const trimmedName = socialForm.displayName.trim();
    const trimmedHandle = socialForm.accountHandle.trim();
    const bareHandle = trimmedHandle.replace(/^@+/, "").trim();
    setBanner("");
    setError("");
    setDocUploadNotice(null);
    setResearchNotice(null);
    // Z196: Explicit inline validation for empty / whitespace / "@" social profile fields.
    if (!trimmedName || !trimmedHandle || !bareHandle) {
      const missing: string[] = [];
      if (!trimmedName) missing.push("Display Name");
      if (!trimmedHandle || !bareHandle) missing.push("valid @handle");
      setSocialFormError(`Enter ${missing.join(" and ")} before attaching a social profile.`);
      return;
    }
    attachingSocialRef.current = true;
    setAttachingSocial(true);
    setSocialFormError("");
    try {
      await apiRequest(`/brands/${activeBrand.id}/social-accounts`, {
        method: "POST",
        body: { ...socialForm, displayName: trimmedName, accountHandle: trimmedHandle },
      });
      setSocialForm({ platform: "LINKEDIN", accountHandle: "", displayName: "" });
      setBanner("Social handle connected to brand profile.");
      await loadBrandWorkspace(true);
    } catch (err: any) {
      setSocialFormError(err?.message || "Failed to connect social handle.");
    } finally {
      attachingSocialRef.current = false;
      setAttachingSocial(false);
    }
  }

  async function launchOAuthConnect(platform: "META" | "LINKEDIN") {
    if (!activeBrand) return;
    try {
      const res = await apiRequest<{ authUrl: string }>(`/brands/${activeBrand.id}/oauth-url?platform=${platform}`);
      window.location.href = res.authUrl;
    } catch (err: any) {
      setError(err?.message || `Unable to start ${platform} OAuth flow.`);
    }
  }

  function disconnectSocialAccount(accountId: string) {
    if (!activeBrand) return;
    const acc = socialAccounts.find((a) => a.id === accountId);
    const targetBrandId = activeBrand.id;
    setConfirmState({
      title: "Disconnect Social Account",
      description: `Disconnect ${acc?.platform || "social"} account ${acc?.accountHandle || ""}?`,
      confirmLabel: "Disconnect",
      action: async () => {
        setSocialAccounts((prev) => prev.filter((a) => a.id !== accountId));
        try {
          await apiRequest(`/brands/${targetBrandId}/social-accounts/${accountId}`, { method: "DELETE" });
          setBanner("Social account disconnected.");
          loadBrandWorkspace(true).catch(() => {});
        } catch (err: any) {
          setError(err?.message || "Failed to disconnect social account.");
          loadBrandWorkspace(true).catch(() => {});
        }
      },
    });
  }

  async function inviteTeamMember(e: React.FormEvent) {
    e.preventDefault();
    if (invitingMemberRef.current) return;
    invitingMemberRef.current = true;
    setInvitingMember(true);
    setError("");
    setBanner("");
    try {
      const res = await apiRequest<{ member?: any }>("/team/members", {
        method: "POST",
        body: inviteForm,
      });
      if (res.member) {
        setTeamMembers((prev) => [...prev.filter((m) => m.id !== res.member.id), res.member]);
      }
      setInviteForm({ name: "", email: "", password: "", role: "OPERATOR" });
      setBanner("Team member added to workspace.");
      await loadAdminData();
    } catch (err: any) {
      setError(err?.message || "Failed to add team member.");
    } finally {
      invitingMemberRef.current = false;
      setInvitingMember(false);
    }
  }

  async function updateMemberRole(membershipId: string, role: string) {
    const prevMembers = teamMembers;
    setUpdatingMemberId(membershipId);
    setError("");
    setTeamMembers((prev) => prev.map((m) => (m.id === membershipId ? { ...m, role } : m)));
    try {
      const res = await apiRequest<{ member?: any }>(`/team/members/${membershipId}`, {
        method: "PATCH",
        body: { role },
      });
      if (res.member) {
        setTeamMembers((prev) =>
          prev.map((m) => (m.id === membershipId ? { ...m, ...res.member } : m))
        );
      }
      setBanner("Member role updated.");
      await loadAdminData();
    } catch (err: any) {
      setTeamMembers(prevMembers);
      setError(err?.message || "Could not update member role.");
    } finally {
      setUpdatingMemberId(null);
    }
  }

  async function executeToggleBrandAccess(userId: string, hasAccess: boolean, memberRole = "OPERATOR") {
    if (!activeBrand || isDeleting(userId)) return;
    markDeleting(userId, true);
    setError("");
    const prevBrandMembers = brandMembers;
    try {
      if (hasAccess) {
        setBrandMembers((prev) => prev.filter((m) => m.userId !== userId));
        await apiRequest(`/brands/${activeBrand.id}/members/${userId}`, { method: "DELETE" });
        setBanner(`Removed explicit restriction assignment for ${activeBrand.name}.`);
      } else {
        setBrandMembers((prev) =>
          prev.some((m) => m.userId === userId)
            ? prev
            : [...prev, { userId, role: memberRole, brandId: activeBrand.id }]
        );
        await apiRequest(`/brands/${activeBrand.id}/members`, { method: "POST", body: { userId, role: memberRole } });
        setBanner(`Assigned member (${memberRole}) access on ${activeBrand.name}. Workspace Owners & Admins keep full access.`);
      }
      // Z108: Release button lock immediately once mutation commits; refresh admin data asynchronously.
      loadAdminData().catch(() => {});
    } catch (err: any) {
      setBrandMembers(prevBrandMembers);
      setError(err?.message || "Failed to update brand membership.");
    } finally {
      markDeleting(userId, false);
    }
  }

  function toggleBrandAccess(userId: string, hasAccess: boolean, memberLabel = "this team member", memberRole = "OPERATOR") {
    if (!activeBrand || isDeleting(userId)) return;
    if (!hasAccess && brandMembers.length === 0) {
      setRestrictConfirmMember({ userId, label: memberLabel, role: memberRole });
      return;
    }
    executeToggleBrandAccess(userId, hasAccess, memberRole);
  }

  function removeTeamMember(membershipId: string, email: string) {
    if (isDeleting(membershipId)) return;
    setConfirmState({
      title: "Remove Team Member",
      description: `Remove team member ${email || "account"} from this workspace?`,
      confirmLabel: "Remove Member",
      action: async () => {
        if (isDeleting(membershipId)) return;
        markDeleting(membershipId, true);
        setError("");
        const prevMembers = teamMembers;
        setTeamMembers((prev) => prev.filter((m) => m.id !== membershipId));
        try {
          await apiRequest(`/team/members/${membershipId}`, { method: "DELETE" });
          setBanner(`Removed team member ${email || "account"} from workspace.`);
          loadAdminData().catch(() => {});
        } catch (err: any) {
          setTeamMembers(prevMembers);
          setError(err?.message || "Failed to remove team member.");
        } finally {
          markDeleting(membershipId, false);
        }
      },
    });
  }

  function openSavePolicyConfirm(e?: React.FormEvent | React.MouseEvent) {
    if (e && "preventDefault" in e) e.preventDefault();
    if (savingPolicyRef.current) return;
    const nextCadence = cadenceInput;
    const nextRetention = Number(retentionDaysInput || 365);
    setConfirmState({
      title: "Confirm Tenant Policy Update",
      description: `Update tenant governance policy to ${nextCadence} communication cadence and ${nextRetention}-day archive retention?`,
      confirmLabel: "Confirm & Save Policy",
      action: async () => {
        if (savingPolicyRef.current) return;
        savingPolicyRef.current = true;
        setSavingPolicy(true);
        setError("");
        setBanner("");
        try {
          const res = await apiRequest<{
            tenant?: {
              communicationCadence?: "CONSERVATIVE" | "BALANCED" | "PROACTIVE";
              retentionDays?: number;
            };
          }>("/tenant/preferences", {
            method: "PATCH",
            body: {
              communicationCadence: nextCadence,
              retentionDays: nextRetention,
            },
          });
          const savedCadence = res?.tenant?.communicationCadence || nextCadence;
          const savedRetention = res?.tenant?.retentionDays ?? nextRetention;
          setCadenceInput(savedCadence);
          setRetentionDaysInput(String(savedRetention));
          setRetentionInfo((prev) =>
            prev
              ? { ...prev, communicationCadence: savedCadence, retentionDays: savedRetention }
              : { retentionDays: savedRetention, expiredArchivedConversations: 0, communicationCadence: savedCadence }
          );
          updateTenantInfo({
            communicationCadence: savedCadence,
            retentionDays: savedRetention,
          });
          setBanner(`Saved Tenant Policy: ${savedCadence} / ${savedRetention} days.`);
          refreshWorkspace().catch(() => {});
          loadAdminData().catch(() => {});
        } catch (err: any) {
          setError(err?.message || "Failed to update governance preferences.");
        } finally {
          savingPolicyRef.current = false;
          setSavingPolicy(false);
        }
      },
    });
  }

  async function purgeExpiredArchives() {
    if (purgingArchives) return;
    setPurgingArchives(true);
    setError("");
    setBanner("");
    try {
      const res = await apiRequest<{ purgedArchivedConversations: number; erasedDocuments?: number; erasedAssets?: number }>("/tenant/retention/purge", { method: "POST" });
      const summary = {
        purgedArchivedConversations: res.purgedArchivedConversations ?? 0,
        erasedDocuments: res.erasedDocuments ?? 0,
        erasedAssets: res.erasedAssets ?? 0,
      };
      setPurgeResult(summary);
      setBanner(
        `Purge complete: ${summary.purgedArchivedConversations} conversation(s), ${summary.erasedDocuments} doc(s), and ${summary.erasedAssets} asset(s) purged.`
      );
      loadAdminData().catch(() => {});
    } catch (err: any) {
      const msg = err?.message || "Purge failed.";
      setPurgeResult({
        purgedArchivedConversations: 0,
        erasedDocuments: 0,
        erasedAssets: 0,
        error: msg,
      });
      setError(msg);
    } finally {
      setPurgingArchives(false);
    }
  }

  function eraseActiveBrandFiles() {
    if (!activeBrand || erasingBrandData) return;
    const targetBrand = activeBrand;
    setConfirmState({
      title: "Hard-Erase Brand Data & Files",
      description: `Permanently hard-erase all uploaded documents and creative files for "${targetBrand.name}"? This cannot be undone.`,
      confirmLabel: "Permanently Erase Brand Data",
      requireTypedText: targetBrand.name,
      requireTypedLabel: `Type exact brand name "${targetBrand.name}" to enable erasure:`,
      action: async () => {
        setErasingBrandData(true);
        setError("");
        try {
          const res = await apiRequest<{ deletedDocuments: number; deletedAssets: number }>(
            `/tenant/retention/erase-brand/${targetBrand.id}`,
            { method: "DELETE", timeoutMs: 30000 }
          );
          if (activeBrand?.id === targetBrand.id) {
            setDocuments([]);
            setFacts([]);
          }
          // Z183 / Z182: Close hard-erase confirmation dialog immediately on success before non-blocking refreshes.
          confirmBusyRef.current = false;
          setConfirmBusy(false);
          setConfirmState(null);
          setBanner(`Permanently erased ${res.deletedDocuments} document(s) and ${res.deletedAssets} creative file(s) for ${targetBrand.name}.`);
          loadBrandWorkspace(true).catch(() => {});
          loadAdminData().catch(() => {});
          refreshWorkspace().catch(() => {});
        } catch (err: any) {
          setError(err?.message || "Brand data erasure failed.");
        } finally {
          setErasingBrandData(false);
        }
      },
    });
  }

  async function createBusiness(e: React.FormEvent) {
    e.preventDefault();
    if (creatingBusinessRef.current) return;
    // Z172: Show explicit inline validation error for empty/whitespace/short business names inside the modal.
    const trimmedName = bizForm.name.trim();
    if (trimmedName.length < 2) {
      setBizFormError("Business name is required (at least 2 characters).");
      return;
    }
    creatingBusinessRef.current = true;
    setCreatingBusiness(true);
    setBizFormError("");
    setError("");
    setBanner("");
    try {
      const res = await apiRequest<{ business?: any }>("/businesses", {
        method: "POST",
        body: { ...bizForm, name: trimmedName },
      });
      if (res?.business) {
        addBusinessLocal(res.business);
      }
      setNewBizOpen(false);
      setBizFormError("");
      setBizForm({ name: "", industry: "", geography: "", description: "" });
      setBanner("Business created.");
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      const msg = err?.message || "Failed to create business.";
      setBizFormError(msg);
      setError(msg);
    } finally {
      creatingBusinessRef.current = false;
      setCreatingBusiness(false);
    }
  }

  async function createBrand(e: React.FormEvent) {
    e.preventDefault();
    if (creatingBrandRef.current) return;
    if (!brandForm.name.trim()) {
      setBanner("");
      setError("");
      setBrandFormError("Brand Name is required before creating a brand.");
      return;
    }
    const targetBusinessId = newBrandBusinessId || activeBusiness?.id || businesses[0]?.id;
    if (!targetBusinessId) {
      setBanner("");
      setError("");
      setBrandFormError("Select a parent Business before creating a brand.");
      return;
    }
    setBrandFormError("");
    creatingBrandRef.current = true;
    setCreatingBrand(true);
    setError("");
    setBanner("");
    try {
      const res = await apiRequest<{ brand: any }>(
        `/businesses/${targetBusinessId}/brands`,
        { method: "POST", body: brandForm }
      );
      setNewBrandOpen(false);
      setBrandForm({ name: "", description: "", toneOfVoice: "", positioning: "", shareBusinessFacts: true });
      if (res?.brand?.id) {
        addBrandLocal(res.brand);
        selectBrand(res.brand.businessId, res.brand.id);
      }
      setBanner("New isolated brand created and activated.");
      refreshWorkspace().catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Failed to create brand.");
    } finally {
      creatingBrandRef.current = false;
      setCreatingBrand(false);
    }
  }

  function deleteFact(factId: string) {
    if (isDeleting(factId)) return;
    const factTitle = facts.find((f) => f.id === factId)?.title || "this Brain fact";
    setConfirmState({
      title: "Delete Brain Fact",
      description: `Delete Brain fact "${factTitle}"? This cannot be undone.`,
      confirmLabel: "Delete Fact",
      action: async () => {
        if (isDeleting(factId)) return;
        markDeleting(factId, true);
        setError("");
        setFacts((prev) => prev.filter((f) => f.id !== factId));
        try {
          await apiRequest(`/brain/facts/${factId}`, { method: "DELETE" });
          setBanner("Brain fact deleted.");
        } catch (err: any) {
          setError(err?.message || "Failed to delete fact.");
          loadBrandWorkspace(true);
        } finally {
          markDeleting(factId, false);
        }
      },
    });
  }

  function deleteDocument(docId: string) {
    if (isDeleting(docId)) return;
    const docTitle = documents.find((d) => d.id === docId)?.title || "this knowledge document";
    setConfirmState({
      title: "Delete Knowledge Document",
      description: `Delete document "${docTitle}"? This cannot be undone.`,
      confirmLabel: "Delete Document",
      action: async () => {
        if (isDeleting(docId)) return;
        markDeleting(docId, true);
        setError("");
        setDocuments((prev) => prev.filter((d) => d.id !== docId));
        try {
          await apiRequest(`/knowledge/documents/${docId}`, { method: "DELETE" });
          setBanner("Knowledge document deleted.");
        } catch (err: any) {
          setError(err?.message || "Failed to delete document.");
          loadBrandWorkspace(true);
        } finally {
          markDeleting(docId, false);
        }
      },
    });
  }

  function deleteResearchJob(jobId: string) {
    if (isDeleting(jobId)) return;
    const job = researchJobs.find((j) => j.id === jobId);
    setConfirmState({
      title: "Delete Research Job",
      description: `Delete research job "${job?.question || "this job"}" and its findings? This cannot be undone.`,
      confirmLabel: "Delete Research",
      action: async () => {
        if (isDeleting(jobId)) return;
        markDeleting(jobId, true);
        setError("");
        setResearchJobs((prev) => prev.filter((j) => j.id !== jobId));
        try {
          await apiRequest(`/research-jobs/${jobId}`, { method: "DELETE" });
          setBanner("Research job deleted.");
        } catch (err: any) {
          setError(err?.message || "Failed to delete research job.");
          loadBrandWorkspace(true);
        } finally {
          markDeleting(jobId, false);
        }
      },
    });
  }

  function deleteBrand(brand: { id: string; name: string }) {
    if (isDeleting(brand.id)) return;
    setConfirmState({
      title: "Delete Brand",
      description: `Delete brand "${brand.name}" and its isolated workspace data? This cannot be undone.`,
      confirmLabel: "Delete Brand",
      requireTypedText: brand.name,
      requireTypedLabel: `Type exact brand name "${brand.name}" to enable deletion:`,
      action: async () => {
        if (isDeleting(brand.id)) return;
        markDeleting(brand.id, true);
        setError("");
        try {
          const wasActiveBrand = brand.id === activeBrand?.id;
          await apiRequest(`/brands/${brand.id}`, { method: "DELETE", timeoutMs: 30000 });
          removeBrandLocal(brand.id);
          setBanner(`Deleted brand "${brand.name}".`);
          // Z107: Do not block dialog close on secondary workspace refresh.
          refreshWorkspace().catch(() => {});
          if (!wasActiveBrand) {
            loadBrandWorkspace(true).catch(() => {});
          }
        } catch (err: any) {
          setError(err?.message || "Failed to delete brand.");
        } finally {
          markDeleting(brand.id, false);
        }
      },
    });
  }

  function deleteBusiness(biz: { id: string; name: string; brands?: any[] }) {
    if (isDeleting(biz.id)) return;
    setConfirmState({
      title: "Delete Business",
      description: `Delete business "${biz.name}" and all nested brands? This cannot be undone.`,
      confirmLabel: "Delete Business",
      action: async () => {
        if (isDeleting(biz.id)) return;
        markDeleting(biz.id, true);
        setError("");
        try {
          const includesActiveBrand = (biz.brands || []).some((b) => b.id === activeBrand?.id);
          await apiRequest(`/businesses/${biz.id}`, { method: "DELETE", timeoutMs: 30000 });
          removeBusinessLocal(biz.id);
          setBanner(`Deleted business "${biz.name}".`);
          // Z107: Do not block dialog close on secondary workspace refresh.
          refreshWorkspace().catch(() => {});
          if (!includesActiveBrand) {
            loadBrandWorkspace(true).catch(() => {});
          }
        } catch (err: any) {
          setError(err?.message || "Failed to delete business.");
        } finally {
          markDeleting(biz.id, false);
        }
      },
    });
  }

  return (
    <AppShell
      title="Business & Brands"
      subtitle={`Manage isolated brand intelligence, document extraction, provenance, and research permissions for ${activeBrand?.name || "your brand"}.`}
      actions={
        currentUser?.role !== "VIEWER" ? (
          <div className="flex gap-2">
            <button
              onClick={() => {
                setBizFormError("");
                setNewBizOpen(true);
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> New Business
            </button>
            <button
              onClick={() => {
                setNewBrandBusinessId(activeBusiness?.id || businesses[0]?.id || "");
                setNewBrandOpen(true);
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> New Brand
            </button>
          </div>
        ) : undefined
      }
    >
      <div className="flex flex-wrap gap-2 mb-5 border-b border-slate-200 pb-3">
        {[
          {
            id: "brain",
            label:
              loading || (activeBrand?.id && loadedBrandId !== activeBrand.id)
                ? "Brand Brain"
                : `Brand Brain (${facts.length})`,
            icon: Brain,
          },
          {
            id: "knowledge",
            label:
              loading || (activeBrand?.id && loadedBrandId !== activeBrand.id)
                ? "Uploads & URLs"
                : `Uploads & URLs (${documents.length})`,
            icon: FileText,
          },
          { id: "permissions", label: "Research Permissions & History", icon: Shield },
          {
            id: "org",
            label:
              loading || (activeBrand?.id && loadedBrandId !== activeBrand.id)
                ? "Businesses & Brands"
                : `Businesses & Brands (${businesses.length})`,
            icon: Building2,
          },
          { id: "team", label: "Team, Roles & Governance", icon: Users },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => {
                setBanner("");
                setError("");
                setDocUploadNotice(null);
                setResearchNotice(null);
                setSocialFormError("");
                setTab(t.id as any);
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

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-indigo-600" />
          Loading Brand Brain...
        </div>
      ) : tab === "brain" ? (
        <div className="space-y-4">
          {readiness && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Onboarding Readiness Gates</h2>
                  <p className="text-xs text-slate-500">
                    Minimum verified inputs required before your AI Agency Manager starts each stage.
                  </p>
                </div>
                {readiness.pendingConfirmationCount > 0 && !isViewer && (
                  <button
                    type="button"
                    onClick={confirmAllPendingFacts}
                    disabled={confirmingPending}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {confirmingPending ? "Confirming..." : `Confirm ${readiness.pendingConfirmationCount} Pending Note(s)`}
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
                {Object.entries(readiness.gates || {}).map(([key, g]: [string, any]) => (
                  <div
                    key={key}
                    className={`p-2.5 rounded-xl border ${
                      g.ready ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-amber-50 border-amber-200 text-amber-800"
                    }`}
                  >
                    <div className="font-bold uppercase text-[10px]">{key}</div>
                    <div className="font-semibold mt-0.5">{g.ready ? "Ready" : "Missing input"}</div>
                  </div>
                ))}
              </div>
              {(() => {
                // Z185: Single source of truth for Brand Brain readiness gaps — count strictly matches listed items.
                const missingGateItems = Object.entries(readiness.gates || {}).flatMap(
                  ([gateKey, g]: [string, any]) =>
                    Array.isArray(g?.missing)
                      ? g.missing.map((m: any) => ({ gateKey, label: m.label || m.key, question: m.question || m.label }))
                      : []
                );
                if (missingGateItems.length === 0) return null;
                return (
                  <div className="text-xs text-amber-900 bg-amber-50/70 border border-amber-200 rounded-xl p-3 space-y-1.5">
                    <div className="font-semibold">
                      Missing Brain Inputs ({missingGateItems.length}):
                    </div>
                    <ul className="list-disc list-inside space-y-0.5 text-amber-800">
                      {missingGateItems.map((m, idx) => (
                        <li key={`${m.gateKey}-${idx}`}>
                          <span className="uppercase text-[10px] font-bold mr-1">[{m.gateKey}]</span>
                          {m.question}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })()}
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {activeBrand?.name} Knowledge Repository
              </h2>
              <p className="text-xs text-slate-500">
                Every fact tracks provenance and version history. Confirmed facts are never
                silently overwritten.
              </p>
            </div>
            {!isViewer && (
              <div className="flex items-center gap-2 flex-wrap">
                {facts.some((f) => f.provenance === "PENDING_CONFIRMATION") && (
                  <button
                    type="button"
                    onClick={confirmAllPendingFacts}
                    disabled={confirmingPending}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {confirmingPending
                      ? "Confirming..."
                      : `Confirm All Pending (${facts.filter((f) => f.provenance === "PENDING_CONFIRMATION").length})`}
                  </button>
                )}
                <button
                  onClick={() => setFactOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Confirmed Fact
                </button>
              </div>
            )}
          </div>

          <div className="space-y-3">
            {facts.map((f) => (
              <div
                key={f.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-slate-900">{f.title}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">
                      {f.scopeType} • {f.category} • v{f.version}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openFactHistory(f.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 text-[11px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      <History className="h-3 w-3" /> History
                    </button>
                    {!isViewer && (
                      <>
                        <button
                          onClick={() => {
                            setEditingFact(f);
                            setEditFactForm({ title: f.title, value: f.value, category: f.category });
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Edit3 className="h-3 w-3" /> Edit
                        </button>
                        <button
                          onClick={() => deleteFact(f.id)}
                          disabled={isDeleting(f.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-200 bg-rose-50 text-[11px] font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                          title="Delete Fact"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      </>
                    )}
                    <StatusBadge status={f.origin || "CLIENT_SUPPLIED"} />
                    {f.needsReview && <StatusBadge status="NEEDS_REVIEW" />}
                    <StatusBadge status={f.provenance} />
                  </div>
                </div>
                <p className="text-sm text-slate-700">{f.value}</p>
                {f.sourceRef && (
                  <div className="text-xs text-slate-500">
                    Source: {f.sourceRef} {f.sourceUrl ? `(${f.sourceUrl})` : ""}
                  </div>
                )}

                {f.hasConflict && f.conflictDetail && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-2">
                    <div className="font-bold text-amber-900 flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                      Source Conflict Detected
                    </div>
                    <p className="text-amber-800">
                      Proposed conflicting value: <strong>"{f.conflictDetail.proposedValue}"</strong>
                    </p>
                    {isViewer ? (
                      <div className="text-[11px] font-medium text-amber-900">
                        Read-only access (VIEWER): Conflict resolution requires an operator role.
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2 items-center">
                        <button
                          onClick={() => resolveConflict(f.id, "KEEP_EXISTING")}
                          className="px-3 py-1 rounded-lg bg-white border border-amber-300 font-semibold text-amber-900 cursor-pointer"
                        >
                          Keep Existing Fact
                        </button>
                        <button
                          onClick={() => resolveConflict(f.id, "ACCEPT_NEW")}
                          className="px-3 py-1 rounded-lg bg-amber-600 text-white font-semibold cursor-pointer"
                        >
                          Accept Proposed Value
                        </button>
                        <input
                          value={conflictEdits[f.id] ?? f.value}
                          onChange={(e) => setConflictEdits({ ...conflictEdits, [f.id]: e.target.value })}
                          placeholder="Custom resolved value..."
                          className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white text-slate-800 flex-1 min-w-[160px]"
                        />
                        <button
                          onClick={() => resolveConflict(f.id, "EDIT")}
                          className="px-3 py-1 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                        >
                          Save Custom Resolution
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : tab === "knowledge" ? (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <div className="font-bold text-slate-900">Source Ownership Classification</div>
              <div className="text-slate-500">
                Third-party or competitor references stay quarantined as reference material and never enter Brand Brain truth.
              </div>
            </div>
            <select
              value={uploadOrigin}
              onChange={(e) => setUploadOrigin(e.target.value as any)}
              disabled={isViewer}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold text-slate-800 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
            >
              <option value="CLIENT_SUPPLIED">My Brand Material (You uploaded)</option>
              <option value="THIRD_PARTY_REFERENCE">Third-Party / Competitor Reference</option>
            </select>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Upload Brand Document</h3>
              <p className="text-xs text-slate-500">
                Supports PDF, TXT, MD, CSV, and JSON. Extracted statements require confirmation before entering Brain.
              </p>
              <label className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold ${
                currentUser?.role === "VIEWER"
                  ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                  : "bg-indigo-600 text-white cursor-pointer"
              }`}>
                {uploadingDoc ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                Upload File
                <input
                  type="file"
                  accept=".pdf,.txt,.md,.csv,.json"
                  className="hidden"
                  onChange={handleDocUpload}
                  disabled={uploadingDoc || currentUser?.role === "VIEWER"}
                />
              </label>
              {docUploadNotice && (
                <div
                  role={docUploadNotice.kind === "error" ? "alert" : "status"}
                  className={`p-2.5 rounded-lg border text-xs font-medium ${
                    docUploadNotice.kind === "dedupe"
                      ? "bg-amber-50 border-amber-200 text-amber-800"
                      : docUploadNotice.kind === "error"
                      ? "bg-rose-50 border-rose-200 text-rose-700"
                      : "bg-emerald-50 border-emerald-200 text-emerald-800"
                  }`}
                >
                  {docUploadNotice.message}
                </div>
              )}
            </div>

            <form
              noValidate
              onSubmit={handleUrlIngest}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900">Ingest Reference URL</h3>
              <p className="text-xs text-slate-500">
                SSRF-protected public webpage ingestion with untrusted-text extraction guards.
              </p>
              <div className="flex gap-2">
                <input
                  type="url"
                  required
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  disabled={isViewer}
                  placeholder="https://example.com/about"
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs disabled:bg-slate-100 disabled:text-slate-400"
                />
                <button
                  type="submit"
                  disabled={ingestingUrl || isViewer}
                  title={isViewer ? "Read-only access (VIEWER)" : undefined}
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {ingestingUrl ? "Extracting..." : "Extract"}
                </button>
              </div>
              {urlFormError && (
                <div role="alert" className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  {urlFormError}
                </div>
              )}
              {ingestingUrl && (
                <p className="text-[11px] text-indigo-700 font-medium">
                  Fetching and extracting reference URL content — large pages can take 30–90 seconds...
                </p>
              )}
            </form>
          </div>

          <div className="space-y-3">
            {documents.map((doc) => (
              <div key={doc.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Link2 className="h-4 w-4 text-slate-400" />
                    <span className="font-bold text-sm text-slate-900">{doc.title}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={doc.origin || "CLIENT_SUPPLIED"} />
                    <StatusBadge status={doc.extractionStatus} />
                    {!isViewer && (
                      <>
                        <label className="inline-flex items-center gap-1 px-2 py-1 rounded border border-indigo-200 bg-indigo-50 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 cursor-pointer">
                          {replacingDocId === doc.id ? "Replacing..." : "Replace"}
                          <input
                            type="file"
                            accept=".pdf,.txt,.md,.csv,.json"
                            className="hidden"
                            onChange={(e) => handleReplaceDoc(doc.id, e)}
                            disabled={replacingDocId === doc.id}
                          />
                        </label>
                        <button
                          onClick={() => deleteDocument(doc.id)}
                          disabled={isDeleting(doc.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-200 bg-rose-50 text-[11px] font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {doc.errorMessage && (
                  <p className="text-xs text-rose-600">{doc.errorMessage}</p>
                )}
                {Array.isArray(doc.proposedFacts) && doc.proposedFacts.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-700">
                      Proposed Extracted Facts ({doc.proposedFacts.length})
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {doc.proposedFacts.map((pf: any, idx: number) => (
                        <div key={idx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                          <div className="font-semibold text-slate-800">{pf.title}</div>
                          <div className="text-slate-600 mt-0.5">{pf.value}</div>
                        </div>
                      ))}
                    </div>
                    {doc.extractionStatus !== "CONFIRMED" && doc.origin !== "THIRD_PARTY_REFERENCE" && !isViewer && (
                      <button
                        type="button"
                        disabled={confirmingDocId === doc.id}
                        onClick={() => confirmDocFacts(doc)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {confirmingDocId === doc.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        {confirmingDocId === doc.id ? "Confirming..." : "Confirm Extracted Facts into Brain"}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : tab === "permissions" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">
              Research Permissions — {activeBrand?.name}
            </h2>
            <p className="text-xs text-slate-500">
              Agents strictly check these flags before running any research task.
            </p>
            {permissions && (
              <div className="space-y-2.5 text-xs">
                {[
                  ["generalWeb", "General Web Research", "Allow broad web searches when answering strategy and market queries."],
                  ["marketIndustry", "Market & Industry Research", "Allow market sizing, industry trends, and category benchmarks."],
                  ["competitorResearch", "Competitor Research", "Allow competitor positioning and landscape analysis jobs."],
                  ["audienceTrends", "Audience & Trend Research", "Allow audience behavior, pain point, and social trend discovery."],
                  ["specifiedWebsitesOnly", "Restrict to Specified Websites Only", "Limit agent web lookups exclusively to the Allowed Domains listed below."],
                  ["connectedSocialData", "Use Connected Social Account Data", "Allow referencing metrics/handles from connected social accounts."],
                ].map(([field, label, hint]) => (
                  <label
                    key={field}
                    className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
                  >
                    <div>
                      <div className="font-semibold text-slate-800 flex items-center gap-2">
                        <span>{label}</span>
                        {savingPermField === field && (
                          <span className="text-[10px] font-medium text-indigo-600">Saving...</span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{hint}</p>
                    </div>
                    <input
                      type="checkbox"
                      aria-label={label}
                      disabled={isViewer}
                      checked={Boolean((permissions as any)[field])}
                      onChange={(e) =>
                        togglePermission(field as keyof ResearchPermission, e.target.checked)
                      }
                      className="h-4 w-4 accent-indigo-600 mt-0.5 shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                    />
                  </label>
                ))}
                <div className="pt-2 space-y-1.5">
                  <label className="block font-semibold text-slate-700">
                    Allowed Domains (comma-separated)
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={domainText}
                      disabled={isViewer}
                      onChange={(e) => setDomainText(e.target.value)}
                      placeholder="example.com, techcrunch.com"
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 disabled:bg-slate-100 disabled:text-slate-500"
                    />
                    {!isViewer && (
                      <button
                        type="button"
                        onClick={saveDomains}
                        disabled={savingDomains}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        {savingDomains ? "Saving..." : "Save Domains"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-4">
            <form
              noValidate
              onSubmit={runTestResearch}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Search className="h-4 w-4 text-indigo-600" /> Run Permitted Research Job
              </h3>
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={researchCategory}
                  onChange={(e) => setResearchCategory(e.target.value)}
                  disabled={isViewer}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                >
                  <option value="COMPETITOR">Competitor Research</option>
                  <option value="MARKET_INDUSTRY">Market / Industry</option>
                  <option value="AUDIENCE_TREND">Audience / Trends</option>
                  <option value="GENERAL_WEB">General Web</option>
                  <option value="SPECIFIED_SITES">Specified Allowed Websites</option>
                </select>
                <input
                  required
                  value={researchQuery}
                  onChange={(e) => setResearchQuery(e.target.value)}
                  disabled={isViewer}
                  placeholder="Ask a research question..."
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                />
                <button
                  type="submit"
                  disabled={executingResearch || isViewer}
                  title={isViewer ? "Read-only access (VIEWER)" : undefined}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer disabled:cursor-not-allowed"
                >
                  {executingResearch && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {executingResearch ? "Executing..." : "Execute"}
                </button>
              </div>
              <input
                value={targetUrlsText}
                onChange={(e) => setTargetUrlsText(e.target.value)}
                disabled={isViewer}
                placeholder="Optional target URLs (comma-separated, e.g. https://example.com)"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
              />
              {researchNotice && (
                <div
                  role={researchNotice.kind === "ok" ? "status" : "alert"}
                  className={`p-2.5 rounded-lg border text-xs font-medium ${
                    researchNotice.kind === "ok"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-rose-50 border-rose-200 text-rose-700"
                  }`}
                >
                  {researchNotice.message}
                </div>
              )}
            </form>

            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {loading
                  ? "Research Execution History & Findings"
                  : `Research Execution History & Findings (${researchJobs.length})`}
              </div>
              {researchJobs.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 text-xs text-slate-500 text-center">
                  No research jobs executed yet for {activeBrand?.name}. Enter a question above and click Execute to inspect live findings and citations.
                </div>
              ) : (
                researchJobs.map((job) => (
                  <div key={job.id} className="bg-white border border-slate-200 rounded-2xl p-4 text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{job.question}</span>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={job.status} />
                        {!isViewer && (
                          <button
                            type="button"
                            onClick={() => retryResearchJob(job)}
                            disabled={executingResearch}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-indigo-200 bg-indigo-50 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 cursor-pointer"
                            title="Run a fresh research job using this question"
                          >
                            <RefreshCw className={`h-3 w-3 ${executingResearch ? "animate-spin" : ""}`} /> Retry
                          </button>
                        )}
                        {!isViewer && (
                          <button
                            onClick={() => deleteResearchJob(job.id)}
                            disabled={isDeleting(job.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-200 bg-rose-50 text-[11px] font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                    {job.blockedReason && (
                      <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">
                        Blocked: {job.blockedReason}
                      </div>
                    )}
                    {job.findings?.map((f: any) => (
                      <div key={f.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                        <div className="font-semibold text-slate-800">{f.claim}</div>
                        <div className="text-slate-600">{f.summary}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-2">
                          <Globe className="h-3 w-3" /> {f.publisher} • {f.sourceUrl} • Confidence: {f.confidence}
                        </div>
                      </div>
                    ))}
                    {Array.isArray(job.gaps) && job.gaps.length > 0 && (
                      <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200 text-[11px] text-amber-900">
                        <strong className="font-semibold">Gaps &amp; Brain Grounding: </strong>
                        {job.gaps.join("; ")}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : tab === "org" ? (
        <div className="space-y-5">
          {businesses.map((biz) => (
            <div key={biz.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{biz.name}</h3>
                  <p className="text-xs text-slate-500">
                    {biz.industry || "Business"} • {biz.geography || "Global"}
                  </p>
                </div>
                {!isViewer && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setEditBizTarget({ ...biz })}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Edit3 className="h-3 w-3" /> Edit Business
                    </button>
                    <button
                      onClick={() => deleteBusiness(biz)}
                      disabled={businesses.length <= 1 || isDeleting(biz.id)}
                      title={businesses.length <= 1 ? "Cannot delete the only active business" : `Delete ${biz.name}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" /> Delete Business
                    </button>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {biz.brands.map((br: any) => (
                  <div
                    key={br.id}
                    className={`p-4 rounded-xl border ${
                      activeBrand?.id === br.id
                        ? "border-indigo-400 bg-indigo-50/40"
                        : "border-slate-200 bg-slate-50/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-900">{br.name}</span>
                      <div className="flex items-center gap-2">
                        {!isViewer && (
                          <>
                            <button
                              onClick={() => setEditBrandTarget({ ...br })}
                              className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                              title="Edit Brand"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => deleteBrand(br)}
                              disabled={isDeleting(br.id)}
                              className="text-xs text-rose-500 hover:text-rose-700 disabled:opacity-50 cursor-pointer"
                              title="Delete Brand"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        {activeBrand?.id === br.id ? (
                          <StatusBadge status="ACTIVE" />
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              selectBrand(biz.id, br.id);
                              setBanner(`Switched active brand context to "${br.name}".`);
                            }}
                            className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                          >
                            Switch to Brand
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{br.description || br.positioning}</p>
                    <div className="text-[11px] text-slate-500 mt-2">
                      Channels: {(br.preferredChannels || []).join(", ") || "None"} • Brand Isolation: Enforced
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Social Accounts & Central Integration Status */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Social Integrations — {activeBrand?.name}
              </h3>
              {!isViewer && (
                <div className="flex flex-wrap gap-2">
                  {oauthStatus?.meta && (
                    <button
                      onClick={() => launchOAuthConnect("META")}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Connect via Meta OAuth
                    </button>
                  )}
                  {oauthStatus?.linkedin && (
                    <button
                      onClick={() => launchOAuthConnect("LINKEDIN")}
                      className="px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Connect via LinkedIn OAuth
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                Meta Platform App: {oauthStatus?.meta ? `Configured (${oauthStatus.metaApiVersion})` : "Not configured"}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                LinkedIn App: {oauthStatus?.linkedin ? "Configured" : "Not configured"}
              </span>
            </div>

            {!isViewer && (
              <div className="space-y-2">
              <form noValidate onSubmit={connectSocialAccount} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                <select
                  value={socialForm.platform}
                  onChange={(e) => {
                    setSocialFormError("");
                    setSocialForm({ ...socialForm, platform: e.target.value });
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                >
                  {["LINKEDIN", "INSTAGRAM", "FACEBOOK", "X"].map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <input
                  placeholder="Display Name"
                  value={socialForm.displayName}
                  onChange={(e) => {
                    setSocialFormError("");
                    setSocialForm({ ...socialForm, displayName: e.target.value });
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                />
                <input
                  placeholder="@handle"
                  value={socialForm.accountHandle}
                  onChange={(e) => {
                    setSocialFormError("");
                    setSocialForm({ ...socialForm, accountHandle: e.target.value });
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300"
                />
                <button
                  type="submit"
                  disabled={attachingSocial}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {attachingSocial ? "Attaching..." : "Attach Social Profile"}
                </button>
              </form>
              {socialFormError && (
                <div role="alert" className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  {socialFormError}
                </div>
              )}
              </div>
            )}

            {socialAccounts.length === 0 ? (
              <p className="text-xs text-slate-500">
                No social accounts connected for {activeBrand?.name} yet. MVP operates safely in Assist Mode.
              </p>
            ) : (
              <div className="space-y-2">
                {socialAccounts.map((sa) => (
                  <div key={sa.id} className="text-xs p-2.5 rounded-lg border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span>{sa.platform}: {sa.displayName} ({sa.accountHandle})</span>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={sa.status} />
                        {!isViewer && (
                          <button
                            onClick={() => disconnectSocialAccount(sa.id)}
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                            title="Disconnect"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span>Refresh: {sa.hasRefreshToken ? "Vaulted" : "None"}</span>
                      <span>
                        Expires: {sa.tokenExpiresAt ? new Date(sa.tokenExpiresAt).toLocaleDateString() : "Long-lived / unset"}
                      </span>
                      <a href="/automation" className="text-indigo-600 font-semibold hover:underline">
                        Manage Vault &amp; Queue →
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {!["OWNER", "ADMIN"].includes(currentUser?.role || "") ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 text-xs text-slate-600">
              Team administration and tenant retention settings require OWNER or ADMIN role. Your current role: <strong>{currentUser?.role}</strong>.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <form onSubmit={inviteTeamMember} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">Invite / Add Workspace Member</h3>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <input
                      required
                      placeholder="Full Name"
                      value={inviteForm.name}
                      onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300"
                    />
                    <input
                      required
                      type="email"
                      placeholder="Email"
                      value={inviteForm.email}
                      onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300"
                    />
                    <input
                      required
                      type="password"
                      minLength={8}
                      placeholder="Temporary Password (8+ chars)"
                      value={inviteForm.password}
                      onChange={(e) => setInviteForm({ ...inviteForm, password: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300"
                    />
                    <select
                      value={inviteForm.role}
                      onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
                      className="px-3 py-2 rounded-lg border border-slate-300"
                    >
                      {["ADMIN", "OPERATOR", "APPROVER", "VIEWER"].map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={invitingMember}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {invitingMember && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {invitingMember ? "Adding..." : "Add Member"}
                  </button>
                </form>

                <form onSubmit={openSavePolicyConfirm} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">Cadence & Data Retention Governance</h3>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Agency Cadence</label>
                      <select
                        value={cadenceInput}
                        onChange={(e) => setCadenceInput(e.target.value as "CONSERVATIVE" | "BALANCED" | "PROACTIVE")}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      >
                        <option value="CONSERVATIVE">CONSERVATIVE</option>
                        <option value="BALANCED">BALANCED</option>
                        <option value="PROACTIVE">PROACTIVE</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Archive Retention (Days)</label>
                      <input
                        type="number"
                        min={30}
                        max={3650}
                        value={retentionDaysInput}
                        onChange={(e) => setRetentionDaysInput(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={(e) => openSavePolicyConfirm(e)}
                      disabled={savingPolicy}
                      className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {savingPolicy ? "Saving..." : "Save Policy"}
                    </button>
                    <div className="flex items-center gap-2 flex-wrap">
                      {retentionInfo && (
                        <button
                          type="button"
                          disabled={purgingArchives}
                          onClick={purgeExpiredArchives}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {purgingArchives && <Loader2 className="h-3 w-3 animate-spin" />}
                          {purgingArchives ? "Purging..." : `Purge Expired (${retentionInfo.expiredArchivedConversations})`}
                        </button>
                      )}
                      {activeBrand && (
                        <button
                          type="button"
                          onClick={eraseActiveBrandFiles}
                          disabled={erasingBrandData}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {erasingBrandData ? "Erasing..." : `Hard-Erase Brand Data & Files (${activeBrand.name})`}
                        </button>
                      )}
                    </div>
                  </div>
                  {purgeResult && (
                    <div
                      role="status"
                      className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                        purgeResult.error
                          ? "bg-rose-50 border-rose-200 text-rose-700"
                          : "bg-emerald-50 border-emerald-200 text-emerald-800"
                      }`}
                    >
                      <span>
                        {purgeResult.error
                          ? `Purge failed: ${purgeResult.error}`
                          : `Purge complete — ${purgeResult.purgedArchivedConversations} archived conversation(s), ${purgeResult.erasedDocuments} document(s), and ${purgeResult.erasedAssets} creative asset(s) purged.`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPurgeResult(null)}
                        className="text-[11px] font-semibold underline shrink-0 cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </form>
              </div>

              {currentUser?.role === "OWNER" && (
                <div className="bg-rose-50/70 border border-rose-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-rose-900">Danger Zone — Delete Workspace</h3>
                    <p className="text-xs text-rose-800 mt-0.5">
                      {tenant?.slug === "acme-growth-group"
                        ? "The seeded demo workspace (Acme Growth Group) is protected and cannot be deleted."
                        : `Permanently remove "${tenant?.name}" and all nested brands, users, records, and uploaded files.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={deleteCurrentWorkspace}
                    disabled={!tenant || tenant.slug === "acme-growth-group" || confirmBusy}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete Workspace
                  </button>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Team Members &amp; Scoped Brand Access ({activeBrand?.name})
                </h3>
                <p className="text-[11px] text-slate-500">
                  When non-admin members are explicitly assigned to {activeBrand?.name}, only assigned Operators, Approvers, and Viewers can access it. Workspace Owners &amp; Admins always retain full access.
                </p>
                <div className="space-y-2">
                  {loadingMembers && teamMembers.length === 0 && (
                    <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500 flex items-center gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" /> Loading workspace members...
                    </div>
                  )}
                  {teamMembers.map((m) => {
                    const hasBrandAccess = brandMembers.some((bm) => bm.userId === m.userId);
                    const isWorkspaceAdmin = ["OWNER", "ADMIN"].includes(m.role);
                    return (
                      <div key={m.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-bold text-slate-900">{m.user?.name} ({m.user?.email})</div>
                          <div className="text-[11px] text-slate-500">Tenant Role: {m.role}</div>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <select
                            value={m.role}
                            disabled={m.userId === currentUser?.id || updatingMemberId === m.id}
                            onChange={(e) => updateMemberRole(m.id, e.target.value)}
                            className="px-2 py-1 rounded border border-slate-300 disabled:opacity-50"
                          >
                            {["OWNER", "ADMIN", "OPERATOR", "APPROVER", "VIEWER"].map((r) => (
                              <option key={r} value={r}>{r}</option>
                            ))}
                          </select>
                          {updatingMemberId === m.id && (
                            <span className="text-[11px] font-medium text-indigo-600">Saving role...</span>
                          )}
                          {isWorkspaceAdmin ? (
                            <span className="px-2.5 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold">
                              Full Workspace Access
                            </span>
                          ) : (
                            <>
                              {hasBrandAccess && (
                                <span className="px-2 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold">
                                  Assigned ({brandMembers.find((bm) => bm.userId === m.userId)?.role || m.role})
                                </span>
                              )}
                              <button
                                onClick={() => toggleBrandAccess(m.userId, hasBrandAccess, m.user?.name || m.user?.email, m.role)}
                                disabled={isDeleting(m.userId)}
                                className={`px-2.5 py-1 rounded font-semibold disabled:opacity-50 cursor-pointer ${
                                  hasBrandAccess
                                    ? "bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100"
                                    : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                                }`}
                              >
                                {isDeleting(m.userId)
                                  ? hasBrandAccess
                                    ? "Assigning..."
                                    : "Removing..."
                                  : hasBrandAccess
                                  ? "Remove Assignment"
                                  : "Restrict/Assign Brand"}
                              </button>
                            </>
                          )}
                          {m.userId !== currentUser?.id && (
                            <button
                              onClick={() => removeTeamMember(m.id, m.user?.email)}
                              disabled={isDeleting(m.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold disabled:opacity-50 cursor-pointer"
                              title="Remove Member"
                            >
                              <Trash2 className="h-3 w-3" /> Remove
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {roles.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                  <h3 className="text-sm font-bold text-slate-900">Role Permission Matrix</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {roles.map((r) => (
                      <div key={r.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                        <div className="font-bold text-slate-900">{r.code} — {r.name}</div>
                        <div className="text-slate-500 mt-0.5">{r.description}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Add Fact Modal */}
      {factOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <form onSubmit={saveFact} noValidate className="bg-white rounded-2xl border border-slate-200 max-w-md w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
              <h3 className="text-base font-bold text-slate-900">Add Confirmed Brain Fact</h3>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-4">
            {factFormError && (
              <div role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {factFormError}
              </div>
            )}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Scope</label>
                <select
                  value={factForm.scopeType}
                  onChange={(e) => setFactForm({ ...factForm, scopeType: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                >
                  <option value="BRAND">Brand-only (Isolated)</option>
                  <option value="BUSINESS">Business-wide</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Category</label>
                <select
                  value={factForm.category}
                  onChange={(e) => setFactForm({ ...factForm, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                >
                  {["PROFILE", "PRODUCT", "AUDIENCE", "TONE", "GUIDELINES", "CLAIM", "OFFER", "OBJECTIVE"].map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Title</label>
              <input
                required
                value={factForm.title}
                onChange={(e) => setFactForm({ ...factForm, title: e.target.value })}
                placeholder="Approved Guarantee"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Fact Value</label>
              <textarea
                rows={3}
                required
                value={factForm.value}
                onChange={(e) => setFactForm({ ...factForm, value: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                onClick={() => setFactOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingFact}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {savingFact && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {savingFact ? "Saving..." : "Save Fact"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Business Modal */}
      {newBizOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <form onSubmit={createBusiness} noValidate className="bg-white rounded-2xl border border-slate-200 max-w-md w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
              <h3 className="text-base font-bold text-slate-900">Create Business</h3>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-4">
            {bizFormError && (
              <div
                role="alert"
                className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium"
              >
                {bizFormError}
              </div>
            )}
            <input
              required
              placeholder="Business Name"
              value={bizForm.name}
              onChange={(e) => {
                if (bizFormError) setBizFormError("");
                setBizForm({ ...bizForm, name: e.target.value });
              }}
              aria-invalid={Boolean(bizFormError)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              placeholder="Industry"
              value={bizForm.industry}
              onChange={(e) => setBizForm({ ...bizForm, industry: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              placeholder="Geography"
              value={bizForm.geography}
              onChange={(e) => setBizForm({ ...bizForm, geography: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <textarea
              rows={2}
              placeholder="Description"
              value={bizForm.description}
              onChange={(e) => setBizForm({ ...bizForm, description: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                disabled={creatingBusiness}
                onClick={() => {
                  setBizFormError("");
                  setNewBizOpen(false);
                }}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingBusiness}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {creatingBusiness && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {creatingBusiness ? "Creating..." : "Create Business"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Brand Modal */}
      {newBrandOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <form onSubmit={createBrand} noValidate className="bg-white rounded-2xl border border-slate-200 max-w-md w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
              <h3 className="text-base font-bold text-slate-900">
                Create Brand
              </h3>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-4">
            {brandFormError && (
              <div role="alert" className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {brandFormError}
              </div>
            )}
            {businesses.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Parent Business
                </label>
                <select
                  value={newBrandBusinessId || activeBusiness?.id || businesses[0]?.id || ""}
                  onChange={(e) => setNewBrandBusinessId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                >
                  {businesses.map((biz) => (
                    <option key={biz.id} value={biz.id}>
                      {biz.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <input
              required
              placeholder="Brand Name"
              value={brandForm.name}
              onChange={(e) => setBrandForm({ ...brandForm, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <textarea
              rows={2}
              placeholder="Brand Description"
              value={brandForm.description}
              onChange={(e) => setBrandForm({ ...brandForm, description: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              placeholder="Tone of Voice (e.g., Bold, helpful, concise)"
              value={brandForm.toneOfVoice}
              onChange={(e) => setBrandForm({ ...brandForm, toneOfVoice: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              placeholder="Positioning statement"
              value={brandForm.positioning}
              onChange={(e) => setBrandForm({ ...brandForm, positioning: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={brandForm.shareBusinessFacts}
                onChange={(e) => setBrandForm({ ...brandForm, shareBusinessFacts: e.target.checked })}
              />
              Allow sharing parent business-level facts (brand facts remain strictly isolated)
            </label>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                disabled={creatingBrand}
                onClick={() => setNewBrandOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingBrand}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {creatingBrand && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {creatingBrand ? "Creating..." : "Create Brand"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Fact Modal */}
      {editingFact && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <form onSubmit={saveFactEdit} className="bg-white rounded-2xl border border-slate-200 max-w-md w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
              <h3 className="text-base font-bold text-slate-900">Edit Brain Fact (v{editingFact.version} -&gt; v{editingFact.version + 1})</h3>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-4">
              <input
                required
                value={editFactForm.title}
                onChange={(e) => setEditFactForm({ ...editFactForm, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <textarea
                rows={3}
                required
                value={editFactForm.value}
                onChange={(e) => setEditFactForm({ ...editFactForm, value: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                disabled={savingFactEdit}
                onClick={() => setEditingFact(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingFactEdit}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {savingFactEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {savingFactEdit ? "Saving..." : "Save New Version"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fact Version History Modal */}
      {historyFact && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-3 max-h-[80dvh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Fact History — {historyFact.title}</h3>
              <button onClick={() => setHistoryFact(null)} className="text-xs font-semibold text-slate-500 cursor-pointer">Close</button>
            </div>
            <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs">
              <div className="font-bold text-indigo-900">Current (v{historyFact.version})</div>
              <div className="text-indigo-800 mt-0.5">{historyFact.value}</div>
            </div>
            {(historyFact.versions || []).map((v: any) => (
              <div key={v.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div className="font-semibold text-slate-800">v{v.version} • {v.provenance}</div>
                <div className="text-slate-600 mt-0.5">{v.value}</div>
                {v.changeReason && <div className="text-[11px] text-slate-400 mt-1">{v.changeReason}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edit Business Modal */}
      {editBizTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <form onSubmit={saveBusinessEdit} noValidate className="bg-white rounded-2xl border border-slate-200 max-w-md w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
              <h3 className="text-base font-bold text-slate-900">Edit Business</h3>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-3">
              <input required value={editBizTarget.name} onChange={(e) => setEditBizTarget({ ...editBizTarget, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input placeholder="Industry" value={editBizTarget.industry || ""} onChange={(e) => setEditBizTarget({ ...editBizTarget, industry: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input placeholder="Geography" value={editBizTarget.geography || ""} onChange={(e) => setEditBizTarget({ ...editBizTarget, geography: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <textarea rows={2} placeholder="Description" value={editBizTarget.description || ""} onChange={(e) => setEditBizTarget({ ...editBizTarget, description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                disabled={savingBizEdit}
                onClick={() => setEditBizTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingBizEdit}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {savingBizEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {savingBizEdit ? "Saving..." : "Save Business"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Brand Modal */}
      {editBrandTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <form onSubmit={saveBrandEdit} noValidate className="bg-white rounded-2xl border border-slate-200 max-w-md w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
              <h3 className="text-base font-bold text-slate-900">Edit Brand</h3>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Parent Business</label>
                <div className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                  {businesses.find((b) => b.id === editBrandTarget.businessId)?.name || activeBusiness?.name || "Workspace Business"}
                </div>
                <p className="text-[10px] text-slate-500 mt-1">
                  Parent business is fixed after creation to preserve Brain fact isolation and audit history.
                </p>
              </div>
              <input required value={editBrandTarget.name} onChange={(e) => setEditBrandTarget({ ...editBrandTarget, name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <textarea rows={2} placeholder="Description" value={editBrandTarget.description || ""} onChange={(e) => setEditBrandTarget({ ...editBrandTarget, description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input placeholder="Tone of Voice" value={editBrandTarget.toneOfVoice || ""} onChange={(e) => setEditBrandTarget({ ...editBrandTarget, toneOfVoice: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
              <input placeholder="Positioning" value={editBrandTarget.positioning || ""} onChange={(e) => setEditBrandTarget({ ...editBrandTarget, positioning: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                disabled={savingBrandEdit}
                onClick={() => setEditBrandTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingBrandEdit}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {savingBrandEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {savingBrandEdit ? "Saving..." : "Save Brand"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Restrict Brand Access Confirmation Modal */}
      {restrictConfirmMember && activeBrand && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 shrink-0 bg-white">
              <h3 className="text-base font-bold text-slate-900">Restrict Brand Access?</h3>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto">
              <p className="text-xs text-slate-600 leading-relaxed">
                Assigning <strong>{restrictConfirmMember.label}</strong> as the first scoped member on{" "}
                <strong>{activeBrand.name}</strong> will limit visibility for unassigned non-Admin operators
                (Workspace Owners and Admins retain full access).
              </p>
            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                onClick={() => setRestrictConfirmMember(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = restrictConfirmMember;
                  setRestrictConfirmMember(null);
                  executeToggleBrandAccess(target.userId, false, target.role);
                }}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Assign & Restrict
              </button>
            </div>
          </div>
        </div>
      )}

      {replaceToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 shadow-lg flex items-start gap-2"
        >
          <span className="flex-1">{replaceToast}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setReplaceToast(null)}
            className="text-emerald-700 hover:text-emerald-950 font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}
      {purgeResult && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Purge Expired Result"
          className="fixed inset-0 z-[70] bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setPurgeResult(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 max-w-sm w-full p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900">
              {purgeResult.error ? "Purge Expired Failed" : "Purge Expired Complete"}
            </h3>
            {purgeResult.error ? (
              <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
                {purgeResult.error}
              </p>
            ) : (
              <ul className="text-xs text-slate-700 space-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-3">
                <li>Archived conversations purged: <strong>{purgeResult.purgedArchivedConversations}</strong></li>
                <li>Expired documents purged: <strong>{purgeResult.erasedDocuments}</strong></li>
                <li>Expired creative assets purged: <strong>{purgeResult.erasedAssets}</strong></li>
              </ul>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPurgeResult(null)}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ""}
        description={confirmState?.description || ""}
        confirmLabel={confirmState?.confirmLabel || "Confirm"}
        requireTypedText={confirmState?.requireTypedText}
        requireTypedLabel={confirmState?.requireTypedLabel}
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
