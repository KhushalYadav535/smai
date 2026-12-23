"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  FileSpreadsheet,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { StatusBadge } from "@/components/StatusBadge";
import { apiRequest } from "@/lib/api";
import { useWorkspace } from "@/lib/workspaceContext";

interface MetricRow {
  id: string;
  platform: string;
  label?: string;
  periodStart: string;
  periodEnd: string;
  impressions?: number;
  reach?: number;
  engagements?: number;
  clicks?: number;
  leads?: number;
  spend?: number;
  currency: string;
  derivedCtr?: number;
  derivedCpc?: number;
  derivedCpl?: number;
}

interface InsightRecord {
  id: string;
  summary: string;
  observedFacts: string[];
  trends: string[];
  hypotheses: string[];
  experiments: string[];
  recommendations: string[];
  limitations: string[];
  createdAt: string;
}

interface AdSimulation {
  id: string;
  channel: string;
  objective: string;
  geography: string;
  audience: string;
  durationDays: number;
  totalBudget: number;
  dailyBudget: number;
  currency: string;
  confidence: string;
  assumptions?: {
    requestedChannel?: string;
    requestedChannels?: string[];
    [key: string]: any;
  };
  scenarios: {
    displayChannel?: string;
    requestedChannels?: string[];
    low: any;
    base: any;
    high: any;
    channelBreakdown: any[];
  };
  benchmarkSnapshot: Array<{
    channel: string;
    channelLabel?: string;
    sourceType: string;
    sourceName: string;
    observedDate: string;
    applicabilityNotes: string;
  }>;
  uncertaintyFactors: string[];
  createdAt: string;
}

