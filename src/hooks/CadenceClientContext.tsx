import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createDefaultCadenceClient, type CadenceClient } from '../api/cadenceClient';

const CadenceClientContext = createContext<CadenceClient | null>(null);

export function createCadenceQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
        staleTime: Infinity,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

export interface CadenceProviderProps {
  client?: CadenceClient;
  queryClient?: QueryClient;
  children: ReactNode;
}

export function CadenceProvider({ client, queryClient, children }: CadenceProviderProps) {
  const resolvedClient = useMemo(() => client ?? createDefaultCadenceClient(), [client]);
  const resolvedQueryClient = useMemo(() => queryClient ?? createCadenceQueryClient(), [queryClient]);

  return (
    <CadenceClientContext.Provider value={resolvedClient}>
      <QueryClientProvider client={resolvedQueryClient}>{children}</QueryClientProvider>
    </CadenceClientContext.Provider>
  );
}

export function useCadenceClient(): CadenceClient {
  const ctx = useContext(CadenceClientContext);
  if (!ctx) {
    throw new Error('useCadenceClient must be used within a CadenceProvider');
  }
  return ctx;
}
