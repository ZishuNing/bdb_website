import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, login, type StorageMode } from '../lib/api';

export interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthenticated: (mode: StorageMode) => void;
}

export function AuthModal({
  isOpen,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPassword('');
    setError(null);
    setSubmitting(false);

    const raf = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!password.trim() || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      const result = await login(password);
      setPassword('');
      onAuthenticated(result.mode);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError(err.message || '401 Unauthorized');
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('401 Unauthorized');
      }
      inputRef.current?.select();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="auth-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div
        className="auth-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-dialog-title"
      >
        <div className="auth-titlebar">
          <span id="auth-dialog-title">HTTP 401 // ARCHIVE ACCESS</span>
          <button
            type="button"
            className="auth-close-btn"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close authentication dialog"
          >
            [×]
          </button>
        </div>

        <form className="auth-body" onSubmit={handleSubmit}>
          <p className="auth-realm">
            Realm: <strong>bracketdotbracket</strong>
          </p>
          <label className="auth-label" htmlFor="bdb-archive-key">
            Archive Key:
          </label>
          <input
            ref={inputRef}
            id="bdb-archive-key"
            type="password"
            className="auth-input"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            disabled={submitting}
            required
          />

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <div className="auth-actions">
            <button
              type="submit"
              className="retro-btn retro-btn-primary"
              disabled={submitting || !password}
            >
              {submitting ? '[ Verifying... ]' : '[ Authenticate ]'}
            </button>
            <button
              type="button"
              className="retro-btn"
              onClick={onClose}
              disabled={submitting}
            >
              [ Cancel ]
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
