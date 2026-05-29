'use client';
import { useState, useMemo } from 'react';
import {
  FolderKanban, Plus, GitBranch, Loader2, Trash2, Activity,
  RefreshCw, Code2, Search, Rocket,
} from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { useProject } from '@/lib/project-context';
import type { Project } from '@/types/factory';
import { ConfirmDialog } from '@/components/factory/ConfirmDialog';
import { ContextualHelp, HelpTip } from '@/components/factory/ContextualHelp';

const HELP_SECTIONS = [
  {
    heading: 'What is a project?',
    body: 'A project groups together related builds for one app. Pick an active project and any new builds you start are linked to it.',
  },
  {
    heading: 'Active project',
    body: 'The project with the "Active" badge is the one new builds attach to. Click any card to make it active.',
  },
  {
    heading: 'Deleting a project',
    body: 'Deleting removes the project and all of its build history. This can\u2019t be undone, so you\u2019ll be asked to confirm first.',
  },
];

export default function ProjectsPage() {
  const { projects, refreshProjects, setActiveProject, activeProject, loading } = useProject();
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState({ name: '', description: '', repoUrl: '', techStack: '' });
  const [pendingDelete, setPendingDelete] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return (projects ?? []).filter((p: Project) =>
      (p.name ?? '').toLowerCase().includes(q) ||
      (p.description ?? '').toLowerCase().includes(q) ||
      (p.techStack ?? '').toLowerCase().includes(q)
    );
  }, [projects, query]);

  const handleCreate = async () => {
    if (!form.name.trim()) { toast.error('Please give your project a name'); return; }
    setCreating(true);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        const newProject = await res.json();
        toast.success(`Project "${newProject.name}" created`);
        setForm({ name: '', description: '', repoUrl: '', techStack: '' });
        setShowCreate(false);
        await refreshProjects();
        setActiveProject(newProject);
      } else {
        const data = await res.json();
        toast.error(data?.error ?? 'Failed to create project');
      }
    } catch { toast.error('Network error — check your connection'); }
    setCreating(false);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/projects/${pendingDelete.id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Project deleted');
        if (activeProject?.id === pendingDelete.id) setActiveProject(null);
        await refreshProjects();
      } else {
        toast.error('Failed to delete project');
      }
    } catch { toast.error('Network error — check your connection'); }
    setDeleting(false);
    setPendingDelete(null);
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight flex items-center gap-2">
            Projects
            <HelpTip content="A project groups related builds for one app. The active project is where new builds are saved." />
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Group and manage your app builds.</p>
        </div>
        <div className="flex items-center gap-2">
          <ContextualHelp title="Working with projects" sections={HELP_SECTIONS} />
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 transition-opacity text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="w-4 h-4" />
            New Project
          </button>
        </div>
      </div>

      {/* Search */}
      {projects.length > 0 && (
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects by name, tech stack…"
            className="w-full bg-muted border border-border rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            aria-label="Search projects"
          />
        </div>
      )}

      {/* Create form */}
      {showCreate && (
        <div className="bg-card rounded-xl p-6 border border-primary/20" style={{ boxShadow: 'var(--shadow-md)' }}>
          <h3 className="text-sm font-medium mb-4 flex items-center gap-2">
            <FolderKanban className="w-4 h-4 text-primary" />
            Create a new project
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">
                Project name <span className="text-destructive">*</span>
              </label>
              <input
                value={form.name}
                onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="my-awesome-app"
                className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">GitHub repo URL <span className="text-muted-foreground/60">(optional)</span></label>
              <input
                value={form.repoUrl}
                onChange={(e) => setForm(f => ({ ...f, repoUrl: e.target.value }))}
                placeholder="https://github.com/user/repo"
                className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Tech stack <span className="text-muted-foreground/60">(optional)</span></label>
              <input
                value={form.techStack}
                onChange={(e) => setForm(f => ({ ...f, techStack: e.target.value }))}
                placeholder="React + FastAPI + PostgreSQL"
                className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Description <span className="text-muted-foreground/60">(optional)</span></label>
              <input
                value={form.description}
                onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Brief description of the project"
                className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 mt-4">
            <button onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors">Cancel</button>
            <button
              onClick={handleCreate}
              disabled={creating || !form.name.trim()}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 text-sm disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Create project
            </button>
          </div>
        </div>
      )}

      {/* Empty states */}
      {projects.length === 0 ? (
        <div className="text-center py-16 bg-card rounded-xl border border-border">
          <FolderKanban className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium">No projects yet</h3>
          <p className="text-sm text-muted-foreground mt-1">Create your first project to start an autonomous build.</p>
          <button
            onClick={() => setShowCreate(true)}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 text-sm"
          >
            <Plus className="w-4 h-4" /> New Project
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 bg-card rounded-xl border border-border">
          <Search className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <h3 className="text-sm font-medium">No projects match &ldquo;{query}&rdquo;</h3>
          <p className="text-xs text-muted-foreground mt-1">Try a different search term.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((project: Project) => (
            <div
              key={project.id}
              role="button"
              tabIndex={0}
              aria-pressed={activeProject?.id === project.id}
              className={`bg-card rounded-xl p-5 border transition-all cursor-pointer hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                activeProject?.id === project.id ? 'border-primary ring-1 ring-primary/20' : 'border-border'
              }`}
              style={{ boxShadow: 'var(--shadow-sm)' }}
              onClick={() => setActiveProject(project)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setActiveProject(project); } }}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <FolderKanban className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-sm font-medium">{project.name}</h3>
                    <p className="text-[10px] text-muted-foreground">{project.description ?? 'No description'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {activeProject?.id === project.id && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">Active</span>
                  )}
                  <button
                    onClick={(e) => { e.stopPropagation(); setPendingDelete(project); }}
                    className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`Delete project ${project.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><Activity className="w-3 h-3" />{project._count?.builds ?? 0} builds</span>
                {project.techStack && <span className="flex items-center gap-1"><Code2 className="w-3 h-3" />{project.techStack}</span>}
                {project.repoUrl && (
                  <button onClick={(e) => { e.stopPropagation(); window.open(project.repoUrl ?? '', '_blank'); }} className="flex items-center gap-1 text-primary hover:underline">
                    <GitBranch className="w-3 h-3" />Repo
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 mt-3">
                <div className={`w-2 h-2 rounded-full ${project.status === 'active' ? 'bg-emerald-400' : 'bg-muted-foreground'}`} />
                <span className="text-[10px] capitalize">{project.status}</span>
                <button
                  onClick={(e) => { e.stopPropagation(); setActiveProject(project); router.push('/spec-upload'); }}
                  className="ml-auto inline-flex items-center gap-1 text-[10px] text-primary hover:underline"
                >
                  <Rocket className="w-3 h-3" /> Start build
                </button>
              </div>
              <p className="text-[10px] text-muted-foreground mt-2 text-right">Created {new Date(project.createdAt).toLocaleDateString()}</p>
            </div>
          ))}
        </div>
      )}

      {/* Delete confirmation (heuristic #5: error prevention, #3: user control) */}
      <ConfirmDialog
        open={!!pendingDelete}
        onOpenChange={(open) => { if (!open) setPendingDelete(null); }}
        title={`Delete "${pendingDelete?.name ?? ''}"?`}
        description={`This permanently removes the project and all ${pendingDelete?._count?.builds ?? 0} of its builds. This action cannot be undone.`}
        confirmLabel={deleting ? 'Deleting…' : 'Delete project'}
        cancelLabel="Keep project"
        tone="destructive"
        onConfirm={confirmDelete}
      />
    </div>
  );
}
