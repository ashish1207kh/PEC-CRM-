import { ErpShell } from '../../../../components/erp/ErpShell';
import { ErpWorkspaceView } from '../../../../components/erp/ErpWorkspaceView';

export default async function CollegeErpHomePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <ErpShell institutionCode={code.toUpperCase()}>
      <ErpWorkspaceView institutionCode={code.toUpperCase()} />
    </ErpShell>
  );
}
