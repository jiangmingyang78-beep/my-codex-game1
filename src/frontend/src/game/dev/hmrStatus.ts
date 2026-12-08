import { toast } from "../ui/toastBridge";

type ReloadStatus = { ok: boolean; file: string; detail: string };

let status: ReloadStatus | null = null;
const listeners = new Set<() => void>();

export function getReloadStatus() {
  return status;
}

export function subscribeReloadStatus(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function reportReload(file: string, error?: unknown) {
  const detail =
    error instanceof Error
      ? (error.stack ?? error.message)
      : error === undefined
        ? ""
        : String(error);
  status = { ok: error === undefined, file, detail };
  if (status.ok) toast.show(`Hot reloaded ${file}`, "good");
  else toast.error(`Reload rejected: ${file}`, "dev:hmr-error");
  for (const listener of listeners) listener();
}
