import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, NotebookPen } from 'lucide-react';

interface PersonalNotepadProps {
  storageKey: string;
}

/** Bloc de notas local en sessionStorage (nunca sale del dispositivo) */
export function PersonalNotepad({ storageKey }: PersonalNotepadProps) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(() => {
    try {
      return window.sessionStorage.getItem(storageKey) ?? '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    try {
      window.sessionStorage.setItem(storageKey, text);
    } catch {
      // ignore storage quota
    }
  }, [storageKey, text]);

  return (
    <div className="card-salon overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-[48px] w-full items-center justify-between px-4 py-2 text-sm font-semibold"
      >
        <span className="flex items-center gap-2">
          <NotebookPen className="h-4 w-4 text-[var(--accent)]" />
          Bloc de notas personal (solo tú lo ves)
        </span>
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>
      {open && (
        <div className="border-t border-[var(--border)] p-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder="Apunta tus pistas: ¿soy real? sí, ¿vivo? no..."
            className="w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-sm outline-none focus:border-[var(--accent)]"
          />
        </div>
      )}
    </div>
  );
}
