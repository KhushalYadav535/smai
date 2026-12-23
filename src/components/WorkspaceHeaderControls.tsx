"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, Building2, CheckCircle2, ChevronDown } from "lucide-react";
import { apiRequest, BACKEND_ORIGIN } from "@/lib/api";
import { BrandSummary, BusinessSummary, useWorkspace } from "@/lib/workspaceContext";

export const UI_COMMIT =
  (process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA || process.env.NEXT_PUBLIC_GIT_COMMIT || "local").slice(0, 7);

let cachedApiCommit: string | null = null;
let apiCommitPromise: Promise<string | null> | null = null;

export function loadApiCommit(): Promise<string | null> {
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

export function getUserInitials(name?: string | null): string {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "AM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  linkPath?: string;
  isRead: boolean;
  createdAt: string;
}

/**
 * Shared accessible Business & Brand selector (supports both standard sidebar header and executive first screen).
 */
export function BrandSwitcher({ variant = "default" }: { variant?: "default" | "executive" }) {
  const { businesses, activeBusiness, activeBrand, selectBrand } = useWorkspace();
  const [brandMenuOpen, setBrandMenuOpen] = useState(false);
  const [highlightedBrandIdx, setHighlightedBrandIdx] = useState(-1);
  const brandMenuRef = useRef<HTMLDivElement | null>(null);
  const brandTriggerRef = useRef<HTMLButtonElement | null>(null);
  const brandOptionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const brandMenuOpenRef = useRef(false);
  const highlightedBrandIdxRef = useRef(-1);
  const flatBrandOptionsRef = useRef<Array<{ biz: BusinessSummary; br: BrandSummary }>>([]);

  function setBrandMenuOpenSync(open: boolean) {
    brandMenuOpenRef.current = open;
    setBrandMenuOpen(open);
  }

  function setHighlightedBrandIdxSync(idx: number) {
    highlightedBrandIdxRef.current = idx;
    setHighlightedBrandIdx(idx);
  }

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

  const flatBrandOptions = businesses.flatMap((biz) =>
    biz.brands.map((br) => ({ biz, br }))
  );
  flatBrandOptionsRef.current = flatBrandOptions;
  brandOptionRefs.current.length = flatBrandOptions.length;
  const selectedBrandIdx = flatBrandOptions.findIndex((opt) => opt.br.id === activeBrand?.id);
  const activeOptionIdx =
    highlightedBrandIdx >= 0 && highlightedBrandIdx < flatBrandOptions.length
      ? highlightedBrandIdx
      : selectedBrandIdx >= 0
      ? selectedBrandIdx
      : 0;
  const activeHighlightedOption = flatBrandOptions[activeOptionIdx] || null;

  useEffect(() => {
    if (brandMenuOpen && highlightedBrandIdx >= 0) {
      brandOptionRefs.current[highlightedBrandIdx]?.scrollIntoView({ block: "nearest" });
    }
  }, [brandMenuOpen, highlightedBrandIdx]);

  function commitBrandOption(idx: number) {
    const opt = flatBrandOptionsRef.current[idx];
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
      setHighlightedBrandIdxSync((baseIdx + 1) % total);
      if (!isOpen) setBrandMenuOpenSync(true);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      const baseIdx = isOpen ? curActiveIdx : currentSelectedIdx >= 0 ? currentSelectedIdx : 0;
      setHighlightedBrandIdxSync((baseIdx - 1 + total) % total);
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
        className={
          variant === "executive"
            ? "flex items-center gap-3 text-left rounded-xl px-2 py-1 hover:bg-slate-100/80 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
            : "flex items-center justify-between gap-2 min-w-[220px] max-w-[340px] bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
        }
      >
        {variant === "executive" ? (
          <>
            <span className="h-9 w-9 rounded-xl bg-violet-50 border border-violet-100 text-violet-600 flex items-center justify-center shrink-0">
              <Building2 className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-sm font-bold text-slate-900 leading-tight">
                <span className="truncate max-w-[210px]">
                  {activeBusiness?.name || "Select Business"}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-500 shrink-0 transition-transform ${
                    brandMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </span>
              <span className="block text-xs text-slate-500 truncate max-w-[240px]">
                Brand: {activeBrand?.name || "None selected"}
              </span>
            </span>
          </>
        ) : (
          <>
            <span className="truncate">
              {activeBrand
                ? `${activeBusiness?.name || "Business"} — ${activeBrand.name}`
                : "Select brand"}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-slate-400 shrink-0 transition-transform ${
                brandMenuOpen ? "rotate-180" : ""
              }`}
            />
          </>
        )}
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
  );
}

/**
 * Shared notification bell popover with unread count and mark-read actions.
 */
export function NotificationsPopover() {
  const { user, activeBrand, counts, refreshWorkspace, setUnreadNotificationsCount } = useWorkspace();
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifScope, setNotifScope] = useState<"brand" | "all">("brand");
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifMeta, setNotifMeta] = useState<{ total: number; hasMore: boolean; offset: number }>({
    total: 0,
    hasMore: false,
    offset: 0,
  });
  const [notifLoadingMore, setNotifLoadingMore] = useState(false);
  const [markingRead, setMarkingRead] = useState(false);
  const [serverUnreadAll, setServerUnreadAll] = useState<number | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!notifOpen) return;
    function handleOutside(e: MouseEvent) {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setNotifOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [notifOpen]);

  useEffect(() => {
    if (!notifOpen || !user?.id) return;
    let active = true;
    setNotifLoading(true);
    const qs =
      notifScope === "all" || !activeBrand?.id
        ? "?scope=all"
        : `?brandId=${encodeURIComponent(activeBrand.id)}`;
    apiRequest<{
      notifications: NotificationItem[];
      unreadCount?: number;
      totalCount?: number;
      meta?: { total: number; hasMore: boolean; offset: number };
    }>(`/notifications${qs}${qs ? "&" : "?"}limit=25&offset=0`)
      .then((res) => {
        if (!active) return;
        const list = res.notifications || [];
        setNotifications(list);
        setNotifMeta({
          total: res.meta?.total ?? res.totalCount ?? list.length,
          hasMore: Boolean(res.meta?.hasMore),
          offset: list.length,
        });
        const serverUnread =
          typeof res.unreadCount === "number"
            ? res.unreadCount
            : list.filter((n) => !n.isRead).length;
        if (notifScope === "all") {
          setServerUnreadAll(serverUnread);
          setUnreadNotificationsCount(serverUnread, null);
        } else if (activeBrand?.id) {
          setUnreadNotificationsCount(serverUnread, activeBrand.id);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setNotifLoading(false);
      });
    return () => {
      active = false;
    };
  }, [notifOpen, user?.id, notifScope, activeBrand?.id, setUnreadNotificationsCount]);

  // Z80: If unread count changes while popover is open (e.g. autonomy promotion/demotion), re-fetch cleanly once
  const isViewer = user?.role === "VIEWER";
  const lastFetchedUnreadRef = useRef<number>(-1);
  useEffect(() => {
    if (!notifOpen || !user?.id) {
      lastFetchedUnreadRef.current = -1;
      return;
    }
    const currentCount = notifScope === "all" ? counts.unreadNotificationsAll : counts.unreadNotifications;
    if (lastFetchedUnreadRef.current === -1) {
      lastFetchedUnreadRef.current = currentCount;
      return;
    }
    if (currentCount === lastFetchedUnreadRef.current) return;
    lastFetchedUnreadRef.current = currentCount;
    const qs =
      notifScope === "all" || !activeBrand?.id
        ? "?scope=all"
        : `?brandId=${encodeURIComponent(activeBrand.id)}`;
    apiRequest<{
      notifications: NotificationItem[];
      unreadCount?: number;
      totalCount?: number;
      meta?: { total: number; hasMore: boolean; offset: number };
    }>(`/notifications${qs}&limit=25&offset=0`)
      .then((res) => {
        if (Array.isArray(res.notifications)) {
          setNotifications(res.notifications);
          setNotifMeta({
            total: res.meta?.total ?? res.totalCount ?? res.notifications.length,
            hasMore: Boolean(res.meta?.hasMore),
            offset: res.notifications.length,
          });
          const serverUnread =
            typeof res.unreadCount === "number"
              ? res.unreadCount
              : res.notifications.filter((n) => !n.isRead).length;
          if (notifScope === "all") {
            setServerUnreadAll(serverUnread);
            setUnreadNotificationsCount(serverUnread, null);
          } else if (activeBrand?.id) {
            setUnreadNotificationsCount(serverUnread, activeBrand.id);
          }
        }
      })
      .catch(() => {});
  }, [notifOpen, user?.id, notifScope, activeBrand?.id, counts.unreadNotifications, counts.unreadNotificationsAll, setUnreadNotificationsCount]);

  async function markNotificationRead(id: string) {
    if (isViewer) return;
    let unreadDelta = 0;
    setNotifications((prev) => {
      const target = prev.find((n) => n.id === id);
      if (target && !target.isRead) unreadDelta = -1;
      return prev.map((n) => (n.id === id ? { ...n, isRead: true } : n));
    });
    if (unreadDelta !== 0) {
      if (notifScope === "all") {
        setServerUnreadAll((prev) => Math.max(0, (prev ?? counts.unreadNotificationsAll) + unreadDelta));
      }
      setUnreadNotificationsCount(
        Math.max(0, (notifScope === "all" ? counts.unreadNotificationsAll : counts.unreadNotifications) + unreadDelta),
        notifScope === "all" ? null : activeBrand?.id
      );
    }
    try {
      await apiRequest(`/notifications/${id}/read`, { method: "POST" });
      refreshWorkspace().catch(() => {});
    } catch {
      // Ignore transient read sync errors
    }
  }

  async function markAllRead() {
    if (markingRead || isViewer) return;
    setMarkingRead(true);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    if (notifScope === "all") setServerUnreadAll(0);
    setUnreadNotificationsCount(0, notifScope === "all" ? null : activeBrand?.id);
    try {
      await apiRequest("/notifications/read-all", {
        method: "POST",
        body: notifScope === "all" || !activeBrand?.id ? {} : { brandId: activeBrand.id },
      });
      refreshWorkspace().catch(() => {});
    } catch {
      // Reload workspace state on error
    } finally {
      setMarkingRead(false);
    }
  }

  // Z177: Keep notification badge count synced whenever the browser tab regains focus.
  useEffect(() => {
    if (!user?.id) return;
    const onFocus = () => {
      refreshWorkspace().catch(() => {});
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [user?.id, refreshWorkspace]);

  const badgeCount = counts.unreadNotifications;

  return (
    <div className="relative" ref={popRef}>
      <button
        type="button"
        onClick={() => setNotifOpen((o) => !o)}
        className="relative p-2 rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {badgeCount > 0 && (
          <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
            {badgeCount}
          </span>
        )}
      </button>

      {notifOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg z-40 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                {notifScope === "all" ? "All Brands Notifications" : `${activeBrand?.name || "Brand"} Notifications`}
              </span>
              {!isViewer && (
                <button
                  type="button"
                  onClick={markAllRead}
                  disabled={markingRead}
                  className="text-[11px] font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  {markingRead ? "Marking..." : "Mark all read"}
                </button>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setNotifScope("brand")}
                  className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                    notifScope === "brand"
                      ? "bg-indigo-600 text-white"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  This brand
                </button>
                <button
                  type="button"
                  onClick={() => setNotifScope("all")}
                  className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                    notifScope === "all"
                      ? "bg-indigo-600 text-white"
                      : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  All brands ({notifScope === "all" && serverUnreadAll !== null ? serverUnreadAll : counts.unreadNotificationsAll} unread)
                </button>
              </div>
              {!notifLoading && (
                <span className="text-[10px] text-slate-500 font-medium">
                  {notifications.length} of {notifMeta.total || notifications.length} shown
                </span>
              )}
            </div>
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {notifLoading ? (
              <div className="p-4 text-xs text-slate-500 text-center">Loading notifications...</div>
            ) : notifications.length === 0 ? (
              <div className="p-4 text-xs text-slate-500 text-center">
                {notifScope === "all"
                  ? "No notifications yet."
                  : `No notifications for ${activeBrand?.name || "this brand"}.`}
              </div>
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
                  {(n as any).reasonWhySent && (
                    <div className="text-[10px] text-slate-400 mt-1">Why sent: {(n as any).reasonWhySent}</div>
                  )}
                </Link>
              ))
            )}
            {!notifLoading && notifications.length > 0 && (
              <div className="p-2 text-center bg-slate-50 border-t border-slate-100 space-y-1">
                <div className="text-[10px] text-slate-500">
                  Showing {notifications.length} of {Math.max(notifMeta.total, notifications.length)} notification(s)
                </div>
                {notifMeta.hasMore && (
                  <button
                    type="button"
                    disabled={notifLoadingMore}
                    onClick={async () => {
                      if (notifLoadingMore) return;
                      setNotifLoadingMore(true);
                      const qs =
                        notifScope === "all" || !activeBrand?.id
                          ? "?scope=all"
                          : `?brandId=${encodeURIComponent(activeBrand.id)}`;
                      try {
                        const res = await apiRequest<{
                          notifications: NotificationItem[];
                          meta?: { total: number; hasMore: boolean; offset: number };
                        }>(`/notifications${qs}&limit=25&offset=${notifMeta.offset}`);
                        const nextRows = res.notifications || [];
                        setNotifications((prev) => {
                          const existing = new Set(prev.map((p) => p.id));
                          return [...prev, ...nextRows.filter((r) => !existing.has(r.id))];
                        });
                        setNotifMeta({
                          total: res.meta?.total ?? notifMeta.total,
                          hasMore: Boolean(res.meta?.hasMore),
                          offset: notifMeta.offset + nextRows.length,
                        });
                      } finally {
                        setNotifLoadingMore(false);
                      }
                    }}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 disabled:opacity-50 cursor-pointer"
                  >
                    {notifLoadingMore ? "Loading" : `Load more (${notifMeta.total - notifications.length} left)`}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
