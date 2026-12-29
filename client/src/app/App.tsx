import { createBrowserRouter, RouterProvider } from 'react-router';
import { supabase } from '@/lib/supabase';
import { AuthProvider } from './providers/AuthProvider';
import { AppRoutes } from './router';

// A data router enables navigation blocking for unsaved product edits.
const router =
  supabase &&
  createBrowserRouter([
    {
      path: '*',
      element: (
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      ),
    },
  ]);

export function App() {
  if (!router)
    return (
      <main className="loading">
        {import.meta.env.DEV ? (
          <>
            <h1>Missing Supabase configuration</h1>
            <p>
              Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY and
              restart Vite.
            </p>
          </>
        ) : (
          <>
            <h1>TeamProducts is unavailable</h1>
            <p>Please try again later.</p>
          </>
        )}
      </main>
    );
  return <RouterProvider router={router} />;
}
