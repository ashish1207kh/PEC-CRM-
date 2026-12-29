import { CrmShell } from '../../../../components/crm/CrmShell';
import { CrmWorkspaceView } from '../../../../components/crm/CrmWorkspaceView';

export default async function CrmSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  return (
    <CrmShell>
      <CrmWorkspaceView section={section} />
    </CrmShell>
  );
}
