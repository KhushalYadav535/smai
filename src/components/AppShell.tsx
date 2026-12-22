"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Building2,
  CheckCircle2,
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

class PageErrorBoundary extends React.Component<
  { children: React.ReactNode; resetKey?: string },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode; resetKey?: string }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || "A client-side error occurred while rendering this view." };
  }
  componentDidUpdate(prevProps: { resetKey?: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: "" });
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-white border border-rose-200 rounded-2xl p-8 max-w-xl mx-auto mt-10 text-center space-y-3 shadow-sm">
          <div className="text-base font-bold text-slate-900">This view encountered an error</div>
          <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 break-words">
            {this.state.message}
          </p>
          <p className="text-xs text-slate-500">
            The workspace shell and navigation remain available — switch pages or retry below.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: "" })}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
          >
            Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
import { useWorkspace } from "@/lib/workspaceContext";
import {
  BrandSwitcher,
  NotificationsPopover,
  UI_COMMIT,
  loadApiCommit,
} from "@/components/WorkspaceHeaderControls";

const NAV_ITEMS = [
  { href: "/conversation", label: "Agency Conversation", icon: MessageSquareText },
  { href: "/strategy", label: "Marketing Strategy", icon: Compass },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/content", label: "Content Studio", icon: PenTool },
  { href: "/responses", label: "Response Management", icon: MessagesSquare },
  { href: "/performance", label: "Performance", icon: BarChart3 },
  { href: "/automation", label: "Automation & Queue", icon: Sparkles },
  { href: "/activities", label: "Agency Activities", icon: Activity },
  { href: "/brands", label: "Business & Brands", icon: Building2 },
];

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
    activeBusiness,
    activeBrand,
    counts,
    logout,
  } = useWorkspace();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiCommit, setApiCommit] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadApiCommit().then((c) => {
      if (active && c) setApiCommit(c);
    });
    return () => {
      active = false;
    };
  }, []);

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
        <Link
          href="/automation"
          className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100/70 transition-colors cursor-pointer"
          title="Every deliverable waits for your review before export or launch — click to manage autonomy & review settings"
        >
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          <div className="text-[11px] leading-tight">
            <span className="font-semibold block">Human Review On</span>
            <span className="text-emerald-700">Manage autonomy &amp; approvals</span>
          </div>
        </Link>
        <div className="flex items-center justify-between px-1">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-800 truncate">{user.name}</div>
            <div className="text-[11px] text-slate-500 truncate">{user.role}</div>
          </div>
          <button
            onClick={logout}
            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        <div
          className="px-1 text-[10px] text-slate-400 flex items-center justify-between font-mono"
          title="Deployed UI and Backend API build commits"
        >
          <span>UI {UI_COMMIT}</span>
          <span>API {apiCommit || "..."}</span>
        </div>
      </div>
    </div>
  );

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

            <BrandSwitcher variant="default" />
          </div>

          <div className="flex items-center gap-2.5">
            {user.role === "VIEWER" && (
              <span
                className="inline-flex items-center px-2.5 py-1 rounded-full bg-slate-100 border border-slate-300 text-slate-700 text-[11px] font-semibold"
                title="Read-only role: you can inspect workspace records but cannot make changes."
              >
                Read-only (Viewer)
              </span>
            )}
            <NotificationsPopover />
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

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <PageErrorBoundary resetKey={pathname}>{children}</PageErrorBoundary>
        </main>
      </div>
    </div>
  );
}
