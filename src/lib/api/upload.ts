// A file as a request's body, with how far it is. fetch cannot say that, so this is XMLHttpRequest;
// errors come out as the same ApiError every other call throws.

import { ApiError, buildUrl, request, toApiError, tokenStore } from './client';
import type { ApiEnvelope } from './types';

export interface UploadOptions {
  type: string;
  /** Bytes sent so far. All of them sent is not the end: the server still has to answer. */
  onProgress: (sent: number) => void;
  signal: AbortSignal;
}

export async function uploadFile<T>(path: string, file: Blob, { type, onProgress, signal }: UploadOptions): Promise<T> {
  // A file built again since it was chosen cannot be sent; the browser would call that a lost connection.
  await file.slice(0, 1).arrayBuffer().catch(() => {
    throw new ApiError('FILE_CHANGED', 'This file has changed since you chose it. Choose it again.', 0);
  });
  // An access token lasts 15 minutes. One that ran out would be refused only after the whole file went
  // up, so a small call renews it first.
  await request('/v1/platform/me', { signal });
  signal.throwIfAborted();
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', buildUrl(path));
    xhr.setRequestHeader('accept', 'application/json');
    xhr.setRequestHeader('content-type', type);
    xhr.setRequestHeader('authorization', `Bearer ${tokenStore.access}`);
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => {
      const answer = new Response(xhr.responseText, { status: xhr.status, statusText: xhr.statusText });
      if (answer.ok) answer.json().then((body: ApiEnvelope<T>) => resolve(body.data), reject);
      else toApiError(answer).then(reject, reject);
    };
    xhr.onerror = () => reject(new ApiError('NETWORK', 'The connection was lost during the upload. Please try again.', 0));
    xhr.onabort = () => reject(new DOMException('The upload was cancelled', 'AbortError'));
    signal.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}
