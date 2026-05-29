'use client';
import { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import {
  Upload, FileJson, Loader2, Send, FileText, Sparkles,
  RotateCcw, Trash2, FileCheck2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { useProject } from '@/lib/project-context';
import { validateSpec, SpecValidator } from '@/components/factory/SpecValidator';
import { ContextualHelp, HelpTip } from '@/components/factory/ContextualHelp';
import { useLocalDraft } from '@/hooks/use-local-draft';

const SAMPLE_SPEC = JSON.stringify({
  project_name: "document-versioning-app",
  app_name: "DocVault",
  description: "A document versioning and collaboration platform",
  max_iterations: 5,
  budget_limit: 1.0,
  features: [
    "User authentication",
    "Document upload and versioning",
    "Real-time collaboration",
    "Version diff viewer"
  ],
  tech_stack: {
    frontend: "React + TypeScript",
    backend: "FastAPI",
    database: "PostgreSQL"
  }
}, null, 2);

const HELP_SECTIONS = [
  {
    heading: 'What is a Build Blueprint?',
    body: 'A Build Blueprint (technically a USS specification) is a JSON document that tells the factory what app to build — its name, features, and tech stack. Think of it as the order form for your software.',
  },
  {
    heading: 'Required vs. optional',
    body: 'Only a name is strictly required (project_name, app_name or name). Adding features and tech_stack is strongly recommended so the factory knows exactly what to build.',
  },
  {
    heading: 'What happens after I start?',
    body: 'The blueprint is sent to the factory, a new build is queued, and you are taken to the Build Monitor where you can watch each stage run live.',
  },
  {
    heading: 'Is my work saved?',
    body: 'Yes — your blueprint text is auto-saved in this browser as you type. If you close the tab by accident, it will be restored when you return.',
  },
];

export default function SpecUploadPage() {
  const [specContent, setSpecContent, draftMeta] = useLocalDraft<string>('spec-upload', '');
  const [fileName, setFileName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<any>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { activeProject } = useProject();

  // Live validation derived from current content
  const validation = useMemo(() => validateSpec(specContent), [specContent]);
  const canSubmit = validation.status === 'valid' || validation.status === 'warnings';

  useEffect(() => {
    if (draftMeta.restored && specContent) {
      toast.info('Restored your unsaved blueprint draft', { duration: 3000 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftMeta.restored]);

  const handleFileRead = useCallback((file: File) => {
    setFileName(file?.name ?? 'unknown');
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = (e?.target?.result as string) ?? '';
      setSpecContent(text);
    };
    reader.readAsText(file);
  }, [setSpecContent]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e?.dataTransfer?.files?.[0];
    if (file) handleFileRead(file);
  }, [handleFileRead]);

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitResult(null);
    try {
      const res = await fetch('/api/spec-submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ specContent, fileName: fileName || 'blueprint.json', projectId: activeProject?.id ?? null }),
      });
      const data = await res.json();
      if (res.ok) {
        setSubmitResult(data);
        toast.success('Build started! Taking you to the Build Monitor…');
        draftMeta.clear();
        if (data?.buildRunId) {
          setTimeout(() => router.push('/dashboard'), 1800);
        }
      } else {
        setSubmitResult({ error: data?.error ?? 'We could not start the build', validationErrors: data?.validationErrors });
        toast.error(data?.error ?? 'We could not start the build');
      }
    } catch (error: any) {
      setSubmitResult({ error: error?.message ?? 'Network error — check your connection' });
      toast.error('Failed to start the build');
    } finally {
      setSubmitting(false);
    }
  };

  const charCount = specContent?.length ?? 0;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-display font-bold tracking-tight">New Build</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Describe the app you want in a Build Blueprint, then start an autonomous build.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {draftMeta.restored && (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-[11px] text-muted-foreground">
              <FileCheck2 className="h-3 w-3" /> Draft restored
            </span>
          )}
          <ContextualHelp
            title="Starting a new build"
            intro="Everything you need to know about Build Blueprints and starting a build."
            sections={HELP_SECTIONS}
          />
        </div>
      </div>

      {activeProject && (
        <div className="rounded-lg border border-border bg-muted/40 px-4 py-2.5 text-sm">
          <span className="text-muted-foreground">Build will be linked to project: </span>
          <span className="font-medium">{activeProject.name}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Upload + actions */}
        <div className="space-y-4">
          {/* Drop Zone */}
          <div
            role="button"
            tabIndex={0}
            aria-label="Upload a Build Blueprint file"
            onDrop={handleDrop}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onClick={() => fileInputRef?.current?.click?.()}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInputRef?.current?.click?.(); } }}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              isDragging ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e?.target?.files?.[0];
                if (file) handleFileRead(file);
              }}
            />
            <Upload className={`w-10 h-10 mx-auto mb-3 ${isDragging ? 'text-primary' : 'text-muted-foreground'}`} />
            <p className="font-medium text-sm">Drop your blueprint file here</p>
            <p className="text-xs text-muted-foreground mt-1">or click to browse · JSON / text files</p>
            {fileName && (
              <div className="flex items-center justify-center gap-2 mt-3 text-sm text-primary">
                <FileJson className="w-4 h-4" />
                <span>{fileName}</span>
              </div>
            )}
          </div>

          {/* Quick actions */}
          <div className="flex flex-wrap items-center gap-4">
            <button
              onClick={() => {
                setSpecContent(SAMPLE_SPEC);
                setFileName('sample-blueprint.json');
              }}
              className="flex items-center gap-2 text-xs text-muted-foreground hover:text-primary transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Load a sample blueprint
            </button>
            {charCount > 0 && (
              <button
                onClick={() => { setSpecContent(''); setFileName(''); setSubmitResult(null); draftMeta.clear(); }}
                className="flex items-center gap-2 text-xs text-muted-foreground hover:text-destructive transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
          </div>

          {/* Validation feedback (heuristic #5: error prevention + #1: visibility) */}
          <SpecValidator result={validation} />

          {/* Submit */}
          <button
            onClick={handleSubmit}
            disabled={submitting || !canSubmit}
            className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground font-medium rounded-lg py-3 hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {submitting ? 'Starting build…' : 'Start Build'}
          </button>
          {!canSubmit && charCount > 0 && (
            <p className="text-xs text-muted-foreground text-center">
              Fix the blueprint above before you can start the build.
            </p>
          )}

          {/* Submit Result */}
          {submitResult && (
            <div className={`rounded-lg p-4 border ${
              submitResult?.error ? 'border-red-500/30 bg-red-500/5' : 'border-emerald-500/30 bg-emerald-500/5'
            }`}>
              {submitResult?.error ? (
                <div className="text-sm text-red-400">
                  <p className="font-medium">We could not start the build</p>
                  <p className="text-xs mt-1">{submitResult?.error}</p>
                </div>
              ) : (
                <div className="text-sm">
                  <p className="font-medium text-emerald-400">Build started</p>
                  <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                    <p>Build ID: <span className="font-mono text-foreground">{submitResult?.buildRunId ?? 'N/A'}</span></p>
                    <p>Factory connection: <span className={submitResult?.backendTriggered ? 'text-emerald-400' : 'text-amber-400'}>
                      {submitResult?.backendTriggered ? 'Connected' : 'Queued (factory offline — will run when reconnected)'}
                    </span></p>
                    <p className="mt-2">{submitResult?.message ?? 'Redirecting to the Build Monitor…'}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Blueprint editor */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="blueprint-editor" className="text-sm font-medium flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Build Blueprint
              <HelpTip content="The JSON description of the app you want the factory to build. A name is required; features and tech stack are recommended." />
            </label>
            <button
              onClick={() => {
                try {
                  const parsed = JSON.parse(specContent);
                  setSpecContent(JSON.stringify(parsed, null, 2));
                  toast.success('Blueprint formatted');
                } catch {
                  toast.error('Can\u2019t format — the blueprint isn\u2019t valid JSON yet');
                }
              }}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Tidy up
            </button>
          </div>
          <textarea
            id="blueprint-editor"
            value={specContent}
            onChange={(e) => setSpecContent(e?.target?.value ?? '')}
            placeholder={'{\n  "project_name": "my-app",\n  "features": ["..."],\n  "tech_stack": { "frontend": "React" }\n}'}
            className="w-full h-[480px] bg-muted border border-border rounded-lg p-4 font-mono text-sm text-foreground resize-none focus:outline-none focus:ring-2 focus:ring-ring"
            spellCheck={false}
            aria-describedby="blueprint-hint"
          />
          <p id="blueprint-hint" className="text-xs text-muted-foreground">
            {charCount > 0 ? `${charCount} characters · auto-saved · ` : ''}
            Paste or type your blueprint here.
          </p>
        </div>
      </div>
    </div>
  );
}
