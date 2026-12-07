import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/app/AppShell';
import { Toaster } from '@/components/ui';
import { SolanaProviders } from '@/wallet/providers';
import { Discover } from '@/pages/Discover';
import { BrowsePools } from '@/pages/BrowsePools';
import { CreatePool } from '@/pages/CreatePool';
import { PoolDetail } from '@/pages/PoolDetail';
import { JoinPool } from '@/pages/JoinPool';
import { MyPools } from '@/pages/MyPools';
import { Leaderboard } from '@/pages/Leaderboard';
import { Results } from '@/pages/Results';
import { Rules } from '@/pages/Rules';
import { NotFound } from '@/pages/NotFound';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SolanaProviders>
        <BrowserRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<Discover />} />
              <Route path="pools" element={<BrowsePools />} />
              <Route path="create" element={<CreatePool />} />
              <Route path="pools/:poolId" element={<PoolDetail />} />
              <Route path="pools/:poolId/join" element={<JoinPool />} />
              <Route path="pools/:poolId/results" element={<Results />} />
              <Route path="me" element={<MyPools />} />
              <Route path="leaderboard" element={<Leaderboard />} />
              <Route path="rules" element={<Rules />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
          <Toaster />
        </BrowserRouter>
      </SolanaProviders>
    </QueryClientProvider>
  );
}
