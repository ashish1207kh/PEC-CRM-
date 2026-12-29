import { CrmShell } from '../../../../../components/crm/CrmShell';
import { CrmWorkspaceView } from '../../../../../components/crm/CrmWorkspaceView';

export default async function CollegeCrmSectionPage({
  params,
}: {
  params: Promise<{ code: string; section: string }>;
}) {
  const { code, section } = await params;
  return (
    <CrmShell institutionCode={code.toUpperCase()}>
      <CrmWorkspaceView institutionCode={code.toUpperCase()} section={section} />
    </CrmShell>
  );
}
