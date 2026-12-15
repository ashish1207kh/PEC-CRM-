import React from 'react';
import { notFound } from 'next/navigation';
import { PortalScreenRouter } from '../../../../components/portal/PortalScreenRouter';
import { ROLE_SLUGS } from '../../../../registry/screens';

export default async function RoleSectionPage({
  params,
}: {
  params: Promise<{ role: string; section: string }>;
}) {
  const { role, section } = await params;
  if (!ROLE_SLUGS[role]) notFound();
  return <PortalScreenRouter roleSlug={role} section={section} />;
}
