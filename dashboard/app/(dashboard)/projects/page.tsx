'use client';
import { useState } from 'react';
import {
  FolderKanban, Plus, GitBranch,
  Loader2, Trash2, Activity, RefreshCw, Code2
} from 'lucide-react';
import { toast } from 'sonner';
import { useProject } from '@/lib/project-context';
import type { Project } from '@/types/factory';

export default function ProjectsPage() {
  const { projects, refreshProjects, setActiveProject, activeProject, loading } = useProject();
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', repoUrl: '', techStack: '' });

  const handleCreate = async () => {
    if (!form.name.trim()) { toast.error('Project name is required'); return; }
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
    } catch { toast.error('Network error'); }
    setCreating(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this project and all its builds? This cannot be undone.')) return;
    try {
      const res = await fetch(`/api/projects/${id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Project deleted');
        if (activeProject?.id === id) setActiveProject(null);
        await refreshProjects();
      } else {
        toast.error('Failed to delete project');
      }
    } catch { toast.error('Network error'); }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">Projects</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage concurrent software developments</p>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 transition-opacity text-sm"
        >
          <Plus className="w-4 h-4" />
          New Project
        </button>
      </div>

      {showCreate && (
        <div className="bg-card rounded-xl p-6 border border-primary/20" style={{ boxShadow: 'var(--shadow-md)' }}>
          <h3 className="text-sm font-medium mb-4 flex items-center gap-2">
            <FolderKanban className="w-4 h-4 text-primary" />
            Create New Project
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Project Name *</label>
              <input
                value={form.name}
                onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="my-awesome-app"
                className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">GitHub Repo URL</label>
              <input
                value={form.repoUrl}
                onChange={(e) => setForm(f => ({ ...f, repoUrl: e.target.value }))}
                placeholder="https://github.com/user/repo"
                className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Tech Stack</label>
              <input
                value={form.techStack}
                onChange={(e) => setForm(f => ({ ...f, techStack: e.target.value }))}
                placeholder="React + FastAPI + PostgreSQL"
                className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Description</label>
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
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground font-medium rounded-lg hover:opacity-90 text-sm disabled:opacity-40"
            >
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Create Project
            </button>
          </div>
        </div>
      )}

      {projects.length === 0 ? (
        <div className="text-center py-16 bg-card rounded-xl border border-border">
          <FolderKanban className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium">No projects yet</h3>
          <p className="text-sm text-muted-foreground mt-1">Create your first project to start an autonomous build</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((project: Project) => (
            <div
              key={project.id}
              className={`bg-card rounded-xl p-5 border transition-all cursor-pointer hover:border-primary/30 ${
                activeProject?.id === project.id ? 'border-primary ring-1 ring-primary/20' : 'border-border'
              }`}
              style={{ boxShadow: 'var(--shadow-sm)' }}
              onClick={() => setActiveProject(project)}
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
                    onClick={(e) => { e.stopPropagation(); handleDelete(project.id); }}
                    className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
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
                <div className={`w-2 h-2 rounded-full ${project.status === 'active' ? 'bg-green-400' : 'bg-muted-foreground'}`} />
                <span className="text-[10px] capitalize">{project.status}</span>
                <span className="text-[10px] text-muted-foreground ml-auto">Created {new Date(project.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
