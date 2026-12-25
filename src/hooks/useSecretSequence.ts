import { useEffect, useRef } from 'react';

interface SecretSequenceOptions {
  timeoutMs?: number;
  enabled?: boolean;
}

const MODIFIER_KEYS = new Set([
  'Shift',
  'Control',
  'Alt',
  'Meta',
  'CapsLock',
  'AltGraph',
  'Dead',
]);

const MODIFIER_CODES = new Set([
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'CapsLock',
]);

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  if (target.isContentEditable) {
    return true;
  }
  return Boolean(
    target.closest('[contenteditable="true"], [contenteditable=""]'),
  );
}

function normalizeChar(char: string): string {
  switch (char) {
    case '(':
    case '（':
      return '(';
    case '.':
    case '。':
    case '．':
      return '.';
    case ')':
    case '）':
      return ')';
    default:
      return char.toLowerCase();
  }
}

/**
 * Extracts a normalized keystroke token supporting both English half-width
 * and Chinese full-width / IME (`Process`) input for `(.)` / `（.）` / `（。）`.
 * Returns `null` for bare modifier keys that should be ignored without resetting the buffer.
 */
function resolveKeystroke(event: KeyboardEvent): string | null {
  if (MODIFIER_KEYS.has(event.key) || MODIFIER_CODES.has(event.code)) {
    return null;
  }

  if (event.key === 'Process' || event.key === 'Unidentified') {
    if (event.shiftKey && event.code === 'Digit9') return '(';
    if (
      !event.shiftKey &&
      (event.code === 'Period' || event.code === 'NumpadDecimal')
    ) {
      return '.';
    }
    if (event.shiftKey && event.code === 'Digit0') return ')';
    return event.code || '__ime__';
  }

  if (event.key.length === 1) {
    return normalizeChar(event.key);
  }

  return null;
}

/**
 * Listens for a sequential keystroke sequence (e.g. "(.)" / "（.）")
 * typed within `timeoutMs` (default 3000ms), ignoring inputs and editors.
 */
export function useSecretSequence(
  sequence: string,
  onMatch: () => void,
  options: SecretSequenceOptions = {},
): void {
  const { timeoutMs = 3000, enabled = true } = options;
  const onMatchRef = useRef(onMatch);
  onMatchRef.current = onMatch;

  useEffect(() => {
    if (!enabled || !sequence) return;

    const target = Array.from(sequence).map(normalizeChar).join('');
    let buffer: Array<{ key: string; at: number }> = [];

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.repeat) return;
      if (isEditableTarget(event.target)) return;

      const token = resolveKeystroke(event);
      if (token === null) return;

      const now = Date.now();

      buffer = buffer.filter((entry) => now - entry.at <= timeoutMs);
      buffer.push({ key: token, at: now });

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
