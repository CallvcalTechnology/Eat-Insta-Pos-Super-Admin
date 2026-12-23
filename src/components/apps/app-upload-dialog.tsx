'use client';

/**
 * Send an app file (APK) to the website (pos-backend D78). The server reads from the file which app
 * and version it is, so there is nothing to fill in. A file that is refused says why, here.
 */

import * as React from 'react';
import { FileUp } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import type { AppUploadResult } from '@/lib/api/types';
import { fileProblem } from '@/lib/app-releases';
import { describeError } from '@/lib/describe-error';
import { fileSize } from '@/lib/format';
import { useUploadAppRelease } from '@/lib/hooks/app-releases';
import { cn } from '@/lib/utils';

export function AppUploadDialog({ onDone, onClose }: { onDone: (result: AppUploadResult) => void; onClose: () => void }) {
  const upload = useUploadAppRelease();
  const [file, setFile] = React.useState<File | null>(null);
  const [problem, setProblem] = React.useState<string>();
  const [sent, setSent] = React.useState(0);
  const [over, setOver] = React.useState(false);
  const running = React.useRef<AbortController | null>(null);
  // Cancel, but also Back or a jump to another page.
  React.useEffect(
    () => () => {
      if (!running.current) return;
      running.current.abort();
      toast('The upload was stopped');
    },
    [],
  );
  // Closing or reloading the tab would lose the upload: the browser asks first.
  React.useEffect(() => {
    if (!upload.isPending) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [upload.isPending]);
  // With every byte sent the server finishes on its own, and nothing here can stop it.
  const checking = upload.isPending && file !== null && sent >= file.size;

  const choose = React.useCallback(
    (next: File | undefined) => {
      if (!next || upload.isPending) return;
      const wrong = fileProblem(next);
      setFile(wrong ? null : next);
      setProblem(wrong ?? undefined);
    },
    [upload.isPending],
  );
  // Anywhere on the page: the browser opens a file that is dropped beside the box in a new tab.
  React.useEffect(() => {
    const drag = (e: DragEvent) => {
      e.preventDefault();
      setOver(e.type === 'dragover' && !upload.isPending);
      if (e.type === 'drop') choose(e.dataTransfer?.files[0]);
    };
    const events = ['dragover', 'dragleave', 'drop'] as const;
    for (const name of events) document.addEventListener(name, drag);
    return () => {
      for (const name of events) document.removeEventListener(name, drag);
    };
  }, [choose, upload.isPending]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!file || upload.isPending) return;
    running.current = new AbortController();
    setProblem(undefined);
    setSent(0);
    upload.mutate(
      { file, onProgress: setSent, signal: running.current.signal },
      {
        onSuccess: onDone,
        onError: (err) => setProblem(describeError(err, 'The upload did not finish. Please try again.')),
        onSettled: () => {
          running.current = null;
        },
      },
    );
  }

  return (
    // A click beside the window must not throw away minutes of uploading: only Cancel stops it.
    <Dialog open onOpenChange={(o) => !o && !upload.isPending && onClose()}>
      <DialogContent
        size="md"
        eyebrow="App downloads"
        title="Upload APK"
        showClose={!upload.isPending}
        footer={
          <>
            <Button onClick={onClose} disabled={checking}>
              {upload.isPending ? 'Cancel upload' : 'Cancel'}
            </Button>
            <Button type="submit" form="app-upload-form" variant="primary" disabled={!file} loading={upload.isPending}>
              Upload
            </Button>
          </>
        }
      >
        <form id="app-upload-form" onSubmit={submit} noValidate className="space-y-4">
          {/* Read out as it changes: the file that was chosen, and why one was refused. */}
          <div aria-live="polite">
            <Field
              label="App file"
              htmlFor="app-file"
              required
              error={problem}
              hint="The signed release build, up to 250 MB. Its app and version are read from the file. The last five files are kept to go back to."
            >
              <label
                htmlFor="app-file"
                className={cn(
                  'flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[14px] border border-dashed border-border px-4 py-5 text-center transition-colors hover:bg-surface-muted has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--ring)]',
                  over && 'border-primary bg-primary-soft',
                  upload.isPending && 'pointer-events-none opacity-60',
                )}
              >
                <FileUp className="size-5 text-primary" />
                <span className="max-w-full truncate text-[13px] font-semibold text-fg">{file ? file.name : 'Choose the APK, or drop it here'}</span>
                {file ? <span className="tabular text-[12px] text-fg-muted">{fileSize(file.size)}</span> : null}
                <input
                  id="app-file"
                  type="file"
                  accept=".apk,application/vnd.android.package-archive"
                  className="sr-only"
                  disabled={upload.isPending}
                  // The same file can be chosen again, after building it again.
                  onClick={(e) => {
                    e.currentTarget.value = '';
                  }}
                  onChange={(e) => choose(e.target.files?.[0])}
                />
              </label>
            </Field>
          </div>
          {/* The progress takes the place of the note, and the window keeps its height. */}
          <div className="grid">
            <p
              className={cn(
                'col-start-1 row-start-1 rounded-[10px] border border-border bg-surface-muted px-3 py-2 text-[12.5px] text-fg-muted',
                upload.isPending && 'invisible',
              )}
            >
              If the app is on Google Play, use Play Console → App bundle explorer → Downloads → Signed, universal APK. It has the Play Store&apos;s
              signature, so a phone can update from either.
            </p>
            {upload.isPending && file ? <UploadProgress sent={sent} total={file.size} /> : null}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function UploadProgress({ sent, total }: { sent: number; total: number }) {
  const percent = Math.min(100, Math.floor((sent / total) * 100));
  const done = sent >= total;
  // The Upload button that had the focus is off now; from here the next Tab is Cancel, not the page behind.
  const bar = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => bar.current?.focus(), []);
  return (
    <div className="col-start-1 row-start-1 space-y-1.5 self-center">
      <div
        ref={bar}
        tabIndex={-1}
        role="progressbar"
        aria-label="Upload"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 overflow-hidden rounded-full bg-surface-sunken outline-none"
      >
        <div className={cn('h-full rounded-full bg-primary transition-[width] duration-200', done && 'animate-pulse')} style={{ width: `${percent}%` }} />
      </div>
      <p className="tabular text-[12.5px] text-fg-muted">
        {done ? 'Checking the file…' : `${percent}% · ${fileSize(sent)} of ${fileSize(total)}`}
      </p>
    </div>
  );
}
