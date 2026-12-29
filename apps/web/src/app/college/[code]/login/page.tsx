import { CleanSignInScreen } from '../../../../components/auth/CleanSignInScreen';

export default async function College({ params }: { params: Promise<{ code: string }> }) {
  return <CleanSignInScreen initialCode={(await params).code.toUpperCase()} />;
}
