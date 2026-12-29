import { CleanSignInScreen } from '../../components/auth/CleanSignInScreen';
import { redirect } from 'next/navigation';

export default async function UnifiedLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ college?: string }>;
}) {
  const { college } = await searchParams;
  if (typeof college === 'string' && /^[A-Za-z0-9][A-Za-z0-9-]{1,19}$/.test(college)) {
    redirect('/college/' + college.toUpperCase() + '/login');
  }
  return <CleanSignInScreen />;
}
