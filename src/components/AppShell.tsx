"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  ChevronDown,
  Compass,
  LogOut,
  Menu,
  MessageSquareText,
  MessagesSquare,
  Megaphone,
  PenTool,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { apiRequest, BACKEND_ORIGIN } from "@/lib/api";

const UI_COMMIT =
  (process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA || process.env.NEXT_PUBLIC_GIT_COMMIT || "local").slice(0, 7);

let cachedApiCommit: string | null = null;
let apiCommitPromise: Promise<string | null> | null = null;

function loadApiCommit(): Promise<string | null> {
  if (cachedApiCommit) return Promise.resolve(cachedApiCommit);
  if (!apiCommitPromise) {
    apiCommitPromise = fetch(`${BACKEND_ORIGIN}/health`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.commit) cachedApiCommit = String(d.commit).slice(0, 7);
        return cachedApiCommit;
      })
      .catch(() => null);
  }
  return apiCommitPromise;
}
import { useWorkspace } from "@/lib/workspaceContext";

const NAV_ITEMS = [
  { href: "/conversation", label: "Agency Conversation", icon: MessageSquareText },
  { href: "/strategy", label: "Marketing Strategy", icon: Compass },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/content", label: "Content Studio", icon: PenTool },
  { href: "/responses", label: "Response Management", icon: MessagesSquare },
  { href: "/performance", label: "Performance", icon: BarChart3 },
  { href: "/activities", label: "Agency Activities", icon: Activity },
  { href: "/brands", label: "Business & Brands", icon: Building2 },
];

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  linkPath?: string;
  isRead: boolean;
  createdAt: string;
}

