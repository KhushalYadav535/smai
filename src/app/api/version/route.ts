import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const uiCommit = (
    process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA ||
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.NEXT_PUBLIC_GIT_COMMIT ||
    "local"
  ).slice(0, 7);
  const apiBase = (
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1"
  )
    .replace(/\/api\/v1\/?$/, "")
    .replace(/\/+$/, "");

  let apiCommit: string | null = null;
  try {
    const res = await fetch(`${apiBase}/health`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (data?.commit) apiCommit = String(data.commit).slice(0, 7);
    }
  } catch {
    apiCommit = null;
  }

  return NextResponse.json({
    service: "sm-management-ui",
    uiCommit,
    apiCommit,
    timestamp: new Date().toISOString(),
  });
}
