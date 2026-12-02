import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

interface ToastMsg {
  id: number;
  text: string;
  tone: 'ok' | 'error';
}
const Ctx = createContext<(text: string, tone?: 'ok' | 'error') => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const show = useCallback((text: string, tone: 'ok' | 'error' = 'ok') => {
    clearTimeout(timer.current);
    setMsg({ id: Date.now(), text, tone });
    timer.current = setTimeout(() => setMsg(null), 2800);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {msg && (
          <div key={msg.id} className={`toast toast-${msg.tone}`}>
            {msg.text}
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}