export function AppShell({
  children,
  title,
  subtitle,
  actions,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  const pathname = usePathname();
  const {
    loading,
    user,
    tenant,
    businesses,
    activeBusiness,
    activeBrand,
    counts,
    selectBrand,
    refreshWorkspace,
    setUnreadNotificationsCount,
    logout,
  } = useWorkspace();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [brandMenuOpen, setBrandMenuOpen] = useState(false);
  const [highlightedBrandIdx, setHighlightedBrandIdx] = useState(-1);
  const brandMenuRef = useRef<HTMLDivElement | null>(null);
  const brandTriggerRef = useRef<HTMLButtonElement | null>(null);
  const brandOptionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const brandMenuOpenRef = useRef(false);
  const highlightedBrandIdxRef = useRef(-1);
  const flatBrandOptionsRef = useRef<Array<{ biz: (typeof businesses)[number]; br: (typeof businesses)[number]["brands"][number] }>>([]);

  function setBrandMenuOpenSync(open: boolean) {
    brandMenuOpenRef.current = open;
    setBrandMenuOpen(open);
  }

  function setHighlightedBrandIdxSync(idx: number) {
    highlightedBrandIdxRef.current = idx;
    setHighlightedBrandIdx(idx);
  }

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [markingRead, setMarkingRead] = useState(false);
  const [apiCommit, setApiCommit] = useState<string | null>(cachedApiCommit);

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
    if (!brandMenuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (brandMenuRef.current && !brandMenuRef.current.contains(e.target as Node)) {
        setBrandMenuOpenSync(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setBrandMenuOpenSync(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [brandMenuOpen]);

  useEffect(() => {
    if (!notifOpen || !user?.id) return;
    let active = true;
    setNotifLoading(true);
    apiRequest<{ notifications: NotificationItem[] }>("/notifications")
      .then((res) => {
        if (!active) return;
        setNotifications(res.notifications || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setNotifLoading(false);
      });
    return () => {
      active = false;
    };
  }, [notifOpen, user?.id]);

  async function markNotificationRead(id: string) {
    let unreadDelta = 0;
    setNotifications((prev) => {
      const target = prev.find((n) => n.id === id);
      if (target && !target.isRead) unreadDelta = -1;
      return prev.map((n) => (n.id === id ? { ...n, isRead: true } : n));
    });
    if (unreadDelta !== 0) {
      setUnreadNotificationsCount(Math.max(0, (counts.unreadNotifications || 0) + unreadDelta));
    }
    try {
      await apiRequest(`/notifications/${id}/read`, { method: "POST" });
      refreshWorkspace().catch(() => {});
    } catch {
      // Ignore read sync failure on navigation
    }
  }

  async function markAllRead() {
    if (markingRead) return;
    setMarkingRead(true);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadNotificationsCount(0);
    try {
      await apiRequest("/notifications/read-all", { method: "POST" });
      refreshWorkspace().catch(() => {});
    } catch {
      // Reload workspace state on error
    } finally {
      setMarkingRead(false);
    }
  }

  const flatBrandOptions = businesses.flatMap((biz) =>
    biz.brands.map((br) => ({ biz, br }))
  );
  flatBrandOptionsRef.current = flatBrandOptions;
  brandOptionRefs.current.length = flatBrandOptions.length;
  const selectedBrandIdx = flatBrandOptions.findIndex(
    (opt) => opt.br.id === activeBrand?.id
  );
  const activeOptionIdx =
    highlightedBrandIdx >= 0 && highlightedBrandIdx < flatBrandOptions.length
      ? highlightedBrandIdx
      : selectedBrandIdx >= 0
      ? selectedBrandIdx
      : 0;
  const activeHighlightedOption = flatBrandOptions[activeOptionIdx] || null;

  useEffect(() => {
    if (brandMenuOpen && highlightedBrandIdx >= 0) {
      const optEl = brandOptionRefs.current[highlightedBrandIdx];
      optEl?.scrollIntoView({ block: "nearest" });
    }
  }, [brandMenuOpen, highlightedBrandIdx]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <div className="h-8 w-8 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
          <p className="text-sm font-medium">Loading your AI agency workspace...</p>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <Link href="/conversation" className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 leading-tight">SM Management</div>
            <div className="text-[11px] font-medium text-slate-500 truncate max-w-[145px]">
              {tenant?.name || "AI Marketing Agency"}
            </div>
          </div>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Active brand highlight pill */}
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
          Active Brand Context
        </div>
        <div className="text-xs font-semibold text-slate-800 truncate">
          {activeBrand?.name || "No brand selected"}
        </div>
        <div className="text-[11px] text-slate-500 truncate">
          {activeBusiness?.name || "Create a business first"}
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const isActivities = item.href === "/activities";
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-colors ${
                active
                  ? "bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className={`h-4 w-4 ${active ? "text-indigo-600" : "text-slate-400"}`} />
                {item.label}
              </span>
              {isActivities && counts.pendingApprovals > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-amber-100 text-amber-800">
                  {counts.pendingApprovals}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 bg-slate-50/60 space-y-2.5">
        <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          <div className="text-[11px] leading-tight">
            <span className="font-semibold block">Assist Mode Active</span>
            <span className="text-emerald-700">Human approval gates enforced</span>
          </div>
        </div>
        <div className="flex items-center justify-between px-1">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-800 truncate">{user.name}</div>
            <div className="text-[11px] text-slate-500 truncate">{user.role}</div>
          </div>
          <button
            onClick={logout}
            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        <div
          className="px-1 text-[10px] text-slate-400 flex items-center justify-between"
          title="Deployed UI and Backend API build commits"
        >
          <span>UI {UI_COMMIT}</span>
          <span>API {apiCommit || "..."}</span>
        </div>
      </div>
    </div>
  );

  function commitBrandOption(idx: number) {
    const opts = flatBrandOptionsRef.current;
    const opt = opts[idx];
    if (!opt) return;
    selectBrand(opt.biz.id, opt.br.id);
    setBrandMenuOpenSync(false);
    setHighlightedBrandIdxSync(idx);
    requestAnimationFrame(() => brandTriggerRef.current?.focus({ preventScroll: true }));
  }

  function handleBrandSwitcherKeyDown(e: React.KeyboardEvent) {
    const opts = flatBrandOptionsRef.current;
    const total = opts.length;
    if (total === 0) return;

    const isOpen = brandMenuOpenRef.current;
    const curHighlight = highlightedBrandIdxRef.current;
    const currentSelectedIdx = opts.findIndex((o) => o.br.id === activeBrand?.id);
    const curActiveIdx =
      curHighlight >= 0 && curHighlight < total
        ? curHighlight
        : currentSelectedIdx >= 0
        ? currentSelectedIdx
        : 0;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      e.stopPropagation();
      const baseIdx = isOpen ? curActiveIdx : currentSelectedIdx >= 0 ? currentSelectedIdx : -1;
      const nextIdx = (baseIdx + 1) % total;
      setHighlightedBrandIdxSync(nextIdx);
      if (!isOpen) setBrandMenuOpenSync(true);
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      const baseIdx = isOpen ? curActiveIdx : currentSelectedIdx >= 0 ? currentSelectedIdx : 0;
      const nextIdx = (baseIdx - 1 + total) % total;
      setHighlightedBrandIdxSync(nextIdx);
      if (!isOpen) setBrandMenuOpenSync(true);
      return;
    }

    if (e.key === "Home") {
      e.preventDefault();
      e.stopPropagation();
      setHighlightedBrandIdxSync(0);
      if (!isOpen) setBrandMenuOpenSync(true);
      return;
    }

    if (e.key === "End") {
      e.preventDefault();
      e.stopPropagation();
      setHighlightedBrandIdxSync(total - 1);
      if (!isOpen) setBrandMenuOpenSync(true);
      return;
    }

    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      e.stopPropagation();
      if (!isOpen) {
        setHighlightedBrandIdxSync(currentSelectedIdx >= 0 ? currentSelectedIdx : 0);
        setBrandMenuOpenSync(true);
      } else {
        commitBrandOption(curActiveIdx);
      }
      return;
    }

    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setBrandMenuOpenSync(false);
    } else if (e.key === "Tab") {
      setBrandMenuOpenSync(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/30" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Business & Brand Switcher (DOM listbox so mouse clicks & keyboard navigation both work reliably) */}
            <div className="relative" ref={brandMenuRef}>
              <button
                ref={brandTriggerRef}
                id="brand-switcher"
                type="button"
                role="combobox"
                aria-label="Switch active brand"
                aria-expanded={brandMenuOpen}
                aria-haspopup="listbox"
                aria-controls="brand-switcher-listbox"
                aria-activedescendant={
                  brandMenuOpen && activeHighlightedOption
                    ? `brand-option-${activeHighlightedOption.br.id}`
                    : undefined
                }
                onClick={() => {
                  const next = !brandMenuOpenRef.current;
                  if (next) {
                    setHighlightedBrandIdxSync(selectedBrandIdx >= 0 ? selectedBrandIdx : 0);
                  }
                  setBrandMenuOpenSync(next);
                }}
                onKeyDown={handleBrandSwitcherKeyDown}
                onKeyUp={(e) => {
                  if (e.key === " ") e.preventDefault();
                }}
                className="flex items-center justify-between gap-2 min-w-[220px] max-w-[340px] bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
              >
                <span className="truncate">
                  {activeBrand
                    ? `${activeBusiness?.name || "Business"} — ${activeBrand.name}`
                    : "Select brand"}
                </span>
                <ChevronDown className={`h-4 w-4 text-slate-400 shrink-0 transition-transform ${brandMenuOpen ? "rotate-180" : ""}`} />
              </button>

              {brandMenuOpen && (
                <div
                  id="brand-switcher-listbox"
                  role="listbox"
                  aria-label="Workspace brands"
                  onKeyDown={handleBrandSwitcherKeyDown}
                  className="absolute left-0 mt-1.5 w-72 max-h-80 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg z-50 py-1.5"
                >
                  {businesses.map((biz) => (
                    <div key={biz.id} className="py-1">
                      <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {biz.name}
                      </div>
                      {biz.brands.map((br) => {
                        const flatIdx = flatBrandOptions.findIndex((o) => o.br.id === br.id);
                        const isSelected = activeBrand?.id === br.id;
                        const isHighlighted = flatIdx === activeOptionIdx;
                        return (
                          <button
                            key={br.id}
                            id={`brand-option-${br.id}`}
                            ref={(el) => {
                              if (flatIdx >= 0) brandOptionRefs.current[flatIdx] = el;
                            }}
                            type="button"
                            role="option"
                            tabIndex={-1}
                            aria-selected={isSelected}
                            onMouseEnter={() => {
                              if (flatIdx >= 0) setHighlightedBrandIdxSync(flatIdx);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                e.stopPropagation();
                                commitBrandOption(flatIdx);
                                return;
                              }
                              handleBrandSwitcherKeyDown(e);
                            }}
                            onKeyUp={(e) => {
                              if (e.key === " ") e.preventDefault();
                            }}
                            onClick={() => {
                              selectBrand(biz.id, br.id);
                              setHighlightedBrandIdxSync(flatIdx);
                              setBrandMenuOpenSync(false);
                            }}
                            className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isHighlighted
                                ? "bg-indigo-100 text-indigo-900 font-semibold"
                                : isSelected
                                ? "bg-indigo-50 text-indigo-700 font-semibold"
                                : "text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <span className="truncate">{biz.name} — {br.name}</span>
                            {isSelected && <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {counts.pendingApprovals > 0 && (
              <Link
                href="/activities?tab=approvals"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold hover:bg-amber-100 transition-colors"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-amber-600" />
                {counts.pendingApprovals} Pending Approval{counts.pendingApprovals > 1 ? "s" : ""}
              </Link>
            )}

            {/* Notifications popover */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {counts.unreadNotifications > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {counts.unreadNotifications}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                    <span className="text-xs font-semibold text-slate-700">Agency Notifications</span>
                    <button
                      onClick={markAllRead}
                      disabled={markingRead}
                      className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50 cursor-pointer"
                    >
                      {markingRead ? "Marking..." : "Mark all read"}
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifLoading ? (
                      <div className="p-4 text-xs text-slate-500 text-center">Loading notifications...</div>
                    ) : notifications.length === 0 ? (
                      <div className="p-4 text-xs text-slate-500 text-center">No notifications yet.</div>
                    ) : (
                      notifications.map((n) => (
                        <Link
                          key={n.id}
                          href={n.linkPath || "/activities"}
                          onClick={() => {
                            setNotifOpen(false);
                            if (!n.isRead) markNotificationRead(n.id);
                          }}
                          className={`block px-4 py-3 hover:bg-slate-50 transition-colors ${
                            !n.isRead ? "bg-indigo-50/40" : ""
                          }`}
                        >
                          <div className="text-xs font-semibold text-slate-900">{n.title}</div>
                          <div className="text-xs text-slate-600 mt-0.5 line-clamp-2">{n.message}</div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {(title || actions) && (
          <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              {title && <h1 className="text-xl font-bold text-slate-900 tracking-tight">{title}</h1>}
              {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
            </div>
            {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
