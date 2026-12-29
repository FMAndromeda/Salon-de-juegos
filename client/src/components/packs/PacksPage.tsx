import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Download,
  FileJson,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  ContentPackInputSchema,
  PACK_GAME_TYPES,
  type ContentPackDoc,
  type ContentPackSummary,
  type PackGameType,
  type PasapalabraEntry,
  type TrivialQuestion,
  type WordListItem,
} from '@salon/shared';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../lib/api';
import { AppShell } from '../layout/AppShell';

type EditorMode = 'form' | 'json';

interface EditableWordItem {
  word: string;
  category: string;
  aliasesText: string;
}

const PACK_TAB_LABELS: Record<PackGameType, string> = {
  trivial: 'Trivial',
  pasapalabra: 'Pasapalabra',
  impostor: 'El Impostor',
  'quien-soy': 'Quién soy',
};

const PACK_ITEM_UNIT_LABELS: Record<PackGameType, string> = {
  trivial: 'preg.',
  pasapalabra: 'letras',
  impostor: 'pal.',
  'quien-soy': 'tarj.',
};

const TRIVIAL_EXAMPLE: { title: string; description: string; items: TrivialQuestion[] } = {
  title: 'Cine de los 90',
  description: 'Ejemplo compatible con Tablero con quesitos y Quiz rápido',
  items: [
    {
      prompt: '¿Qué película ganó el Óscar a Mejor Película en 1994?',
      options: ['Pulp Fiction', 'Forrest Gump', 'Cadena perpetua', 'Cuatro bodas y un funeral'],
      correctIndex: 1,
      category: 'Entretenimiento',
      explanation: 'Forrest Gump se llevó 6 estatuillas en la gala de 1995.',
    },
    {
      prompt: '¿Cuál es la capital de Australia?',
      options: ['Sídney', 'Melbourne', 'Canberra', 'Perth'],
      correctIndex: 2,
      category: 'Geografía',
    },
    {
      prompt: '¿Quién dirigió Parque Jurásico (1993)?',
      options: ['Steven Spielberg', 'James Cameron', 'George Lucas', 'Ridley Scott'],
      correctIndex: 0,
      category: 'Entretenimiento',
    },
  ],
};

const PASAPALABRA_EXAMPLE: { title: string; description: string; items: PasapalabraEntry[] } = {
  title: 'Rosco Express (ejemplo)',
  description: 'Añade hasta 27 letras únicas',
  items: [
    { letter: 'A', mode: 'starts_with', clue: 'Insecto que produce miel.', answer: 'Abeja' },
    { letter: 'B', mode: 'starts_with', clue: 'Embarcación que navega por el mar.', answer: 'Barco' },
    { letter: 'C', mode: 'starts_with', clue: 'Construcción donde viven personas.', answer: 'Casa' },
    { letter: 'D', mode: 'starts_with', clue: 'Cubo con caras numeradas del 1 al 6.', answer: 'Dado' },
    { letter: 'E', mode: 'starts_with', clue: 'Animal terrestre de gran tamaño con trompa.', answer: 'Elefante' },
    { letter: 'F', mode: 'starts_with', clue: 'Conjunto de llamas que desprende calor y luz.', answer: 'Fuego' },
    { letter: 'G', mode: 'starts_with', clue: 'Felino doméstico que maúlla.', answer: 'Gato' },
    { letter: 'H', mode: 'starts_with', clue: 'Agua congelada en estado sólido.', answer: 'Hielo' },
    { letter: 'I', mode: 'starts_with', clue: 'Porción de tierra rodeada de agua.', answer: 'Isla' },
    { letter: 'J', mode: 'starts_with', clue: 'Fruta o flor, o terreno con plantas.', answer: 'Jardín' },
  ],
};

const IMPOSTOR_EXAMPLE: { title: string; description: string; items: WordListItem[] } = {
  title: 'Planes del grupo',
  description: 'Palabras cotidianas y sitios que conocéis todos',
  items: [
    { word: 'Barbacoa', category: 'Planes', aliases: ['Churrasco'] },
    { word: 'Festival de música', category: 'Planes', aliases: ['Festival'] },
    { word: 'Casa rural', category: 'Escapadas' },
    { word: 'Karaoke', category: 'Ocio' },
    { word: 'Escape room', category: 'Ocio', aliases: ['Sala de escape'] },
    { word: 'Chiringuito', category: 'Verano' },
  ],
};

