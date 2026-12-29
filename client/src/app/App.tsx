import { createBrowserRouter, RouterProvider } from 'react-router';
import { supabase } from '@/lib/supabase';
import { ConfigurationErrorPage } from '@/pages/ConfigurationErrorPage';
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
  if (!router) return <ConfigurationErrorPage />;
  return <RouterProvider router={router} />;
}
