import { BrowserRouter } from 'react-router';
import { supabase } from '@/lib/supabase';
import { AuthProvider } from './providers/AuthProvider';
import { AppRoutes } from './router';

export function App() {
  if (!supabase)
    return (
      <main className="loading">
        <h1>Missing Supabase configuration</h1>
        <p>
          Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY and restart
          Vite.
        </p>
      </main>
    );
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
