import { Sparkles, Zap } from 'lucide-react';

export interface XpToastData {
  id: number;
  amount: number;
  reason: string;
}

export function XpToast({ toast }: { toast: XpToastData | null }) {
  if (!toast) return null;

  return (
    <div
      key={toast.id}
      role="status"
      aria-live="polite"
      className="animate-xp-pop pointer-events-none fixed left-1/2 top-4 z-[60] flex items-center gap-2 rounded-2xl border-2 border-[#D9A400] bg-[#FFC800] px-5 py-2.5 text-sm font-black text-[#3D2800] shadow-xl"
    >
      {toast.amount >= 50 ? (
        <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <Zap className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      {toast.amount > 0 && (
        <>
          <span className="font-mono">+{toast.amount} XP</span>
          <span className="opacity-70">·</span>
        </>
      )}
      <span className="whitespace-nowrap">{toast.reason}</span>
    </div>
  );
}