const QUIEN_SOY_EXAMPLE: { title: string; description: string; items: WordListItem[] } = {
  title: 'Personajes y cultura pop',
  description: 'Tarjetas divertidas para jugar por voz',
  items: [
    { word: 'Ibai Llanos', category: 'Internet', aliases: ['Ibai'] },
    { word: 'Rosalía', category: 'Música' },
    { word: 'Fernando Alonso', category: 'Deporte', aliases: ['Alonso'] },
    { word: 'Don Quijote', category: 'Literatura', aliases: ['Quijote'] },
    { word: 'Darth Vader', category: 'Cine' },
    { word: 'Pikachu', category: 'Videojuegos' },
  ],
};

function emptyTrivialQuestion(): TrivialQuestion {
  return {
    prompt: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    category: '',
    explanation: '',
  };
}

function emptyPasapalabraEntry(letter = ''): PasapalabraEntry {
  return {
    letter,
    mode: 'starts_with',
    clue: '',
    answer: '',
    aliases: [],
  };
}

function emptyWordItem(): EditableWordItem {
  return { word: '', category: '', aliasesText: '' };
}

function defaultWordItems(): EditableWordItem[] {
  return Array.from({ length: 6 }, () => emptyWordItem());
}

function toEditableWordItems(items: WordListItem[]): EditableWordItem[] {
  return items.map((w) => ({
    word: w.word,
    category: w.category ?? '',
    aliasesText: (w.aliases ?? []).join(', '),
  }));
}

function toPayloadWordItems(items: EditableWordItem[]): WordListItem[] {
  return items.map((w) => {
    const aliases = w.aliasesText
      .split(',')
      .map((a) => a.trim())
      .filter((a) => a.length > 0);
    return {
      word: w.word,
      category: w.category.trim() || undefined,
      aliases: aliases.length > 0 ? aliases : undefined,
    };
  });
}

