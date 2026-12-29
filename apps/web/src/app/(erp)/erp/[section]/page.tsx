import { ErpShell } from '../../../../components/erp/ErpShell';
import { ErpWorkspaceView } from '../../../../components/erp/ErpWorkspaceView';

export default async function ErpSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  return (
    <ErpShell>
      <ErpWorkspaceView section={section} />
    </ErpShell>
  );
}
