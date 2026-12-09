import { toast } from 'sonner';

/** Copy `text`, and say so; when the browser refuses, ask the admin to copy it by hand. */
export async function copyText(text: string, what: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error(`Could not copy the ${what.toLowerCase()}. Select it and copy it instead.`);
  }
}
