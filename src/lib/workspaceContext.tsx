"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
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
  counts: {
    unreadNotifications: number;
    unreadNotificationsAll: number;
    pendingApprovals: number;
  };
  selectBrand: (businessId: string, brandId: string) => void;
  refreshWorkspace: () => Promise<void>;
  applyWorkspacePayload: (data: {
    user: WorkspaceUser;
    tenant: TenantInfo;
    businesses: BusinessSummary[];
    counts?: {
      unreadNotifications: number;
      unreadNotificationsByBrand?: Record<string, number>;
      pendingApprovals: number;
      pendingApprovalsByBrand?: Record<string, number>;
    };
  }) => void;
  adjustPendingApprovals: (brandId: string, delta: number) => void;
  setBrandPendingApprovals: (brandId: string, count: number) => void;
  setUnreadNotificationsCount: (count: number, brandId?: string | null) => void;
  updateTenantInfo: (nextTenant: Partial<TenantInfo>) => void;
  patchBusinessLocal: (businessId: string, patch: Partial<BusinessSummary>) => void;
  patchBrandLocal: (brandId: string, patch: Partial<BrandSummary>) => void;
  addBusinessLocal: (biz: BusinessSummary) => void;
  addBrandLocal: (brand: BrandSummary) => void;
  removeBusinessLocal: (businessId: string) => void;
  removeBrandLocal: (brandId: string) => void;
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
    unreadNotificationsByBrand?: Record<string, number>;
    pendingApprovals: number;
    pendingApprovalsByBrand?: Record<string, number>;
  }>({ unreadNotifications: 0, unreadNotificationsByBrand: {}, pendingApprovals: 0, pendingApprovalsByBrand: {} });
  const inFlightRefreshRef = useRef<Promise<void> | null>(null);
  const mutationSeqRef = useRef(0);

  const applyWorkspacePayload = useCallback(
    (data: {
      user: WorkspaceUser;
      tenant: TenantInfo;
      businesses: BusinessSummary[];
      counts?: {
        unreadNotifications: number;
        unreadNotificationsByBrand?: Record<string, number>;
        pendingApprovals: number;
        pendingApprovalsByBrand?: Record<string, number>;
      };
    }) => {
      setUser(data.user);
      setTenant(data.tenant);
      setBusinesses(data.businesses);
      setRawCounts(
        data.counts || {
          unreadNotifications: 0,
          unreadNotificationsByBrand: {},
          pendingApprovals: 0,
          pendingApprovalsByBrand: {},
        }
      );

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
      setLoading(false);
    },
    []
  );

  const adjustPendingApprovals = useCallback((brandId: string, delta: number) => {
    if (!brandId || delta === 0) return;
    setRawCounts((prev) => {
      const byBrand = { ...(prev.pendingApprovalsByBrand || {}) };
      const currentBrandCount = byBrand[brandId] ?? 0;
      const nextBrandCount = Math.max(0, currentBrandCount + delta);
      byBrand[brandId] = nextBrandCount;
      const diff = nextBrandCount - currentBrandCount;
      return {
        ...prev,
        pendingApprovals: Math.max(0, (prev.pendingApprovals || 0) + diff),
        pendingApprovalsByBrand: byBrand,
      };
    });
  }, []);

  const setBrandPendingApprovals = useCallback((brandId: string, count: number) => {
    if (!brandId) return;
    setRawCounts((prev) => {
      const byBrand = { ...(prev.pendingApprovalsByBrand || {}) };
      const currentBrandCount = byBrand[brandId] ?? 0;
      const nextBrandCount = Math.max(0, count);
      if (currentBrandCount === nextBrandCount && byBrand[brandId] !== undefined) return prev;
      byBrand[brandId] = nextBrandCount;
      const diff = nextBrandCount - currentBrandCount;
      return {
        ...prev,
        pendingApprovals: Math.max(0, (prev.pendingApprovals || 0) + diff),
        pendingApprovalsByBrand: byBrand,
      };
    });
  }, []);

  const setUnreadNotificationsCount = useCallback((count: number, brandId?: string | null) => {
    const safeCount = Math.max(0, count);
    setRawCounts((prev) => {
      if (brandId) {
        const byBrand = { ...(prev.unreadNotificationsByBrand || {}) };
        const oldVal = byBrand[brandId] ?? 0;
        byBrand[brandId] = safeCount;
        const diff = safeCount - oldVal;
        return {
          ...prev,
          unreadNotifications: Math.max(0, (prev.unreadNotifications || 0) + diff),
          unreadNotificationsByBrand: byBrand,
        };
      }
      return {
        ...prev,
        unreadNotifications: safeCount,
        ...(safeCount === 0 ? { unreadNotificationsByBrand: {} } : {}),
      };
    });
  }, []);

  const updateTenantInfo = useCallback((nextTenant: Partial<TenantInfo>) => {
    if (!nextTenant) return;
    mutationSeqRef.current += 1;
    setTenant((prev) => (prev ? { ...prev, ...nextTenant } : (nextTenant as TenantInfo)));
  }, []);

  const patchBusinessLocal = useCallback((businessId: string, patch: Partial<BusinessSummary>) => {
    mutationSeqRef.current += 1;
    setBusinesses((prev) => prev.map((b) => (b.id === businessId ? { ...b, ...patch } : b)));
  }, []);

  const patchBrandLocal = useCallback((brandId: string, patch: Partial<BrandSummary>) => {
    mutationSeqRef.current += 1;
    setBusinesses((prev) =>
      prev.map((b) => ({
        ...b,
        brands: (b.brands || []).map((br) => (br.id === brandId ? { ...br, ...patch } : br)),
      }))
    );
  }, []);

  const addBusinessLocal = useCallback((biz: BusinessSummary) => {
    if (!biz?.id) return;
    mutationSeqRef.current += 1;
    setBusinesses((prev) => {
      if (prev.some((b) => b.id === biz.id)) return prev;
      return [...prev, { ...biz, brands: biz.brands || [] }];
    });
  }, []);

  const addBrandLocal = useCallback((brand: BrandSummary) => {
    if (!brand?.id || !brand?.businessId) return;
    mutationSeqRef.current += 1;
    setBusinesses((prev) =>
      prev.map((b) => {
        if (b.id !== brand.businessId) return b;
        if ((b.brands || []).some((br) => br.id === brand.id)) return b;
        return { ...b, brands: [...(b.brands || []), brand] };
      })
    );
  }, []);

  const removeBusinessLocal = useCallback((businessId: string) => {
    if (!businessId) return;
    mutationSeqRef.current += 1;
    setBusinesses((prev) => {
      const next = prev.filter((b) => b.id !== businessId);
      setActiveBusinessId((curr) => (curr === businessId ? next[0]?.id || null : curr));
      setActiveBrandId((curr) => {
        const stillExists = next.some((b) => (b.brands || []).some((br) => br.id === curr));
        return stillExists ? curr : next[0]?.brands?.[0]?.id || null;
      });
      return next;
    });
  }, []);

  const removeBrandLocal = useCallback((brandId: string) => {
    if (!brandId) return;
    mutationSeqRef.current += 1;
    setBusinesses((prev) => {
      const next = prev.map((b) => ({
        ...b,
        brands: (b.brands || []).filter((br) => br.id !== brandId),
      }));
      setActiveBrandId((curr) => {
        if (curr !== brandId) return curr;
        const firstWithBrand = next.find((b) => (b.brands || []).length > 0);
        if (firstWithBrand) {
          setActiveBusinessId(firstWithBrand.id);
          return firstWithBrand.brands[0].id;
        }
        return null;
      });
      return next;
    });
  }, []);

  const refreshWorkspace = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setTenant(null);
      setBusinesses([]);
      setLoading(false);
      return;
    }

    if (inFlightRefreshRef.current) {
      return inFlightRefreshRef.current;
    }

    const fetchMe = () =>
      apiRequest<{
        user: WorkspaceUser;
        tenant: TenantInfo;
        businesses: BusinessSummary[];
        counts: {
          unreadNotifications: number;
          pendingApprovals: number;
          pendingApprovalsByBrand?: Record<string, number>;
        };
      }>("/me", { timeoutMs: 30000 });

    const seqAtStart = mutationSeqRef.current;

    const promise = fetchMe()
      .catch(async (err: any) => {
        if (err?.status === 401 || err?.status === 403) {
          throw err;
        }
        await new Promise((r) => setTimeout(r, 700));
        return fetchMe();
      })
      .then((data) => {
        if (seqAtStart !== mutationSeqRef.current) {
          return;
        }
        applyWorkspacePayload(data);
      })
      .catch((err: any) => {
        if (err?.status === 401 || err?.status === 403) {
          setStoredToken(null);
          setUser(null);
          setTenant(null);
          setBusinesses([]);
        }
      })
      .finally(() => {
        inFlightRefreshRef.current = null;
        setLoading(false);
      });

    inFlightRefreshRef.current = promise;
    return promise;
  }, [applyWorkspacePayload]);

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
    // Z148: Invalidate any in-flight /me refresh so it cannot restore user state and bounce back from /login.
    mutationSeqRef.current += 1;
    inFlightRefreshRef.current = null;
    setStoredToken(null);
    localStorage.removeItem("smm_active_business_id");
    localStorage.removeItem("smm_active_brand_id");
    setUser(null);
    setTenant(null);
    setBusinesses([]);
    if (typeof window !== "undefined") {
      window.location.replace("/login");
    } else {
      router.replace("/login");
    }
  }, [router]);

  const activeBusiness =
    businesses.find((b) => b.id === activeBusinessId) || businesses[0] || null;
  const activeBrand =
    activeBusiness?.brands.find((br) => br.id === activeBrandId) ||
    activeBusiness?.brands[0] ||
    null;

  const counts = {
    unreadNotifications:
      activeBrand && rawCounts.unreadNotificationsByBrand
        ? rawCounts.unreadNotificationsByBrand[activeBrand.id] ?? 0
        : rawCounts.unreadNotifications || 0,
    unreadNotificationsAll: rawCounts.unreadNotifications || 0,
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
        applyWorkspacePayload,
        adjustPendingApprovals,
        setBrandPendingApprovals,
        setUnreadNotificationsCount,
        updateTenantInfo,
        patchBusinessLocal,
        patchBrandLocal,
        addBusinessLocal,
        addBrandLocal,
        removeBusinessLocal,
        removeBrandLocal,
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
