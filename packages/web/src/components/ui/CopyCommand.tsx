import { useEffect, useRef, useState } from 'react';
import { t } from '../../lib/i18n.js';

/** How long "Copied" stays visible after a successful copy. */
export const COPIED_FEEDBACK_MS = 1500;

/** A button that copies `command` to the clipboard and says so for a moment. */
export function CopyButton({ command, className }: { command: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A pending reset must not fire after the button is gone (e.g. the drawer closed).
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  const copy = () => {
    void navigator.clipboard.writeText(command).then(
      () => {
        setCopied(true);
        // Copying again restarts the countdown instead of cutting the new "Copied" short.
        if (timer.current !== null) clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          timer.current = null;
          setCopied(false);
        }, COPIED_FEEDBACK_MS);
      },
      () => {
        // Clipboard blocked: the command is still visible and selectable.
      },
    );
  };

  return (
    <button
      type="button"
      onClick={copy}
      className={
        className ??
        'rounded-e-md px-2 py-1 font-sans text-xs text-text-muted hover:bg-surface-raised hover:text-text focus-visible:outline-2 focus-visible:outline-focus'
      }
    >
      <span aria-live="polite">{copied ? t('action.copied') : t('action.copy')}</span>
    </button>
  );
}

/** A command shown in monospace with a copy button. */
export function CopyCommand({ command }: { command: string }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-md border border-border bg-surface-sunken ps-2 font-mono text-sm">
      <code className="truncate select-all">{command}</code>
      <CopyButton command={command} />
    </span>
  );
}