export default function PerformancePage() {
  const { activeBrand, user: currentUser } = useWorkspace();
  const isViewer = currentUser?.role === "VIEWER";
  const [tab, setTab] = useState<"metrics" | "simulation">("metrics");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("tab") === "simulation") setTab("simulation");
    }
  }, []);
  const [metrics, setMetrics] = useState<MetricRow[]>([]);
  const [insights, setInsights] = useState<InsightRecord[]>([]);
  const [simulations, setSimulations] = useState<AdSimulation[]>([]);
  const [campaigns, setCampaigns] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [loadedBrandId, setLoadedBrandId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [csvMode, setCsvMode] = useState(false);
  const [csvFilename, setCsvFilename] = useState("");
  const [csvText, setCsvText] = useState("");
  const createEmptyManualRow = () => ({
    platform: "LINKEDIN",
    label: "",
    campaignId: "",
    periodStart: "",
    periodEnd: "",
    impressions: "",
    reach: "",
    engagements: "",
    clicks: "",
    leads: "",
    spend: "",
  });
  const [manualRow, setManualRow] = useState(createEmptyManualRow);
  const [importPeriodStart, setImportPeriodStart] = useState("");
  const [importPeriodEnd, setImportPeriodEnd] = useState("");
  const resetImportForm = () => {
    setCsvMode(false);
    setCsvFilename("");
    setCsvText("");
    setManualRow(createEmptyManualRow());
    setImportPeriodStart("");
    setImportPeriodEnd("");
  };
  const openImportModal = () => {
    resetImportForm();
    setImportOpen(true);
  };
  const [analyzing, setAnalyzing] = useState(false);
  const [importingMetrics, setImportingMetrics] = useState(false);
  const analyzingRef = useRef(false);
  const importingMetricsRef = useRef(false);
  const simulatingRef = useRef(false);
  const [deletingIds, setDeletingIds] = useState<Record<string, boolean>>({});
  const isDeleting = (id: string) => Boolean(deletingIds[id]);
  const markDeleting = (id: string, active: boolean) =>
    setDeletingIds((prev) => {
      if (active) return { ...prev, [id]: true };
      const next = { ...prev };
      delete next[id];
      return next;
    });

  // Ad simulation form
  const [simForm, setSimForm] = useState({
    channel: "MULTI_CHANNEL",
    objective: "LEADS",
    geography: "North America / Global Tier-1",
    audience: "B2B decision makers & growth teams",
    durationDays: 30,
    totalBudget: 2500,
    currency: "USD",
    useCustom: false,
    customCpm: "18",
    customCtr: "0.015",
    customCvr: "0.05",
    customFreq: "2.2",
  });
  const [simulating, setSimulating] = useState(false);
  const [importError, setImportError] = useState("");
  const loadSeqRef = useRef(0);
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

  const loadData = useCallback(async (silent = false) => {
    if (!activeBrand?.id) return;
    const seq = ++loadSeqRef.current;
    if (!silent) setLoading(true);
    try {
      const [perfRes, simRes, campRes] = await Promise.all([
        apiRequest<{ metrics: MetricRow[]; insights: InsightRecord[] }>(
          `/brands/${activeBrand.id}/performance`
        ),
        apiRequest<{ simulations: AdSimulation[] }>(
          `/ad-simulations?brandId=${activeBrand.id}`
        ),
        apiRequest<{ campaigns: Array<{ id: string; name: string }> }>(
          `/brands/${activeBrand.id}/campaigns`
        ),
      ]);
      if (seq !== loadSeqRef.current) return;
      setMetrics(perfRes.metrics || []);
      setInsights(perfRes.insights || []);
      setSimulations(simRes.simulations || []);
      setCampaigns(campRes.campaigns || []);
      setLoadedBrandId(activeBrand.id);
    } catch (err: any) {
      if (seq === loadSeqRef.current) setError(err?.message || "Failed to load performance data.");
    } finally {
      if (seq === loadSeqRef.current) setLoading(false);
    }
  }, [activeBrand?.id]);

  useEffect(() => {
    setBanner("");
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(""), 6500);
    return () => clearTimeout(t);
  }, [banner]);

  async function handleImportMetrics(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBrand || importingMetricsRef.current) return;
    // Z197: Explicit in-app validation inside the modal (never native browser popups only)
    setImportError("");
    setError("");
    setBanner("");
    if (csvMode && !csvText.trim()) {
      setImportError("Paste CSV rows or choose a .csv file before importing.");
      return;
    }
    if (!csvMode && !manualRow.label.trim()) {
      setImportError("Campaign / Post Label is required.");
      return;
    }
    importingMetricsRef.current = true;
    setImportingMetrics(true);
    const effectiveStart = (csvMode ? importPeriodStart : manualRow.periodStart).trim() || null;
    const effectiveEnd = (csvMode ? importPeriodEnd : manualRow.periodEnd).trim() || null;
    try {
      const imported = await apiRequest<{ import?: any; metrics?: MetricRow[]; deduplicated?: boolean }>(
        "/performance/imports",
        {
          method: "POST",
          body: {
            brandId: activeBrand.id,
            sourceType: csvMode ? "CSV" : "MANUAL",
            filename: csvMode && csvFilename ? csvFilename : undefined,
            periodStart: effectiveStart,
            periodEnd: effectiveEnd,
            ...(csvMode
              ? { csvText }
              : {
                  rows: [
                    {
                      ...manualRow,
                      label: manualRow.label.trim(),
                      impressions: manualRow.impressions === "" ? 0 : Number(manualRow.impressions),
                      reach: manualRow.reach === "" ? 0 : Number(manualRow.reach),
                      engagements: manualRow.engagements === "" ? 0 : Number(manualRow.engagements),
                      clicks: manualRow.clicks === "" ? 0 : Number(manualRow.clicks),
                      leads: manualRow.leads === "" ? 0 : Number(manualRow.leads),
                      spend: manualRow.spend === "" ? 0 : Number(manualRow.spend),
                      periodStart: effectiveStart || undefined,
                      periodEnd: effectiveEnd || undefined,
                      campaignId: manualRow.campaignId || undefined,
                    },
                  ],
                }),
          },
        }
      );
      // Z205: Update metrics list & tab counts immediately from the API response before background refresh.
      if (Array.isArray(imported?.metrics) && imported.metrics.length > 0) {
        const addedIds = new Set(imported.metrics.map((m) => m.id));
        loadSeqRef.current += 1;
        setMetrics((prev) => [...imported.metrics!, ...prev.filter((m) => !addedIds.has(m.id))]);
      }
      setImportOpen(false);
      setImportError("");
      resetImportForm();
      setBanner(
        imported?.deduplicated
          ? "Identical import already recorded — reused existing metric rows."
          : `Imported ${imported?.metrics?.length || 1} performance metric row(s) and updated derived ratios.`
      );
      loadData(true).catch(() => {});
    } catch (err: any) {
      const details = Array.isArray(err?.details) && err.details.length > 0
        ? err.details.join(" • ")
        : "";
      const msg = details || err?.message || "Failed to import metrics.";
      setImportError(msg);
    } finally {
      importingMetricsRef.current = false;
      setImportingMetrics(false);
    }
  }

  async function handleGenerateInsights() {
    if (!activeBrand || analyzingRef.current) return;
    analyzingRef.current = true;
    setAnalyzing(true);
    setError("");
    setBanner("");
    try {
      await apiRequest(`/brands/${activeBrand.id}/performance/insights`, { method: "POST" });
      setBanner("Performance Analyst generated new observed-fact insights.");
      await loadData(true);
    } catch (err: any) {
      setError(err?.message || "Failed to generate insights.");
    } finally {
      analyzingRef.current = false;
      setAnalyzing(false);
    }
  }

  async function handleRunSimulation(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBrand || simulatingRef.current) return;
    simulatingRef.current = true;
    setSimulating(true);
    setError("");
    setBanner("");
    try {
      const isLinkedInInstagram = simForm.channel === "LINKEDIN_INSTAGRAM";
      await apiRequest("/ad-simulations", {
        method: "POST",
        body: {
          brandId: activeBrand.id,
          channel: isLinkedInInstagram ? "MULTI_CHANNEL" : simForm.channel,
          ...(isLinkedInInstagram ? { channels: ["LINKEDIN_ADS", "INSTAGRAM_ADS"] } : {}),
          objective: simForm.objective,
          geography: simForm.geography,
          audience: simForm.audience,
          durationDays: Number(simForm.durationDays),
          totalBudget: Number(simForm.totalBudget),
          currency: simForm.currency,
          customAssumptions: simForm.useCustom
            ? {
                cpm: Number(simForm.customCpm),
                ctr: Number(simForm.customCtr),
                cvr: Number(simForm.customCvr),
                avgFrequency: Number(simForm.customFreq),
              }
            : null,
        },
      });
      setBanner("Pre-spend advertising simulation completed with transparent assumptions.");
      await loadData(true);
    } catch (err: any) {
      setError(err?.message || "Failed to run ad simulation.");
    } finally {
      simulatingRef.current = false;
      setSimulating(false);
    }
  }

  function deleteMetric(metricId: string) {
    if (isDeleting(metricId)) return;
    const m = metrics.find((x) => x.id === metricId);
    setConfirmState({
      title: "Delete Metric Record",
      description: `Delete metric record "${m?.label || m?.platform || "this row"}"? This cannot be undone.`,
      confirmLabel: "Delete Metric",
      action: async () => {
        if (isDeleting(metricId)) return;
        markDeleting(metricId, true);
        setError("");
        setBanner("");
        setMetrics((prev) => prev.filter((x) => x.id !== metricId));
        setInsights([]);
        try {
          await apiRequest(`/performance/metrics/${metricId}`, { method: "DELETE", timeoutMs: 30000 });
          setBanner("Metric record deleted.");
          // Z107: Close dialog immediately once DELETE resolves; refresh metrics asynchronously.
          loadData(true).catch(() => {});
        } catch (err: any) {
          setError(err?.message || "Failed to delete metric record.");
          loadData(true).catch(() => {});
        } finally {
          markDeleting(metricId, false);
        }
      },
    });
  }

  function deleteSimulation(simulationId: string) {
    if (isDeleting(simulationId)) return;
    const sim = simulations.find((s) => s.id === simulationId);
    setConfirmState({
      title: "Delete Ad Simulation",
      description: `Delete ad simulation "${sim?.channel || "this scenario"}"? This cannot be undone.`,
      confirmLabel: "Delete Simulation",
      action: async () => {
        if (isDeleting(simulationId)) return;
        markDeleting(simulationId, true);
        setError("");
        setBanner("");
        setSimulations((prev) => prev.filter((s) => s.id !== simulationId));
        try {
          await apiRequest(`/ad-simulations/${simulationId}`, { method: "DELETE", timeoutMs: 30000 });
          setBanner("Ad simulation deleted.");
          // Z107: Close dialog immediately once DELETE resolves; refresh simulations asynchronously.
          loadData(true).catch(() => {});
        } catch (err: any) {
          setError(err?.message || "Failed to delete ad simulation.");
          loadData(true).catch(() => {});
        } finally {
          markDeleting(simulationId, false);
        }
      },
    });
  }

  const totals = metrics.reduce(
    (acc, m) => {
      acc.impressions += m.impressions || 0;
      acc.engagements += m.engagements || 0;
      acc.clicks += m.clicks || 0;
      acc.leads += m.leads || 0;
      acc.spend += m.spend || 0;
      return acc;
    },
    { impressions: 0, engagements: 0, clicks: 0, leads: 0, spend: 0 }
  );

  const platformChartRows = Object.values(
    metrics.reduce<
      Record<
        string,
        { platform: string; impressions: number; clicks: number; leads: number; spend: number }
      >
    >((acc, m) => {
      if (!acc[m.platform]) {
        acc[m.platform] = {
          platform: m.platform,
          impressions: 0,
          clicks: 0,
          leads: 0,
          spend: 0,
        };
      }
      acc[m.platform].impressions += m.impressions || 0;
      acc[m.platform].clicks += m.clicks || 0;
      acc[m.platform].leads += m.leads || 0;
      acc[m.platform].spend += m.spend || 0;
      return acc;
    }, {})
  );
  const maxImpressions = Math.max(1, ...platformChartRows.map((p) => p.impressions));
  const maxClicks = Math.max(1, ...platformChartRows.map((p) => p.clicks));
  const maxLeads = Math.max(1, ...platformChartRows.map((p) => p.leads));
  const maxSpend = Math.max(1, ...platformChartRows.map((p) => p.spend));

  return (
    <AppShell
      title="Performance & Ad Simulation"
      subtitle="Analyze imported marketing metrics and run transparent pre-spend advertising cost simulations."
      actions={
        !isViewer ? (
          <div className="flex gap-2">
            <button
              onClick={openImportModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Import Metrics / CSV
            </button>
            {metrics.length > 0 && (
              <button
                onClick={handleGenerateInsights}
                disabled={analyzing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                {analyzing ? "Analyzing..." : "Generate Analyst Insights"}
              </button>
            )}
          </div>
        ) : undefined
      }
    >
      <div className="flex gap-2 mb-5 border-b border-slate-200 pb-3">
        <button
          onClick={() => {
            setBanner("");
            setError("");
            setTab("metrics");
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
            tab === "metrics"
              ? "bg-indigo-600 text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5" />
          {loading || (activeBrand?.id && loadedBrandId !== activeBrand.id)
            ? "Performance Analytics (…)"
            : `Performance Analytics (${metrics.length})`}
        </button>
        <button
          onClick={() => {
            setBanner("");
            setError("");
            setTab("simulation");
          }}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
            tab === "simulation"
              ? "bg-indigo-600 text-white"
              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          <Calculator className="h-3.5 w-3.5" />
          {loading || (activeBrand?.id && loadedBrandId !== activeBrand.id)
            ? "Advertising Cost Simulation (…)"
            : `Advertising Cost Simulation (${simulations.length})`}
        </button>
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
          Loading performance workspace...
        </div>
      ) : tab === "metrics" ? (
        <div className="space-y-6">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              { label: "Impressions", value: totals.impressions.toLocaleString() },
              { label: "Engagements", value: totals.engagements.toLocaleString() },
              { label: "Clicks", value: totals.clicks.toLocaleString() },
              { label: "Leads", value: totals.leads.toLocaleString() },
              { label: "Reported Spend", value: `$${totals.spend.toLocaleString()}` },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="text-xs font-medium text-slate-500">{k.label}</div>
                <div className="text-xl font-bold text-slate-900 mt-1">{k.value}</div>
              </div>
            ))}
          </div>

          {totals.impressions === 0 && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>No metrics imported yet:</strong> After recording live social posts in Content Studio, upload a CSV or enter manual post metrics here so reports stay grounded in real numbers.
              </span>
              {!isViewer && (
                <button
                  type="button"
                  onClick={openImportModal}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold cursor-pointer"
                >
                  Import Metrics
                </button>
              )}
            </div>
          )}

          {/* Platform Breakdown Charts */}
          {platformChartRows.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Channel Performance Breakdown</h2>
                  <p className="text-xs text-slate-500">
                    Comparative visualization across imported platforms (Impressions, Clicks, Leads &amp; Spend)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" /> Impressions
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> Clicks
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Leads
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Spend
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {platformChartRows.map((row) => {
                  const ctr = row.impressions > 0 ? ((row.clicks / row.impressions) * 100).toFixed(2) : "—";
                  const cpl = row.leads > 0 && row.spend > 0 ? `$${(row.spend / row.leads).toFixed(2)}` : "—";
                  return (
                    <div key={row.platform} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900">{row.platform}</span>
                        <span className="text-[11px] text-slate-500 font-medium">
                          CTR: <strong>{ctr}{ctr !== "—" ? "%" : ""}</strong> • CPL: <strong>{cpl}</strong>
                        </span>
                      </div>
                      {[
                        { label: "Impressions", value: row.impressions.toLocaleString(), pct: (row.impressions / maxImpressions) * 100, color: "bg-indigo-600" },
                        { label: "Clicks", value: row.clicks.toLocaleString(), pct: (row.clicks / maxClicks) * 100, color: "bg-sky-500" },
                        { label: "Leads", value: row.leads.toLocaleString(), pct: (row.leads / maxLeads) * 100, color: "bg-emerald-500" },
                        { label: "Spend", value: `$${row.spend.toLocaleString()}`, pct: (row.spend / maxSpend) * 100, color: "bg-amber-500" },
                      ].map((bar) => (
                        <div key={bar.label} className="space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-600">
                            <span>{bar.label}</span>
                            <span className="font-semibold text-slate-800">{bar.value}</span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className={`h-2 rounded-full ${bar.color} transition-all`}
                              style={{ width: `${Math.max(bar.pct, bar.pct > 0 ? 4 : 0)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Analyst Insights */}
          {insights.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-base font-bold text-slate-900">Performance Analyst Insights</h2>
                <span className="text-xs text-slate-400">
                  {new Date(insights[0].createdAt).toLocaleString()}
                </span>
              </div>
              {metrics.length === 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                  No imported metric records currently exist for this brand. Click <strong>Generate Analyst Insights</strong> after importing new records for an updated report.
                </div>
              )}
              <p className="text-sm text-slate-700">{insights[0].summary}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200">
                  <div className="font-bold text-emerald-900 mb-1">Observed Facts (Grounded)</div>
                  <ul className="list-disc list-inside text-emerald-800 space-y-1">
                    {insights[0].observedFacts.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200">
                  <div className="font-bold text-amber-900 mb-1">Hypotheses (Not Proven Causation)</div>
                  <ul className="list-disc list-inside text-amber-800 space-y-1">
                    {insights[0].hypotheses.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 rounded-xl bg-indigo-50/40 border border-indigo-200">
                  <div className="font-bold text-indigo-900 mb-1">Recommended Experiments</div>
                  <ul className="list-disc list-inside text-indigo-800 space-y-1">
                    {insights[0].experiments.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="font-bold text-slate-700 mb-1">Data Limitations</div>
                  <ul className="list-disc list-inside text-slate-600 space-y-1">
                    {insights[0].limitations.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Metrics Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 font-semibold text-sm text-slate-800">
              Imported Performance Records
            </div>
            {metrics.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No metrics imported yet. Import manual rows or CSV data to track performance and generate AI analyst insights.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-3">Platform</th>
                      <th className="px-4 py-3">Label</th>
                      <th className="px-4 py-3">Impr.</th>
                      <th className="px-4 py-3">Engag.</th>
                      <th className="px-4 py-3">Clicks</th>
                      <th className="px-4 py-3">CTR %</th>
                      <th className="px-4 py-3">Leads</th>
                      <th className="px-4 py-3">Spend</th>
                      <th className="px-4 py-3">CPL</th>
                      {!isViewer && <th className="px-4 py-3 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {metrics.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-semibold text-slate-900">{m.platform}</td>
                        <td className="px-4 py-3 text-slate-700">{m.label}</td>
                        <td className="px-4 py-3">{m.impressions?.toLocaleString() ?? "—"}</td>
                        <td className="px-4 py-3">{m.engagements?.toLocaleString() ?? "—"}</td>
                        <td className="px-4 py-3">{m.clicks?.toLocaleString() ?? "—"}</td>
                        <td className="px-4 py-3">{m.derivedCtr !== null && m.derivedCtr !== undefined ? `${Number(m.derivedCtr).toFixed(2)}%` : "—"}</td>
                        <td className="px-4 py-3">{m.leads ?? "—"}</td>
                        <td className="px-4 py-3">{m.spend !== null && m.spend !== undefined ? `$${m.spend}` : "—"}</td>
                        <td className="px-4 py-3">{m.derivedCpl !== null && m.derivedCpl !== undefined ? `$${Number(m.derivedCpl).toFixed(2)}` : "—"}</td>
                        {!isViewer && (
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => deleteMetric(m.id)}
                              disabled={isDeleting(m.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[11px] font-semibold text-rose-700 disabled:opacity-50 cursor-pointer"
                              title="Delete metric record"
                            >
                              <Trash2 className="h-3 w-3" /> Delete
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Simulator Form */}
          <form
            onSubmit={handleRunSimulation}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-900">Run Pre-Spend Ad Simulation</h2>
            <p className="text-xs text-slate-500">
              Models Meta Ads, Google Ads, and LinkedIn Ads scenarios transparently before spending.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Channel</label>
              <select
                value={simForm.channel}
                onChange={(e) => setSimForm({ ...simForm, channel: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              >
                <option value="MULTI_CHANNEL">Multi-Channel Comparison (Meta + Google + LinkedIn)</option>
                <option value="LINKEDIN_INSTAGRAM">LinkedIn + Instagram Ads (2-Channel)</option>
                <option value="INSTAGRAM_ADS">Instagram Ads</option>
                <option value="META_ADS">Meta Ads</option>
                <option value="GOOGLE_ADS">Google Ads</option>
                <option value="LINKEDIN_ADS">LinkedIn Ads</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Objective</label>
                <select
                  value={simForm.objective}
                  onChange={(e) => setSimForm({ ...simForm, objective: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                >
                  <option value="LEADS">Leads / Conversions</option>
                  <option value="TRAFFIC">Website Traffic</option>
                  <option value="AWARENESS">Brand Awareness</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Duration (Days)</label>
                <input
                  type="number"
                  min={1}
                  value={simForm.durationDays}
                  onChange={(e) => setSimForm({ ...simForm, durationDays: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Total Budget (USD)</label>
                <input
                  type="number"
                  min={50}
                  value={simForm.totalBudget}
                  onChange={(e) => setSimForm({ ...simForm, totalBudget: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Geography</label>
                <input
                  value={simForm.geography}
                  onChange={(e) => setSimForm({ ...simForm, geography: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Target Audience</label>
              <input
                value={simForm.audience}
                onChange={(e) => setSimForm({ ...simForm, audience: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={simForm.useCustom}
                onChange={(e) => setSimForm({ ...simForm, useCustom: e.target.checked })}
              />
              Override benchmarks with custom CPM / CTR / CVR
            </label>

            {simForm.useCustom && (
              <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div>
                  <label className="block font-semibold mb-1">CPM ($)</label>
                  <input
                    value={simForm.customCpm}
                    onChange={(e) => setSimForm({ ...simForm, customCpm: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">CTR (decimal)</label>
                  <input
                    value={simForm.customCtr}
                    onChange={(e) => setSimForm({ ...simForm, customCtr: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Conv. Rate</label>
                  <input
                    value={simForm.customCvr}
                    onChange={(e) => setSimForm({ ...simForm, customCvr: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Avg Frequency</label>
                  <input
                    value={simForm.customFreq}
                    onChange={(e) => setSimForm({ ...simForm, customFreq: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={simulating || isViewer}
              title={isViewer ? "Read-only access (VIEWER)" : undefined}
              className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isViewer ? "Read-Only (VIEWER)" : simulating ? "Simulating..." : "Run Ad Simulation"}
            </button>
          </form>

          {/* Simulation Results */}
          <div className="lg:col-span-8 space-y-4">
            {simulations.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
                Run a simulation on the left to inspect Low / Base / High scenarios, channel splits, and benchmark citations.
              </div>
            ) : (
              simulations.map((sim) => (
                <div key={sim.id} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                    <div>
                      <div className="text-base font-bold text-slate-900">
                        {String(sim.assumptions?.requestedChannel || sim.scenarios?.displayChannel || sim.channel).replace(/_/g, " ")} — {sim.currency} {sim.totalBudget.toLocaleString()} ({sim.durationDays}d)
                      </div>
                      <div className="text-xs text-slate-500">
                        Objective: {sim.objective} • {sim.geography} • Daily: {sim.currency} {sim.dailyBudget}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={sim.confidence} />
                      {!isViewer && (
                        <button
                          onClick={() => deleteSimulation(sim.id)}
                          disabled={isDeleting(sim.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[11px] font-semibold text-rose-700 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Low / Base / High Scenarios */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    {(["low", "base", "high"] as const).map((tier) => {
                      const sc = sim.scenarios[tier];
                      return (
                        <div
                          key={tier}
                          className={`p-3.5 rounded-xl border ${
                            tier === "base"
                              ? "bg-indigo-50/40 border-indigo-200"
                              : "bg-slate-50 border-slate-200"
                          }`}
                        >
                          <div className="font-bold uppercase text-slate-600 mb-2">
                            {tier === "low" ? "Conservative (Low)" : tier === "base" ? "Base Case" : "Optimistic (High)"}
                          </div>
                          <div className="space-y-1 text-slate-700">
                            <div>Impressions: <strong>{sc.impressions?.toLocaleString()}</strong></div>
                            {sc.estimatedReach !== null && (
                              <div>Est. Reach: <strong>{sc.estimatedReach?.toLocaleString()}</strong></div>
                            )}
                            <div>Clicks: <strong>{sc.clicks?.toLocaleString()}</strong> (CPC: ${sc.cpc ?? "—"})</div>
                            <div>Est. Leads: <strong>{sc.leads?.toLocaleString()}</strong> (CPL: ${sc.cpl ?? "—"})</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Channel Breakdown */}
                  {sim.scenarios.channelBreakdown?.length > 1 && (
                    <div>
                      <div className="text-xs font-bold uppercase text-slate-400 mb-2">
                        Recommended Channel Allocation (Base Case)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        {sim.scenarios.channelBreakdown.map((cb: any) => (
                          <div key={cb.channel} className="p-3 rounded-xl border border-slate-200">
                            <div className="font-bold text-slate-900">
                              {(cb.channelLabel || cb.channel.replace(/_/g, " ")).toUpperCase()} ({cb.recommendedAllocationPct}%)
                            </div>
                            <div className="text-slate-600 mt-1">
                              Budget: ${cb.allocatedBudget} • Est. Leads: {cb.base.leads} • CPL: ${cb.base.cpl ?? "—"}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Benchmark Sources & Uncertainty */}
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1.5">
                    <div className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                      Estimates Only — Assumptions & Benchmark Sources
                    </div>
                    <ul className="list-disc list-inside space-y-0.5 text-amber-800">
                      {sim.benchmarkSnapshot.map((b, i) => (
                        <li key={i}>
                          <strong>{b.channel}:</strong> {b.sourceName} ({b.sourceType}) — {b.applicabilityNotes}
                        </li>
                      ))}
                      {sim.uncertaintyFactors.map((u, i) => (
                        <li key={`u-${i}`}>{u}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Import Metrics Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 flex items-center justify-center p-4">
          <form
            noValidate
            onSubmit={handleImportMetrics}
            className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full max-h-[90dvh] flex flex-col shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0 bg-white">
              <h3 className="text-lg font-bold text-slate-900">Import Performance Metrics</h3>
              <button
                type="button"
                onClick={() => {
                  setImportError("");
                  setCsvMode(!csvMode);
                }}
                className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
              >
                Switch to {csvMode ? "Manual Row Entry" : "CSV Paste"}
              </button>
            </div>
            <div className="px-6 py-4 flex-1 min-h-0 overflow-y-auto space-y-4">
            {importError && (
              <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {importError}
              </div>
            )}

            {csvMode ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-700">
                    Upload `.csv` file or paste CSV rows
                  </label>
                  <label className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
                    Choose .CSV File
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setCsvFilename(f.name);
                        setCsvText(await f.text());
                      }}
                    />
                  </label>
                </div>
                <textarea
                  rows={6}
                  required
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder={"platform,label,impressions,reach,engagements,clicks,leads,spend\nLINKEDIN,Post title,0,0,0,0,0,0"}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs"
                />
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold mb-1 text-slate-600">Period Start (optional)</label>
                    <input
                      type="date"
                      value={importPeriodStart}
                      onChange={(e) => setImportPeriodStart(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-slate-600">Period End (optional)</label>
                    <input
                      type="date"
                      value={importPeriodEnd}
                      onChange={(e) => setImportPeriodEnd(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="col-span-2">
                  <label className="block font-semibold mb-1">Optional Linked Campaign</label>
                  <select
                    value={manualRow.campaignId}
                    onChange={(e) => setManualRow({ ...manualRow, campaignId: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  >
                    <option value="">None (Brand-wide metric)</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Platform</label>
                  <select
                    value={manualRow.platform}
                    onChange={(e) => setManualRow({ ...manualRow, platform: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  >
                    <option value="LINKEDIN">LinkedIn</option>
                    <option value="INSTAGRAM">Instagram</option>
                    <option value="FACEBOOK">Facebook</option>
                    <option value="X">X</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Campaign / Post Label</label>
                  <input
                    required
                    value={manualRow.label}
                    onChange={(e) => setManualRow({ ...manualRow, label: e.target.value })}
                    placeholder="Launch Week"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-600">Period Start (optional)</label>
                  <input
                    type="date"
                    value={manualRow.periodStart}
                    onChange={(e) => setManualRow({ ...manualRow, periodStart: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-600">Period End (optional)</label>
                  <input
                    type="date"
                    value={manualRow.periodEnd}
                    onChange={(e) => setManualRow({ ...manualRow, periodEnd: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                {[
                  ["impressions", "Impressions"],
                  ["reach", "Reach"],
                  ["engagements", "Engagements"],
                  ["clicks", "Clicks"],
                  ["leads", "Leads"],
                  ["spend", "Spend ($)"],
                ].map(([field, label]) => (
                  <div key={field}>
                    <label className="block font-semibold mb-1">{label}</label>
                    <input
                      type="number"
                      min="0"
                      step={field === "spend" ? "any" : "1"}
                      placeholder="0"
                      value={(manualRow as any)[field]}
                      onChange={(e) => setManualRow({ ...manualRow, [field]: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>
                ))}
              </div>
            )}

            </div>
            <div className="px-6 py-3.5 border-t border-slate-200 flex justify-end gap-2 shrink-0 bg-white">
              <button
                type="button"
                disabled={importingMetrics}
                onClick={() => {
                  resetImportForm();
                  setImportOpen(false);
                }}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={importingMetrics}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {importingMetrics && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {importingMetrics ? "Importing..." : "Import Metrics"}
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
