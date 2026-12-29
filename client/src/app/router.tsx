import { Navigate, Route, Routes } from 'react-router';
import { AuthGuard, GuestGuard } from './guards/AuthGuard';
import { TeamGuard } from './guards/TeamGuard';
import { SignInPage } from '@/features/auth/pages/SignInPage';
import { SignUpPage } from '@/features/auth/pages/SignUpPage';
import { EmailPage } from '@/features/auth/pages/EmailPage';
import { AuthCallbackPage } from '@/features/auth/pages/AuthCallbackPage';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { OnboardingPage } from '@/features/team/pages/OnboardingPage';
import { WorkspaceLayout } from '@/components/layouts/WorkspaceLayout';
import { ProductsPage } from '@/features/products/pages/ProductsPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route
        path="/auth/verify"
        element={<AuthCallbackPage flow="verification" />}
      />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route element={<GuestGuard />}>
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="/sign-up" element={<SignUpPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/verify-email" element={<EmailPage />} />
        <Route path="/reset-email-sent" element={<EmailPage recovery />} />
      </Route>
      <Route element={<AuthGuard />}>
        <Route element={<TeamGuard />}>
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route element={<WorkspaceLayout />}>
            <Route path="/products" element={<ProductsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/products" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