export function PacksPage() {
  const { session, loading: authLoading } = useAuth();
  const [gameTab, setGameTab] = useState<PackGameType>('trivial');
  const [packs, setPacks] = useState<ContentPackSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Estado del editor
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editorMode, setEditorMode] = useState<EditorMode>('form');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [trivialItems, setTrivialItems] = useState<TrivialQuestion[]>([
    emptyTrivialQuestion(),
    emptyTrivialQuestion(),
    emptyTrivialQuestion(),
  ]);
  const [roscoItems, setRoscoItems] = useState<PasapalabraEntry[]>([
    emptyPasapalabraEntry('A'),
    emptyPasapalabraEntry('B'),
    emptyPasapalabraEntry('C'),
  ]);
  const [wordItems, setWordItems] = useState<EditableWordItem[]>(defaultWordItems);
  const [jsonText, setJsonText] = useState('');
  const [saving, setSaving] = useState(false);

  const loadPacks = useCallback(async (tab: PackGameType) => {
    setLoading(true);
    try {
      const res = await apiRequest<{ packs: ContentPackSummary[] }>(`/packs?gameType=${tab}`);
      setPacks(res.packs);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudieron cargar los bancos.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!session?.canAccessSalonQueries) return;
    void loadPacks(gameTab);
  }, [gameTab, loadPacks, session?.canAccessSalonQueries]);

  function resetEditor() {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setTrivialItems([emptyTrivialQuestion(), emptyTrivialQuestion(), emptyTrivialQuestion()]);
    setRoscoItems([
      emptyPasapalabraEntry('A'),
      emptyPasapalabraEntry('B'),
      emptyPasapalabraEntry('C'),
    ]);
    setWordItems(defaultWordItems());
    setJsonText('');
  }

  function handleTabChange(next: PackGameType) {
    setGameTab(next);
    setFeedback(null);
    resetEditor();
  }

  async function handleEditPack(id: string) {
    setFeedback(null);
    try {
      const { pack } = await apiRequest<{ pack: ContentPackDoc }>(`/packs/${id}`);
      setEditingId(pack.id);
      setTitle(pack.title);
      setDescription(pack.description ?? '');
      if (pack.gameType === 'trivial') {
        const items = pack.items as TrivialQuestion[];
        setTrivialItems(items);
        setJsonText(JSON.stringify({ gameType: 'trivial', title: pack.title, description: pack.description, items }, null, 2));
      } else if (pack.gameType === 'pasapalabra') {
        const items = pack.items as PasapalabraEntry[];
        setRoscoItems(items);
        setJsonText(JSON.stringify({ gameType: 'pasapalabra', title: pack.title, description: pack.description, items }, null, 2));
      } else {
        const items = pack.items as WordListItem[];
        setWordItems(toEditableWordItems(items));
        setJsonText(JSON.stringify({ gameType: pack.gameType, title: pack.title, description: pack.description, items }, null, 2));
      }
      setEditorMode('form');
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo abrir el banco.',
      });
    }
  }

  async function handleExportPack(id: string) {
    try {
      const { pack } = await apiRequest<{ pack: ContentPackDoc }>(`/packs/${id}`);
      const payload = {
        gameType: pack.gameType,
        title: pack.title,
        description: pack.description,
        items: pack.items,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${pack.title.toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'banco'}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo exportar el archivo.',
      });
    }
  }

  async function handleDeletePack(id: string, packTitle: string) {
    if (!window.confirm(`¿Eliminar definitivamente el banco «${packTitle}»?`)) return;
    setFeedback(null);
    try {
      await apiRequest(`/packs/${id}`, { method: 'DELETE' });
      if (editingId === id) resetEditor();
      setFeedback({ kind: 'ok', text: `Banco «${packTitle}» eliminado.` });
      await loadPacks(gameTab);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo eliminar el banco.',
      });
    }
  }

  function handleLoadExample() {
    if (gameTab === 'trivial') {
      setJsonText(JSON.stringify({ gameType: 'trivial', ...TRIVIAL_EXAMPLE }, null, 2));
      setTitle(TRIVIAL_EXAMPLE.title);
      setDescription(TRIVIAL_EXAMPLE.description);
      setTrivialItems(TRIVIAL_EXAMPLE.items);
    } else if (gameTab === 'pasapalabra') {
      setJsonText(JSON.stringify({ gameType: 'pasapalabra', ...PASAPALABRA_EXAMPLE }, null, 2));
      setTitle(PASAPALABRA_EXAMPLE.title);
      setDescription(PASAPALABRA_EXAMPLE.description);
      setRoscoItems(PASAPALABRA_EXAMPLE.items);
    } else {
      const example = gameTab === 'impostor' ? IMPOSTOR_EXAMPLE : QUIEN_SOY_EXAMPLE;
      setJsonText(JSON.stringify({ gameType: gameTab, ...example }, null, 2));
      setTitle(example.title);
      setDescription(example.description);
      setWordItems(toEditableWordItems(example.items));
    }
    setFeedback(null);
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setJsonText(content);
      setEditorMode('json');
      setFeedback(null);
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    let candidate: unknown;
    if (editorMode === 'json') {
      try {
        const parsed = JSON.parse(jsonText) as Record<string, unknown>;
        candidate = { ...parsed, gameType: parsed.gameType ?? gameTab };
      } catch {
        setFeedback({ kind: 'err', text: 'El texto JSON tiene un error de sintaxis.' });
        return;
      }
    } else if (gameTab === 'trivial') {
      candidate = {
        gameType: 'trivial',
        title,
        description,
        items: trivialItems.map((q) => ({
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.correctIndex,
          category: q.category?.trim() || undefined,
          explanation: q.explanation?.trim() || undefined,
        })),
      };
    } else if (gameTab === 'pasapalabra') {
      candidate = {
        gameType: 'pasapalabra',
        title,
        description,
        items: roscoItems.map((item) => ({
          letter: item.letter.toUpperCase(),
          mode: item.mode,
          clue: item.clue,
          answer: item.answer,
          aliases: item.aliases?.filter((a) => a.trim().length > 0),
        })),
      };
    } else {
      candidate = {
        gameType: gameTab,
        title,
        description,
        items: toPayloadWordItems(wordItems),
      };
    }

    const validation = ContentPackInputSchema.safeParse(candidate);
    if (!validation.success) {
      const firstIssue = validation.error.issues[0];
      setFeedback({
        kind: 'err',
        text: firstIssue
          ? `${firstIssue.path.join('.') || 'Banco'}: ${firstIssue.message}`
          : 'Revisa los campos del banco antes de guardar.',
      });
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await apiRequest(`/packs/${editingId}`, { method: 'PUT', body: validation.data });
        setFeedback({ kind: 'ok', text: 'Banco actualizado correctamente.' });
      } else {
        await apiRequest('/packs', { method: 'POST', body: validation.data });
        setFeedback({ kind: 'ok', text: 'Banco creado y listo para tus salas.' });
      }
      resetEditor();
      if (validation.data.gameType !== gameTab) {
        setGameTab(validation.data.gameType);
      } else {
        await loadPacks(validation.data.gameType);
      }
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'No se pudo guardar el banco.',
      });
    } finally {
      setSaving(false);
    }
  }

  if (authLoading) {
    return (
      <AppShell>
        <div className="py-12 text-center text-sm text-[var(--text-muted)]">Cargando...</div>
      </AppShell>
    );
  }

  if (!session?.canAccessSalonQueries) {
    return (
      <AppShell>
        <div className="mx-auto max-w-md py-12 text-center card-salon p-6 space-y-3">
          <h1 className="font-display text-2xl font-bold">Acceso restringido</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Inicia sesión con Google y desbloquea el salón para crear o importar bancos de preguntas.
          </p>
          <Link to="/" className="btn-primary inline-flex w-full items-center justify-center">
            Volver al salón
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver al salón
            </Link>
            <h1 className="font-display text-3xl font-bold tracking-tight">Bancos personalizados</h1>
            <p className="text-sm text-[var(--text-muted)]">
              Crea mazos para Trivial, Pasapalabra, El Impostor y Quién soy, o impórtalos en JSON para jugar con tu grupo.
            </p>
          </div>
        </div>

        {/* Selector de juego */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PACK_GAME_TYPES.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => handleTabChange(tab)}
              className={`min-h-[48px] rounded-xl border text-sm font-semibold transition ${
                gameTab === tab
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--text)]'
              }`}
            >
              {PACK_TAB_LABELS[tab]}
            </button>
          ))}
        </div>

        {feedback && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm font-medium ${
              feedback.kind === 'ok'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Lista de bancos existentes */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Bancos guardados ({packs.length})
          </h2>
          {loading ? (
            <div className="card-salon p-4 text-sm text-[var(--text-muted)]">Cargando bancos...</div>
          ) : packs.length === 0 ? (
            <div className="card-salon p-4 text-sm text-[var(--text-muted)]">
              Todavía no hay bancos personalizados para {PACK_TAB_LABELS[gameTab]}.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {packs.map((pack) => {
                const canModify = pack.authorUid === session.uid || session.role === 'admin';
                return (
                  <div key={pack.id} className="card-salon p-4 space-y-3">
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-lg font-semibold leading-tight">
                          {pack.title}
                        </h3>
                        <span className="shrink-0 rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-medium text-[var(--text-muted)]">
                          {pack.itemCount} {PACK_ITEM_UNIT_LABELS[gameTab]}
                        </span>
                      </div>
                      {pack.description && (
                        <p className="text-xs text-[var(--text-muted)]">{pack.description}</p>
                      )}
                      <p className="text-[11px] text-[var(--text-muted)]">Por {pack.authorName}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleExportPack(pack.id)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-xs font-semibold hover:brightness-110"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Exportar
                      </button>
                      {canModify && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleEditPack(pack.id)}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3 text-xs font-semibold hover:brightness-110"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePack(pack.id, pack.title)}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 text-xs font-semibold text-[var(--danger)] hover:brightness-110"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Eliminar
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Editor / Importador */}
        <section className="card-salon p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-semibold">
              {editingId ? 'Editar banco' : 'Nuevo banco'}
            </h2>
            <div className="flex items-center gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={resetEditor}
                  className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold"
                >
                  Cancelar edición
                </button>
              )}
              <button
                type="button"
                onClick={handleLoadExample}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-semibold"
              >
                <FileJson className="h-3.5 w-3.5" />
                Cargar ejemplo
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setEditorMode('form')}
              className={`min-h-[44px] rounded-xl border text-xs font-semibold ${
                editorMode === 'form'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface-muted)]/50'
              }`}
            >
              Editor visual
            </button>
            <button
              type="button"
              onClick={() => setEditorMode('json')}
              className={`min-h-[44px] rounded-xl border text-xs font-semibold ${
                editorMode === 'json'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface-muted)]/50'
              }`}
            >
              Importar JSON
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            {editorMode === 'json' ? (
              <div className="space-y-3">
                <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)]/40 px-4 text-xs font-semibold">
                  <Upload className="h-4 w-4 text-[var(--accent)]" />
                  Subir archivo .json
                  <input type="file" accept=".json,application/json" onChange={handleFileUpload} className="sr-only" />
                </label>
                <textarea
                  rows={12}
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  placeholder='Pega aquí el JSON del banco (puedes pulsar "Cargar ejemplo" para ver el formato)...'
                  className="input-salon w-full py-3 font-mono text-xs leading-relaxed"
                />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Título del banco"
                    maxLength={80}
                    className="input-salon w-full"
                  />
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Descripción breve (opcional)"
                    maxLength={240}
                    className="input-salon w-full"
                  />
                </div>

                {gameTab === 'trivial' ? (
                  <div className="space-y-3">
                    {trivialItems.map((q, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[var(--accent)]">
                            Pregunta {idx + 1}
                          </span>
                          {trivialItems.length > 3 && (
                            <button
                              type="button"
                              onClick={() =>
                                setTrivialItems((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-xs text-[var(--danger)] hover:underline"
                            >
                              Quitar
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={q.prompt}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTrivialItems((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, prompt: val } : item))
                            );
                          }}
                          placeholder="Enunciado de la pregunta"
                          className="input-salon w-full text-sm"
                        />
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {([0, 1, 2, 3] as const).map((optIdx) => (
                            <div key={optIdx} className="flex items-center gap-2">
                              <input
                                type="radio"
                                name={`correct-${idx}`}
                                checked={q.correctIndex === optIdx}
                                onChange={() =>
                                  setTrivialItems((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, correctIndex: optIdx } : item
                                    )
                                  )
                                }
                                title="Marcar como respuesta correcta"
                                className="h-4 w-4 accent-emerald-600 shrink-0"
                              />
                              <input
                                type="text"
                                value={q.options[optIdx]}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setTrivialItems((prev) =>
                                    prev.map((item, i) => {
                                      if (i !== idx) return item;
                                      const nextOpts: [string, string, string, string] = [
                                        ...item.options,
                                      ];
                                      nextOpts[optIdx] = val;
                                      return { ...item, options: nextOpts };
                                    })
                                  );
                                }}
                                placeholder={`Opción ${optIdx + 1}`}
                                className="input-salon flex-1 min-w-0 text-sm"
                              />
                            </div>
                          ))}
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            value={q.category ?? ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setTrivialItems((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, category: val } : item))
                              );
                            }}
                            placeholder="Categoría (opcional)"
                            className="input-salon w-full text-xs"
                          />
                          <input
                            type="text"
                            value={q.explanation ?? ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setTrivialItems((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, explanation: val } : item
                                )
                              );
                            }}
                            placeholder="Explicación breve (opcional)"
                            className="input-salon w-full text-xs"
                          />
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      disabled={trivialItems.length >= 50}
                      onClick={() => setTrivialItems((prev) => [...prev, emptyTrivialQuestion()])}
                      className="btn-secondary w-full flex items-center justify-center gap-1.5 text-sm"
                    >
                      <Plus className="h-4 w-4" />
                      Añadir pregunta
                    </button>
                  </div>
                ) : gameTab === 'pasapalabra' ? (
                  <div className="space-y-2.5">
                    <p className="text-xs text-[var(--text-muted)]">
                      Añade entre 10 y 27 letras sin repetir (puedes importar un rosco completo en JSON).
                    </p>
                    {roscoItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            maxLength={1}
                            value={item.letter}
                            onChange={(e) => {
                              const val = e.target.value.toUpperCase();
                              setRoscoItems((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, letter: val } : r))
                              );
                            }}
                            placeholder="A"
                            className="input-salon w-14 text-center font-mono font-bold uppercase"
                          />
                          <select
                            value={item.mode}
                            onChange={(e) => {
                              const val = e.target.value as 'starts_with' | 'contains';
                              setRoscoItems((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, mode: val } : r))
                              );
                            }}
                            className="input-salon text-xs"
                          >
                            <option value="starts_with">Empieza por</option>
                            <option value="contains">Contiene la</option>
                          </select>
                          <input
                            type="text"
                            value={item.answer}
                            onChange={(e) => {
                              const val = e.target.value;
                              setRoscoItems((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, answer: val } : r))
                              );
                            }}
                            placeholder="Respuesta"
                            className="input-salon flex-1 min-w-[120px] text-sm"
                          />
                          {roscoItems.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setRoscoItems((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-xs text-[var(--danger)] hover:underline px-1"
                            >
                              Quitar
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={item.clue}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRoscoItems((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, clue: val } : r))
                            );
                          }}
                          placeholder="Definición o pista"
                          className="input-salon w-full text-sm"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      disabled={roscoItems.length >= 27}
                      onClick={() => setRoscoItems((prev) => [...prev, emptyPasapalabraEntry()])}
                      className="btn-secondary w-full flex items-center justify-center gap-1.5 text-sm"
                    >
                      <Plus className="h-4 w-4" />
                      Añadir letra
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs text-[var(--text-muted)]">
                      Añade entre 6 y 100 {gameTab === 'impostor' ? 'palabras' : 'tarjetas'}. Puedes indicar categoría y sinónimos separados por comas.
                    </p>
                    {wordItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[var(--accent)]">
                            {gameTab === 'impostor' ? `Palabra ${idx + 1}` : `Tarjeta ${idx + 1}`}
                          </span>
                          {wordItems.length > 6 && (
                            <button
                              type="button"
                              onClick={() =>
                                setWordItems((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="text-xs text-[var(--danger)] hover:underline"
                            >
                              Quitar
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            value={item.word}
                            onChange={(e) => {
                              const val = e.target.value;
                              setWordItems((prev) =>
                                prev.map((w, i) => (i === idx ? { ...w, word: val } : w))
                              );
                            }}
                            placeholder={
                              gameTab === 'impostor'
                                ? 'Palabra secreta'
                                : 'Personaje, objeto o cifra'
                            }
                            maxLength={60}
                            className="input-salon w-full text-sm"
                          />
                          <input
                            type="text"
                            value={item.category}
                            onChange={(e) => {
                              const val = e.target.value;
                              setWordItems((prev) =>
                                prev.map((w, i) => (i === idx ? { ...w, category: val } : w))
                              );
                            }}
                            placeholder="Categoría (opcional)"
                            maxLength={40}
                            className="input-salon w-full text-xs"
                          />
                        </div>
                        <input
                          type="text"
                          value={item.aliasesText}
                          onChange={(e) => {
                            const val = e.target.value;
                            setWordItems((prev) =>
                              prev.map((w, i) => (i === idx ? { ...w, aliasesText: val } : w))
                            );
                          }}
                          placeholder="Alias o respuestas equivalentes separadas por comas (opcional)"
                          className="input-salon w-full text-xs"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      disabled={wordItems.length >= 100}
                      onClick={() => setWordItems((prev) => [...prev, emptyWordItem()])}
                      className="btn-secondary w-full flex items-center justify-center gap-1.5 text-sm"
                    >
                      <Plus className="h-4 w-4" />
                      {gameTab === 'impostor' ? 'Añadir palabra' : 'Añadir tarjeta'}
                    </button>
                  </div>
                )}
              </div>
            )}

            <button type="submit" disabled={saving} className="btn-primary w-full">
              {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear banco'}
            </button>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
