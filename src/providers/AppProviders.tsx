import { useEffect, type ReactNode } from "react";
import { QueryClient, QueryClientProvider, keepPreviousData } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { BrowserRouter } from "react-router-dom";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { StaffAuthProvider } from "@/contexts/StaffAuthContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { attachQueryPersister, hydrateQueryCache } from "@/lib/idbCache";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Retry transient failures with exponential backoff (caps at 10s).
      retry: 2,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10_000),
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      // Keep previous page/filter rows visible while fresh data streams in (zero flicker).
      placeholderData: keepPreviousData,
      // Serve fresh cached data for 2 min and retain in memory 30 min for instant section switching.
      staleTime: 2 * 60_000,
      gcTime: 30 * 60_000,
    },
  },
});

export function AppProviders({ children }: { children: ReactNode }) {
  useEffect(() => {
    void hydrateQueryCache(queryClient);
    return attachQueryPersister(queryClient);
  }, []);

  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ThemeProvider>
            <AuthProvider>
              <StaffAuthProvider>
                <TooltipProvider delayDuration={200}>
                  {children}
                  <Toaster />
                </TooltipProvider>
              </StaffAuthProvider>
            </AuthProvider>
          </ThemeProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </HelmetProvider>
  );
}
