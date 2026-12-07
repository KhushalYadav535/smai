"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { apiRequest, getStoredToken, setStoredToken } from "./api";

export interface BrandSummary {
  id: string;
  businessId: string;
  name: string;
  description?: string;
  toneOfVoice?: string;
  positioning?: string;
  preferredChannels?: string[];
  targetAudience?: string[];
  approvedClaims?: string[];
  offersPricing?: string[];
  visualGuidelines?: Record<string, any>;
  shareBusinessFacts?: boolean;
}

export interface BusinessSummary {
  id: string;
  name: string;
  description?: string;
  industry?: string;
  geography?: string;
  websiteUrl?: string;
  objectives?: string[];
  brands: BrandSummary[];
}

export interface WorkspaceUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface TenantInfo {
  id: string;
  name: string;
  slug: string;
  communicationCadence: "CONSERVATIVE" | "BALANCED" | "PROACTIVE";
  retentionDays?: number;
}

interface WorkspaceContextValue {
  loading: boolean;
  user: WorkspaceUser | null;
  tenant: TenantInfo | null;
  businesses: BusinessSummary[];
  activeBusiness: BusinessSummary | null;
  activeBrand: BrandSummary | null;
  counts: { unreadNotifications: number; pendingApprovals: number };
  selectBrand: (businessId: string, brandId: string) => void;
  refreshWorkspace: () => Promise<void>;
  logout: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const PUBLIC_PATHS = ["/login", "/register"];

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<WorkspaceUser | null>(null);
  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [businesses, setBusinesses] = useState<BusinessSummary[]>([]);
  const [activeBusinessId, setActiveBusinessId] = useState<string | null>(null);
  const [activeBrandId, setActiveBrandId] = useState<string | null>(null);
  const [rawCounts, setRawCounts] = useState<{
    unreadNotifications: number;
    pendingApprovals: number;
    pendingApprovalsByBrand?: Record<string, number>;
  }>({ unreadNotifications: 0, pendingApprovals: 0, pendingApprovalsByBrand: {} });

  const refreshWorkspace = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setTenant(null);
      setBusinesses([]);
      setLoading(false);
      return;
    }

    try {
      const data = await apiRequest<{
        user: WorkspaceUser;
        tenant: TenantInfo;
        businesses: BusinessSummary[];
        counts: {
          unreadNotifications: number;
          pendingApprovals: number;
          pendingApprovalsByBrand?: Record<string, number>;
        };
      }>("/me");

      setUser(data.user);
      setTenant(data.tenant);
      setBusinesses(data.businesses);
      setRawCounts(data.counts || { unreadNotifications: 0, pendingApprovals: 0, pendingApprovalsByBrand: {} });

      const storedBiz = localStorage.getItem("smm_active_business_id");
      const storedBrand = localStorage.getItem("smm_active_brand_id");

      let resolvedBiz = data.businesses.find((b) => b.id === storedBiz) || data.businesses[0] || null;
      let resolvedBrand =
        resolvedBiz?.brands.find((br) => br.id === storedBrand) || resolvedBiz?.brands[0] || null;

      if (!resolvedBrand) {
        const withBrand = data.businesses.find((b) => b.brands.length > 0);
        if (withBrand) {
          resolvedBiz = withBrand;
          resolvedBrand = withBrand.brands[0];
        }
      }

      if (resolvedBiz) {
        setActiveBusinessId(resolvedBiz.id);
        localStorage.setItem("smm_active_business_id", resolvedBiz.id);
      }
      if (resolvedBrand) {
        setActiveBrandId(resolvedBrand.id);
        localStorage.setItem("smm_active_brand_id", resolvedBrand.id);
      }
    } catch {
      setStoredToken(null);
      setUser(null);
      setTenant(null);
      setBusinesses([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshWorkspace();
  }, [refreshWorkspace]);

  useEffect(() => {
    if (loading) return;
    const isPublic = PUBLIC_PATHS.includes(pathname);
    if (!user && !isPublic) {
      router.replace("/login");
    } else if (user && isPublic) {
      router.replace("/conversation");
    }
  }, [loading, user, pathname, router]);

  const selectBrand = useCallback((businessId: string, brandId: string) => {
    setActiveBusinessId(businessId);
    setActiveBrandId(brandId);
    localStorage.setItem("smm_active_business_id", businessId);
    localStorage.setItem("smm_active_brand_id", brandId);
  }, []);

  const logout = useCallback(() => {
    setStoredToken(null);
    localStorage.removeItem("smm_active_business_id");
    localStorage.removeItem("smm_active_brand_id");
    setUser(null);
    setTenant(null);
    setBusinesses([]);
    router.replace("/login");
  }, [router]);

  const activeBusiness =
    businesses.find((b) => b.id === activeBusinessId) || businesses[0] || null;
  const activeBrand =
    activeBusiness?.brands.find((br) => br.id === activeBrandId) ||
    activeBusiness?.brands[0] ||
    null;

  const counts = {
    unreadNotifications: rawCounts.unreadNotifications || 0,
    pendingApprovals:
      activeBrand && rawCounts.pendingApprovalsByBrand
        ? rawCounts.pendingApprovalsByBrand[activeBrand.id] ?? 0
        : rawCounts.pendingApprovals || 0,
  };

  return (
    <WorkspaceContext.Provider
      value={{
        loading,
        user,
        tenant,
        businesses,
        activeBusiness,
        activeBrand,
        counts,
        selectBrand,
        refreshWorkspace,
        logout,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  }
  return ctx;
}
