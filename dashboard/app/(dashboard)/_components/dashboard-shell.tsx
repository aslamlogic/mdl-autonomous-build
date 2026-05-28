'use client';
import { useState, useEffect } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  Hexagon, Upload, LayoutDashboard, Bug, Rocket,
  Menu, X, LogOut, User, Activity, ChevronRight,
  Shield, Zap, FolderKanban
} from 'lucide-react';
import { useProject } from '@/lib/project-context';

const NAV_ITEMS = [
  { href: '/projects', label: 'Projects', icon: FolderKanban, desc: 'Manage Developments' },
  { href: '/spec-upload', label: 'Spec Upload', icon: Upload, desc: 'USS JSON Ingestion' },
  { href: '/dashboard', label: 'Build Dashboard', icon: LayoutDashboard, desc: 'Real-time Telemetry' },
  { href: '/fault-inspection', label: 'Fault Inspection', icon: Bug, desc: 'P6/P7 Forensics' },
  { href: '/deploy', label: 'Deploy Panel', icon: Rocket, desc: 'Repo & Deployment' },
];

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession() || {};
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [factoryHealth, setFactoryHealth] = useState<'healthy' | 'degraded' | 'offline'>('offline');
  const { activeProject } = useProject();

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const res = await fetch('/api/factory/health');
        if (res.ok) {
          const data = await res.json();
          setFactoryHealth(data?.status === 'healthy' ? 'healthy' : 'degraded');
        } else {
          setFactoryHealth('degraded');
        }
      } catch {
        setFactoryHealth('offline');
      }
    };
    checkHealth();
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, []);

  const healthColor = factoryHealth === 'healthy' ? 'text-green-400' : factoryHealth === 'degraded' ? 'text-amber-400' : 'text-red-400';
  const healthBg = factoryHealth === 'healthy' ? 'bg-green-400' : factoryHealth === 'degraded' ? 'bg-amber-400' : 'bg-red-400';

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-72 bg-card border-r border-border flex flex-col transform transition-transform duration-300 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-border">
          <Link href="/dashboard" className="flex items-center gap-3">
            <Hexagon className="w-8 h-8 text-primary" />
            <div>
              <h1 className="text-lg font-display font-bold tracking-tight">ASF V2.3</h1>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Autonomous Factory</p>
            </div>
          </Link>
          <button className="lg:hidden p-1" onClick={() => setSidebarOpen(false)}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-border">
          <div className="flex items-center gap-2 text-xs">
            <div className={`w-2 h-2 rounded-full ${healthBg} pulse-glow`} />
            <span className={healthColor}>Factory {factoryHealth?.charAt?.(0)?.toUpperCase?.() ?? ''}{factoryHealth?.slice?.(1) ?? ''}</span>
          </div>
          <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-1"><Shield className="w-3 h-3" />SMR v5.6</span>
            <span className="flex items-center gap-1"><Zap className="w-3 h-3" />KUP v1.5</span>
            <span className="flex items-center gap-1"><Activity className="w-3 h-3" />ESPv2</span>
          </div>
          {activeProject && (
            <div className="mt-2 px-2 py-1 rounded-md bg-primary/5 border border-primary/10">
              <p className="text-[10px] text-muted-foreground">Active Project</p>
              <p className="text-xs font-medium text-primary truncate">{activeProject.name}</p>
            </div>
          )}
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS?.map?.((item: any) => {
            const isActive = pathname === item?.href || pathname?.startsWith?.(`${item?.href}/`);
            const IconComp = item?.icon;
            return (
              <Link
                key={item?.href ?? ''}
                href={item?.href ?? '/dashboard'}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all group ${
                  isActive
                    ? 'bg-primary/10 text-primary border border-primary/20'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground border border-transparent'
                }`}
              >
                {IconComp && <IconComp className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-primary' : ''}`} />}
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{item?.label ?? ''}</p>
                  <p className="text-[10px] opacity-60 truncate">{item?.desc ?? ''}</p>
                </div>
                {isActive && <ChevronRight className="w-4 h-4 text-primary" />}
              </Link>
            );
          }) ?? []}
        </nav>

        <div className="border-t border-border p-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
              <User className="w-4 h-4 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{session?.user?.name ?? session?.user?.email ?? 'User'}</p>
              <p className="text-xs text-muted-foreground truncate">{(session?.user as any)?.role ?? 'admin'}</p>
            </div>
            <button
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-destructive transition-colors"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center justify-between px-4 py-3 border-b border-border bg-card/80 backdrop-blur-sm sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button className="lg:hidden p-2 rounded-lg hover:bg-muted" onClick={() => setSidebarOpen(true)}>
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium">
              {NAV_ITEMS?.find?.((n: any) => pathname === n?.href || pathname?.startsWith?.(`${n?.href}/`))?.label ?? 'Dashboard'}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className={`flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border ${healthColor}`}>
              <div className={`w-1.5 h-1.5 rounded-full ${healthBg}`} />
              {factoryHealth ?? 'unknown'}
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
