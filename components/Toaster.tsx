'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { feedback } from '@/lib/feedback';

type Toast = { id: number; text: string; tone?: 'ok' | 'celebrate' | 'error'; undoLabel?: string; onUndo?: () => Promise<void> | void; ms?: number };
const Ctx = createContext<(t: Omit<Toast, 'id'>) => void>(() => {});
export const useToast = () => useContext(Ctx);

// One toast at a time, above the bottom bar; an Undo button when the action can be reversed.
export default function Toaster({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((t: Omit<Toast, 'id'>) => {
    if (timer.current) clearTimeout(timer.current);
    setBusy(false);
    setToast({ ...t, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    timer.current = setTimeout(() => setToast(null), toast.ms ?? (toast.onUndo ? 6000 : 3200));
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [toast]);

  return (
    <Ctx.Provider value={show}>
      {children}
      <div className="toast-host" aria-live="polite">
        {toast && (
          <div key={toast.id} className={`toast2 ${toast.tone ?? 'ok'}`}>
            <span className="toast2-ic" aria-hidden="true">{toast.tone === 'celebrate' ? '★' : toast.tone === 'error' ? '!' : '✓'}</span>
            <span className="toast2-text">{toast.text}</span>
            {toast.onUndo && (
              <button type="button" disabled={busy} onClick={async () => {
                setBusy(true);
                await toast.onUndo!();
                feedback('undo');
                setToast(null);
              }}>{toast.undoLabel ?? 'Undo'}</button>
            )}
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}
