import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchApiOrFallback } from '../lib/catalogFallback.ts';

interface BrandingContextValue {
  logoUrl: string | null;
  setLogoUrl: (url: string | null) => void;
  refreshBranding: () => Promise<void>;
}

const BrandingContext = createContext<BrandingContextValue>({
  logoUrl: null,
  setLogoUrl: () => {},
  refreshBranding: async () => {},
});

export function BrandingProvider({ children }: { children: React.ReactNode }) {
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  const refreshBranding = useCallback(async () => {
    try {
      const data = await fetchApiOrFallback<{ logoUrl: string | null }>(
        '/api/site-branding',
        (catalog) => ({ logoUrl: catalog.channelStats?.avatarUrl ?? null }),
      );
      setLogoUrl(data.logoUrl || null);
    } catch {
      // Keep default emblem fallback
    }
  }, []);

  useEffect(() => {
    void refreshBranding();
  }, [refreshBranding]);

  return (
    <BrandingContext.Provider value={{ logoUrl, setLogoUrl, refreshBranding }}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding(): BrandingContextValue {
  return useContext(BrandingContext);
}
