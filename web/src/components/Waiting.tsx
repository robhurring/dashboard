import { Webhook } from "lucide-react";

/**
 * What a push-only panel shows until something arrives: centered and quiet on a faint tint that
 * shows the pane's shape, with the endpoint that fills it and the module it belongs to.
 */
export function Waiting({ id, module }: { id: string; module: string }) {
  return (
    <div data-testid="waiting" className="flex h-full min-h-0 flex-col items-center justify-center gap-[0.6em] overflow-hidden rounded-xl bg-ink/[0.04] p-[1em] text-center text-ink-muted">
      <Webhook className="size-[2.75em] shrink-0 opacity-50" strokeWidth={1.5} aria-hidden />
      <p className="text-[0.95em]">Waiting for the first push</p>
      <p className="flex max-w-full flex-wrap items-center justify-center gap-x-[0.6em] gap-y-[0.3em] text-[0.75em] opacity-75">
        <code className="max-w-full truncate rounded bg-ink/10 px-[0.5em] py-[0.15em] font-mono">POST /instances/{id}</code>
        <span>{module}</span>
      </p>
    </div>
  );
}
