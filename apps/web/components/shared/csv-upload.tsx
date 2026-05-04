'use client';

import { useState, useRef } from 'react';
import { toast } from 'sonner';
import { Upload, FileText, CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';

interface CsvUploadProps {
  workspaceId: string;
  accountId: string;
  currency?: string;
  onSuccess?: (result: { imported: number; date_from: string | null; date_to: string | null }) => void;
}

type UploadState = 'idle' | 'uploading' | 'done' | 'error';

export function CsvUpload({ workspaceId, accountId, currency = 'USD', onSuccess }: CsvUploadProps) {
  const [state, setState] = useState<UploadState>('idle');
  const [progress, setProgress] = useState(0);
  const [fileName, setFileName] = useState<string | null>(null);
  const [summary, setSummary] = useState<{ imported: number; skipped: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    if (!file.name.endsWith('.csv') && file.type !== 'text/csv') {
      toast.error('Please upload a CSV file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File is too large (max 10 MB).');
      return;
    }

    setFileName(file.name);
    setState('uploading');
    setProgress(20);

    const form = new FormData();
    form.append('file', file);
    form.append('workspace_id', workspaceId);
    form.append('account_id', accountId);
    form.append('currency', currency);

    try {
      setProgress(50);
      const res = await fetch('/api/upload/csv', { method: 'POST', body: form });
      setProgress(90);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error ?? 'Upload failed');
      }

      setProgress(100);
      setState('done');
      setSummary({ imported: data.imported, skipped: data.skipped });
      toast.success(`Imported ${data.imported} transactions`);
      onSuccess?.({ imported: data.imported, date_from: data.date_from, date_to: data.date_to });
    } catch (err: unknown) {
      setState('error');
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  function reset() {
    setState('idle');
    setProgress(0);
    setFileName(null);
    setSummary(null);
    if (inputRef.current) inputRef.current.value = '';
  }

  return (
    <div>
      {state === 'idle' && (
        <div
          className="flex flex-col items-center gap-3 rounded-lg border-2 border-dashed border-muted-foreground/25 p-8 text-center transition-colors hover:border-muted-foreground/50"
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
        >
          <Upload className="h-8 w-8 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium">Drop your bank CSV here</p>
            <p className="text-xs text-muted-foreground mt-1">
              Supports most bank export formats • Max 10 MB
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
            Browse file
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFile(file);
            }}
          />
        </div>
      )}

      {state === 'uploading' && (
        <div className="flex flex-col gap-3 rounded-lg border p-6">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm">{fileName}</span>
          </div>
          <Progress value={progress} />
          <p className="text-xs text-muted-foreground">Parsing transactions…</p>
        </div>
      )}

      {state === 'done' && summary && (
        <div className="flex flex-col gap-2 rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30 p-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span className="text-sm font-medium text-emerald-800 dark:text-emerald-300">
              Import complete
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {summary.imported} transactions imported • {summary.skipped} skipped
          </p>
          <Button variant="outline" size="sm" className="w-fit mt-1" onClick={reset}>
            Upload another
          </Button>
        </div>
      )}

      {state === 'error' && (
        <div className="flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30 p-4">
          <div className="flex items-center gap-2">
            <XCircle className="h-4 w-4 text-red-600" />
            <span className="text-sm font-medium text-red-800 dark:text-red-300">Import failed</span>
          </div>
          <Button variant="outline" size="sm" className="w-fit mt-1" onClick={reset}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}
