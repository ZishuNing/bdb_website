import { useEffect, useRef } from 'react';

interface SecretSequenceOptions {
  timeoutMs?: number;
  enabled?: boolean;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  if (target.isContentEditable) {
    return true;
  }
  return Boolean(target.closest('[contenteditable="true"], [contenteditable=""]'));
}

/**
 * Listens for a sequential case-insensitive keystroke sequence (e.g. "bdb")
 * typed within `timeoutMs` (default 2500ms), ignoring inputs and editors.
 */
export function useSecretSequence(
  sequence: string,
  onMatch: () => void,
  options: SecretSequenceOptions = {},
): void {
  const { timeoutMs = 2500, enabled = true } = options;
  const onMatchRef = useRef(onMatch);
  onMatchRef.current = onMatch;

  useEffect(() => {
    if (!enabled || !sequence) return;

    const target = sequence.toLowerCase();
    let buffer: Array<{ key: string; at: number }> = [];

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key.length !== 1) return;
      if (isEditableTarget(event.target)) return;

      const now = Date.now();
      const key = event.key.toLowerCase();

      buffer = buffer.filter((entry) => now - entry.at <= timeoutMs);
      buffer.push({ key, at: now });

      if (buffer.length > target.length) {
        buffer = buffer.slice(buffer.length - target.length);
      }

      if (buffer.length === target.length) {
        const recent = buffer.map((entry) => entry.key).join('');
        const span = buffer[buffer.length - 1].at - buffer[0].at;
        if (recent === target && span <= timeoutMs) {
          buffer = [];
          onMatchRef.current();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [sequence, timeoutMs, enabled]);
}
