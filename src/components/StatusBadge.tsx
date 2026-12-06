"use client";

import React from "react";

const STYLE_MAP: Record<string, string> = {
  // Provenance
  USER_CONFIRMED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  SOURCE_VERIFIED: "bg-sky-50 text-sky-700 border-sky-200",
  AI_INFERRED: "bg-amber-50 text-amber-700 border-amber-200",
  AI_GENERATED: "bg-indigo-50 text-indigo-700 border-indigo-200",
  PENDING_CONFIRMATION: "bg-orange-50 text-orange-700 border-orange-200",
  SUPERSEDED: "bg-slate-100 text-slate-500 border-slate-200",

  // Lifecycle & Approvals
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  READY: "bg-teal-50 text-teal-700 border-teal-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  SUCCEEDED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  ACTIVATED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  PASS: "bg-emerald-50 text-emerald-700 border-emerald-200",

  IN_REVIEW: "bg-indigo-50 text-indigo-700 border-indigo-200",
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  WAITING_FOR_USER: "bg-amber-50 text-amber-700 border-amber-200",
  READY_FOR_APPROVAL: "bg-indigo-50 text-indigo-700 border-indigo-200",
  RUNNING: "bg-sky-50 text-sky-700 border-sky-200",
  RETRYING: "bg-amber-50 text-amber-700 border-amber-200",

  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  BRIEF_DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  IDEA: "bg-slate-100 text-slate-600 border-slate-200",
  NEW: "bg-sky-50 text-sky-700 border-sky-200",
  DRAFTED: "bg-indigo-50 text-indigo-700 border-indigo-200",
  REVIEWED: "bg-emerald-50 text-emerald-700 border-emerald-200",

  CHANGES_REQUESTED: "bg-orange-50 text-orange-700 border-orange-200",
  WARN: "bg-amber-50 text-amber-700 border-amber-200",
  MEDIUM: "bg-amber-50 text-amber-700 border-amber-200",
  HIGH: "bg-emerald-50 text-emerald-700 border-emerald-200",
  LOW: "bg-slate-100 text-slate-600 border-slate-200",

  REJECTED: "bg-rose-50 text-rose-700 border-rose-200",
  FAILED: "bg-rose-50 text-rose-700 border-rose-200",
  FAIL: "bg-rose-50 text-rose-700 border-rose-200",
  BLOCKED: "bg-rose-50 text-rose-700 border-rose-200",
  BLOCKED_PERMISSION: "bg-rose-50 text-rose-700 border-rose-200",
  URGENT: "bg-rose-50 text-rose-700 border-rose-200",
  NEGATIVE: "bg-rose-50 text-rose-700 border-rose-200",
  POSITIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  NEUTRAL: "bg-slate-100 text-slate-700 border-slate-200",
  CANCELLED: "bg-slate-100 text-slate-500 border-slate-200",
  ROLLED_BACK: "bg-slate-100 text-slate-600 border-slate-200",
};

export function StatusBadge({ status, className = "" }: { status: string; className?: string }) {
  const key = String(status || "").toUpperCase();
  const colors = STYLE_MAP[key] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${colors} ${className}`}
    >
      {key.replace(/_/g, " ")}
    </span>
  );
}
