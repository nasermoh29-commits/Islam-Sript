import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getAppBasePrefix } from './format.ts';

interface RouterContextValue {
  pathname: string;
  search: string;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

function stripBasePrefix(fullPathname: string): string {
  const base = getAppBasePrefix();
  if (base && (fullPathname === base || fullPathname.startsWith(`${base}/`))) {
    const stripped = fullPathname.slice(base.length);
    return stripped || '/';
  }
  return fullPathname || '/';
}

function withBasePrefix(appPath: string): string {
  const base = getAppBasePrefix();
  if (!base) return appPath;
  if (appPath === base || appPath.startsWith(`${base}/`)) return appPath;
  return `${base}${appPath.startsWith('/') ? appPath : `/${appPath}`}`;
}

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [loc, setLoc] = useState(() => ({
    pathname: stripBasePrefix(window.location.pathname || '/'),
    search: window.location.search || '',
  }));

  useEffect(() => {
    const onPopState = () => {
      setLoc({
        pathname: stripBasePrefix(window.location.pathname || '/'),
        search: window.location.search || '',
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    const url = new URL(to, window.location.origin);
    const appPath = stripBasePrefix(url.pathname);
    const browserPath = withBasePrefix(appPath);
    window.history.pushState({}, '', browserPath + url.search + url.hash);
    setLoc({ pathname: appPath, search: url.search });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <RouterContext.Provider value={{ pathname: loc.pathname, search: loc.search, navigate }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('useRouter must be used inside RouterProvider.');
  }
  return ctx;
}

export function Link({
  to,
  className = '',
  children,
  onClick,
  ariaLabel,
}: {
  to: string;
  className?: string;
  children: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  ariaLabel?: string;
}) {
  const { navigate } = useRouter();
  const isExternal = to.startsWith('http://') || to.startsWith('https://') || to.startsWith('mailto:');
  const href = isExternal ? to : withBasePrefix(to);

  return (
    <a
      href={href}
      aria-label={ariaLabel}
      className={className}
      onClick={(e) => {
        if (onClick) onClick(e);
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        if (isExternal) return;
        e.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}
