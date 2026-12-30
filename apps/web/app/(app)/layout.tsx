import { Shell } from '@/components/app/shell';
import { WorkspaceProvider } from '@/components/app/workspace';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceProvider>
      <Shell>{children}</Shell>
    </WorkspaceProvider>
  );
}
