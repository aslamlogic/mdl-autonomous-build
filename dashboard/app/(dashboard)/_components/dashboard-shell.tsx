'use client';
import { useState, useEffect } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Hexagon, Upload, LayoutDashboard, Bug, Rocket, Home as HomeIcon,
  Menu, X, LogOut, User, ChevronRight, FolderKanban, Keyboard,
} from 'lucide-react';
import { useProject } from '@/lib/project-context';
import { useServiceHealth } from '@/hooks/use-service-health';
import { StatusBadge } from '@/components/factory/StatusBadge';
import { ContextualHelp, HelpTip } from '@/components/factory/ContextualHelp';
import { statusForService } from '@/lib/design-tokens';
import { cn } from '@/lib/utils';

/** Plain-language navigation (Nielsen #2). Each item has a friendly label,
 *  a short description and a keyboard shortcut. */
const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: HomeIcon, desc: 'System at a glance', key: '1' },
  { href: '/projects', label: 'Projects', icon: FolderKanban, desc: 'Your apps', key: '2' },
  { href: '/spec-upload', label: 'New Build', icon: Upload, desc: 'Start from a blueprint', key: '3' },
  { href: '/dashboard', label: 'Build Monitor', icon: LayoutDashboard, desc: 'Live progress', key: '4' },
  { href: '/fault-inspection', label: 'Quality Results', icon: Bug, desc: 'Reviews & fixes', key: '5' },
  { href: '/deploy', label: 'Deploy', icon: Rocket, desc: 'Release & status', key: '6' },
];

const HELP_SECTIONS = [
  {
    heading: 'What is the Software Factory?',
    body: 'It turns a plain "Build Blueprint" (a JSON description of your app) into working, reviewed and deployed software — automatically. You watch progress and stay in control the whole way.',
  },
  {
    heading: 'A typical journey',
    body: '1. Create a Project → 2. Start a New Build by uploading a blueprint → 3. Watch the Build Monitor → 4. Check Quality Results if something needs attention → 5. Deploy when it passes.',
  },
  {
    heading: 'Keyboard shortcuts',
    body: 'Press Alt + 1–6 to jump between sections. Press “?” any time to open this help panel.',
  },
  {
    heading: 'Staying in control',
    body: 'Every running build can be Paused, Resumed or Cancelled, and finished builds can be Retried. Deployments can be Rolled back. Destructive actions always ask for confirmation first.',
  },
];

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession() || {};
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { activeProject } = useProject();
  const health = useServiceHealth();

  const current = NAV_ITEMS.find(
    (n) => pathname === n.href || (n.href !== '/' && pathname?.startsWith(`${n.href}/`))
  );

  // Keyboard shortcuts: Alt+1..6 navigate, "?" opens help (Nielsen #7).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable) return;
      if (e.altKey && /^[1-6]$/.test(e.key)) {
        const item = NAV_ITEMS.find((n) => n.key === e.key);
        if (item) {
          e.preventDefault();
          router.push(item.href);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [router]);

  const overallHealth = statusForService(health.fastapi);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Skip link for keyboard / screen-reader users (WCAG) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
      )}

      <aside
        aria-label="Primary navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-72 transform flex-col border-r border-border bg-card transition-transform duration-300 ease-in-out lg:static',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-5">
          <Link href="/" className="flex items-center gap-3">
            <Hexagon className="h-8 w-8 text-primary" />
            <div>
              <h1 className="font-display text-lg font-bold tracking-tight">ASF V2.3</h1>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Software Factory</p>
            </div>
          </Link>
          <button className="p-1 lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Service health (Nielsen #1) */}
        <div className="space-y-2 border-b border-border px-5 py-3">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">System status</p>
          <div className="flex flex-wrap gap-1.5">
            <StatusBadge variant="service" status={health.fastapi} label="Factory" showDot />
            <StatusBadge variant="service" status={health.n8n} label="Engine" showDot />
            <StatusBadge variant="service" status={health.coolify} label="Deploy" showDot />
          </div>
          {activeProject && (
            <div className="mt-2 rounded-md border border-primary/10 bg-primary/5 px-2 py-1">
              <p className="text-[10px] text-muted-foreground">Active project</p>
              <p className="truncate text-xs font-medium text-primary">{activeProject.name}</p>
            </div>
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Sections">
          {NAV_ITEMS.map((item) => {
            const isActive =
              pathname === item.href || (item.href !== '/' && pathname?.startsWith(`${item.href}/`));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'group flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isActive
                    ? 'border-primary/20 bg-primary/10 text-primary'
                    : 'border-transparent text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <Icon className={cn('h-5 w-5 flex-shrink-0', isActive && 'text-primary')} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{item.label}</p>
                  <p className="truncate text-[10px] opacity-60">{item.desc}</p>
                </div>
                <kbd className="hidden rounded border border-border bg-muted px-1 text-[9px] text-muted-foreground group-hover:inline-block">
                  ⌥{item.key}
                </kbd>
                {isActive && <ChevronRight className="h-4 w-4 text-primary" />}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/20">
              <User className="h-4 w-4 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{session?.user?.name ?? session?.user?.email ?? 'User'}</p>
              <p className="truncate text-xs text-muted-foreground">{(session?.user as any)?.role ?? 'admin'}</p>
            </div>
            <button
              onClick={() => signOut({ callbackUrl: '/login' })}
              className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-card/80 px-4 py-3 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <button
              className="rounded-lg p-2 hover:bg-muted lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            {/* Breadcrumb (Nielsen #6) */}
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
              <Link href="/" className="text-muted-foreground hover:text-foreground">
                Home
              </Link>
              {current && current.href !== '/' && (
                <>
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="font-medium text-foreground">{current.label}</span>
                </>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
              <Keyboard className="h-3.5 w-3.5" />
              <span>Alt+1–6</span>
              <HelpTip content="Press Alt + a number (1–6) to jump between sections. Press ? for help." />
            </span>
            <div className={cn('flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs', overallHealth.text, overallHealth.border)}>
              <span className={cn('h-1.5 w-1.5 rounded-full', overallHealth.dot, health.fastapi === 'checking' && 'pulse-glow')} />
              Factory {health.fastapi}
            </div>
            <ContextualHelp
              title="ASF Dashboard Help"
              intro="Build, monitor and deploy software with the Autonomous Software Factory."
              sections={HELP_SECTIONS}
            />
          </div>
        </header>
        <main id="main-content" className="flex-1 overflow-y-auto p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
