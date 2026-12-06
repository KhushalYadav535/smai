"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useWorkspace } from "@/lib/workspaceContext";

export default function HomePage() {
  const router = useRouter();
  const { loading, user } = useWorkspace();

  useEffect(() => {
    if (loading) return;
    router.replace(user ? "/conversation" : "/login");
  }, [loading, user, router]);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-slate-500">
        <div className="h-8 w-8 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
        <p className="text-sm font-medium">Opening SM Management...</p>
      </div>
    </div>
  );
}
