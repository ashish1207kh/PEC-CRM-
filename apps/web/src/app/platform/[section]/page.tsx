import { PlatformShell } from '../../../components/platform/PlatformShell';
import { PlatformWorkspace } from '../../../components/platform/PlatformWorkspace';

export default async function PlatformSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  return (
    <PlatformShell>
      <PlatformWorkspace section={section} />
    </PlatformShell>
  );
}
