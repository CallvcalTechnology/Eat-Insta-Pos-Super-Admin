/**
 * Sign in. There is no /signup: a platform admin is granted on the server.
 * The screen is `@/components/auth/auth-screen`, pos-business's card.
 */

import type { Metadata } from 'next';
import { AuthScreen } from '@/components/auth/auth-screen';

export const metadata: Metadata = {
  title: 'Sign in — Eatinsta admin',
};

export default function LoginPage() {
  return <AuthScreen />;
}
