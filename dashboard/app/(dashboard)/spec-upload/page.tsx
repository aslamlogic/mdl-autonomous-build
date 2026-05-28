'use client';
import { useState, useCallback, useRef } from 'react';
import {
  Upload, FileJson, CheckCircle2, XCircle, Loader2,
  ClipboardPaste, Send, AlertTriangle, FileText, Sparkles
} from 'lucide-react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { useProject } from '@/lib/project-context';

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

export default function SpecUploadPage() {
  const [specContent, setSpecContent] = useState('');
  const [fileName, setFileName] = useState('');
  const [validationResult, setValidationResult] = useState<{
    status: 'idle' | 'valid' | 'invalid' | 'validating';
    errors: string[];
  }>({ status: 'idle', errors: [] });
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<any>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const { activeProject } = useProject();

  const validateSpec = useCallback((content: string) => {
    setValidationResult({ status: 'validating', errors: [] });
    const errors: string[] = [];
    try {
      const parsed = JSON.parse(content);
      if (!parsed?.project_name && !parsed?.app_name && !parsed?.name) {
        errors.push('Missing required field: project_name, app_name, or name');
      }
      if (typeof parsed !== 'object' || Array.isArray(parsed)) {
        errors.push('Spec must be a JSON object');
      }
    } catch (e: any) {
      errors.push(`JSON parse error: ${e?.message ?? 'Invalid JSON'}`);
    }
    setTimeout(() => {
      setValidationResult({
        status: (errors?.length ?? 0) > 0 ? 'invalid' : 'valid',
        errors,
      });
    }, 300);
  }, []);

  const handleFileRead = useCallback((file: File) => {
    setFileName(file?.name ?? 'unknown');
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e?.target?.result as string ?? '';
      setSpecContent(text);
      validateSpec(text);
    };
    reader.readAsText(file);
  }, [validateSpec]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e?.dataTransfer?.files?.[0];
    if (file) handleFileRead(file);
  }, [handleFileRead]);

  const handleSubmit = async () => {
    if (!specContent || validationResult?.status !== 'valid') return;
    setSubmitting(true);
    setSubmitResult(null);
    try {
      const res = await fetch('/api/spec-submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ specContent, fileName: fileName || 'spec.json', projectId: activeProject?.id ?? null }),
      });
      const data = await res.json();
      if (res.ok) {
        setSubmitResult(data);
        toast.success('Spec submitted successfully!');
        if (data?.buildRunId) {
          setTimeout(() => router.push('/dashboard'), 2000);
        }
      } else {
        setSubmitResult({ error: data?.error ?? 'Submission failed', validationErrors: data?.validationErrors });
        toast.error(data?.error ?? 'Submission failed');
      }
    } catch (error: any) {
      setSubmitResult({ error: error?.message ?? 'Network error' });
      toast.error('Failed to submit spec');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold tracking-tight">Spec Upload</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Upload a USS JSON specification to trigger an autonomous build via the FIS Nexus Gateway
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Upload Area */}
        <div className="space-y-4">
          {/* Drop Zone */}
          <div
            onDrop={handleDrop}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onClick={() => fileInputRef?.current?.click?.()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
              isDragging
                ? 'border-primary bg-primary/5'
                : 'border-border hover:border-primary/50 hover:bg-muted/50'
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
            <p className="font-medium text-sm">Drop USS JSON spec here</p>
            <p className="text-xs text-muted-foreground mt-1">or click to browse · .json / .txt supported</p>
            {fileName && (
              <div className="flex items-center justify-center gap-2 mt-3 text-sm text-primary">
                <FileJson className="w-4 h-4" />
                <span>{fileName}</span>
              </div>
            )}
          </div>

          {/* Load sample */}
          <button
            onClick={() => {
              setSpecContent(SAMPLE_SPEC);
              setFileName('sample-uss-spec.json');
              validateSpec(SAMPLE_SPEC);
            }}
            className="flex items-center gap-2 text-xs text-muted-foreground hover:text-primary transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Load sample USS spec for testing
          </button>

          {/* Validation Status */}
          {validationResult?.status !== 'idle' && (
            <div className={`rounded-lg p-4 border ${
              validationResult?.status === 'valid'
                ? 'border-green-500/30 bg-green-500/5'
                : validationResult?.status === 'invalid'
                  ? 'border-red-500/30 bg-red-500/5'
                  : 'border-border bg-muted/50'
            }`}>
              <div className="flex items-center gap-2 mb-1">
                {validationResult?.status === 'validating' && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
                {validationResult?.status === 'valid' && <CheckCircle2 className="w-4 h-4 text-green-400" />}
                {validationResult?.status === 'invalid' && <XCircle className="w-4 h-4 text-red-400" />}
                <span className="text-sm font-medium">
                  {validationResult?.status === 'validating' ? 'Validating...' : validationResult?.status === 'valid' ? 'Schema Valid' : 'Schema Invalid'}
                </span>
              </div>
              {(validationResult?.errors?.length ?? 0) > 0 && (
                <ul className="mt-2 space-y-1">
                  {validationResult?.errors?.map?.((err: string, i: number) => (
                    <li key={i} className="text-xs text-red-400 flex items-start gap-1.5">
                      <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                      {err}
                    </li>
                  )) ?? []}
                </ul>
              )}
            </div>
          )}

          {/* Submit Button */}
          <button
            onClick={handleSubmit}
            disabled={submitting || validationResult?.status !== 'valid'}
            className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground font-medium rounded-lg py-3 hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {submitting ? 'Submitting to Factory...' : 'Execute Build'}
          </button>

          {/* Submit Result */}
          {submitResult && (
            <div className={`rounded-lg p-4 border ${
              submitResult?.error ? 'border-red-500/30 bg-red-500/5' : 'border-green-500/30 bg-green-500/5'
            }`}>
              {submitResult?.error ? (
                <div className="text-sm text-red-400">
                  <p className="font-medium">Submission Error</p>
                  <p className="text-xs mt-1">{submitResult?.error}</p>
                </div>
              ) : (
                <div className="text-sm">
                  <p className="font-medium text-green-400 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    Build Triggered
                  </p>
                  <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                    <p>Build ID: <span className="font-mono text-foreground">{submitResult?.buildRunId ?? 'N/A'}</span></p>
                    <p>Backend: <span className={submitResult?.backendTriggered ? 'text-green-400' : 'text-amber-400'}>
                      {submitResult?.backendTriggered ? 'Connected' : 'Queued (offline)'}
                    </span></p>
                    <p className="mt-2">{submitResult?.message ?? ''}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: JSON Editor */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium flex items-center gap-2">
              <FileText className="w-4 h-4" />
              USS Specification JSON
            </label>
            <button
              onClick={() => {
                try {
                  const parsed = JSON.parse(specContent);
                  const formatted = JSON.stringify(parsed, null, 2);
                  setSpecContent(formatted);
                } catch { /* ignore */ }
              }}
              className="text-xs text-muted-foreground hover:text-primary transition-colors"
            >
              Format JSON
            </button>
          </div>
          <textarea
            value={specContent}
            onChange={(e) => {
              setSpecContent(e?.target?.value ?? '');
              if ((e?.target?.value?.length ?? 0) > 2) {
                validateSpec(e?.target?.value ?? '');
              } else {
                setValidationResult({ status: 'idle', errors: [] });
              }
            }}
            placeholder={'{\n  "project_name": "my-app",\n  "features": [...]\n}'}
            className="w-full h-[500px] bg-muted border border-border rounded-lg p-4 font-mono text-sm text-foreground resize-none focus:outline-none focus:ring-2 focus:ring-ring"
            spellCheck={false}
          />
          <p className="text-xs text-muted-foreground">
            {specContent ? `${specContent?.length ?? 0} characters · ` : ''}
            Paste or type USS JSON specification directly
          </p>
        </div>
      </div>
    </div>
  );
}
