import { CrmShell } from '../../../../components/crm/CrmShell';
import { CrmWorkspaceView } from '../../../../components/crm/CrmWorkspaceView';

export default async function CollegeCrmHomePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <CrmShell institutionCode={code.toUpperCase()}>
      <CrmWorkspaceView institutionCode={code.toUpperCase()} />
    </CrmShell>
  );
}
