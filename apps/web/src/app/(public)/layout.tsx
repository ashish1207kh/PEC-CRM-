import { PublicSiteShell } from '../../components/public/PublicSiteShell';

export default function PublicSiteLayout({ children }: { children: React.ReactNode }) {
  return <PublicSiteShell>{children}</PublicSiteShell>;
}
