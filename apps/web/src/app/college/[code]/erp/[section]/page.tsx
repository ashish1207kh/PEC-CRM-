import { ErpShell } from '../../../../../components/erp/ErpShell';
import { ErpWorkspaceView } from '../../../../../components/erp/ErpWorkspaceView';

export default async function CollegeErpSectionPage({
  params,
}: {
  params: Promise<{ code: string; section: string }>;
}) {
  const { code, section } = await params;
  return (
    <ErpShell institutionCode={code.toUpperCase()}>
      <ErpWorkspaceView institutionCode={code.toUpperCase()} section={section} />
    </ErpShell>
  );
}
