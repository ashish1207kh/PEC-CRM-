import React from 'react';
import { AdminGovernanceRouter } from '../../../../components/portal/AdminGovernanceRouter';

export default async function AdminSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  return <AdminGovernanceRouter section={section} />;
}
