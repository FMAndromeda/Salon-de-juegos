import { useEffect, useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { Flag, Handshake, RotateCw } from 'lucide-react';
import type { AjedrezMove, AjedrezPlayerSecret, AjedrezPublicState } from '@salon/shared';
import type { GameViewProps } from '../types';
import { ChessPieceSvg, type ChessColor, type ChessPieceType } from './ChessPiecesSvg';

type ChessBoardTheme = 'wood' | 'tournament' | 'slate';

const THEME_STORAGE_KEY = 'salon_chess_theme';

interface BoardThemeMeta {
  id: ChessBoardTheme;
  label: string;
  frame: string;
  innerBorder: string;
  light: string;
  dark: string;
  lastLight: string;
  lastDark: string;
  coordOnLight: string;
  coordOnDark: string;
}

const BOARD_THEMES: Record<ChessBoardTheme, BoardThemeMeta> = {
  wood: {
    id: 'wood',
    label: 'Madera',
    frame: '#3d2817',
    innerBorder: '#d4a64a',
    light: '#f0d9b5',
    dark: '#b58863',
    lastLight: '#e8d86b',
    lastDark: '#c4a93d',
    coordOnLight: '#7c5636',
    coordOnDark: '#f5e6cf',
  },
  tournament: {
    id: 'tournament',
    label: 'Torneo',
    frame: '#1f3122',
    innerBorder: '#a3b899',
    light: '#eeeed2',
    dark: '#769656',
    lastLight: '#f6f682',
    lastDark: '#baca44',
    coordOnLight: '#4e6b35',
    coordOnDark: '#f2f2dc',
  },
  slate: {
    id: 'slate',
    label: 'Pizarra',
    frame: '#1e293b',
    innerBorder: '#94a3b8',
    light: '#e2e8f0',
    dark: '#64748b',
    lastLight: '#93c5fd',
    lastDark: '#3b82f6',
    coordOnLight: '#334155',
    coordOnDark: '#f1f5f9',
  },
};

const START_COUNTS: Record<ChessPieceType, number> = {
  p: 8,
  n: 2,
  b: 2,
  r: 2,
  q: 1,
  k: 1,
};

const PIECE_VALUES: Record<ChessPieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const DISPLAY_ORDER: ChessPieceType[] = ['q', 'r', 'b', 'n', 'p'];
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1];

function readInitialTheme(): ChessBoardTheme {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'wood' || saved === 'tournament' || saved === 'slate') return saved;
  } catch {
    // ignore storage errors
  }
  return 'wood';
}

function formatClock(ms: number | null): string {
  if (ms === null) return '∞';
  const clamped = Math.max(0, Math.floor(ms / 1000));
  if (clamped >= 3600) {
    const h = Math.floor(clamped / 3600);
    const m = Math.floor((clamped % 3600) / 60);
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function AjedrezGameView({
  room,
  publicState,
  secret,
  currentUserId,
  isSubmitting,
  onMove,
  onTick,
}: GameViewProps<AjedrezPublicState, AjedrezPlayerSecret, AjedrezMove>) {
  const myColor: ChessColor =
    secret?.color ?? (currentUserId === publicState.blackUid ? 'b' : 'w');
  const [flipped, setFlipped] = useState(myColor === 'b');
  const [boardTheme, setBoardTheme] = useState<ChessBoardTheme>(readInitialTheme);
  const [selected, setSelected] = useState<Square | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: Square; to: Square } | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setFlipped(myColor === 'b');
  }, [myColor]);

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, boardTheme);
    } catch {
      // ignore storage errors
    }
  }, [boardTheme]);

  useEffect(() => {
    if (publicState.phase !== 'playing' || publicState.clockMode === 'none') return;
    const id = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      if (publicState.deadlineAtMs !== null && t >= publicState.deadlineAtMs && onTick) {
        void onTick();
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [publicState.phase, publicState.clockMode, publicState.deadlineAtMs, onTick]);

  const chess = useMemo(() => new Chess(publicState.fen), [publicState.fen]);
  const theme = BOARD_THEMES[boardTheme];
  const isMyTurn =
    publicState.phase === 'playing' && publicState.turnColor === myColor;

  const material = useMemo(() => {
    const alive: Record<ChessColor, Record<ChessPieceType, number>> = {
      w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
      b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
    };
    const grid = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = grid[r]![c];
        if (piece) alive[piece.color][piece.type]++;
      }
    }

    const capturedByWhite: ChessPieceType[] = [];
    const capturedByBlack: ChessPieceType[] = [];
    let whiteVal = 0;
    let blackVal = 0;

    for (const t of DISPLAY_ORDER) {
      const lostBlack = Math.max(0, START_COUNTS[t] - alive.b[t]);
      for (let i = 0; i < lostBlack; i++) capturedByWhite.push(t);
      const lostWhite = Math.max(0, START_COUNTS[t] - alive.w[t]);
      for (let i = 0; i < lostWhite; i++) capturedByBlack.push(t);

      whiteVal += alive.w[t] * PIECE_VALUES[t];
      blackVal += alive.b[t] * PIECE_VALUES[t];
    }

    return {
      capturedBy: { w: capturedByWhite, b: capturedByBlack },
      advantage: { w: whiteVal - blackVal, b: blackVal - whiteVal },
    };
  }, [chess]);

  const legalTargets = useMemo(() => {
    if (!selected || !isMyTurn) return new Map<string, { isCapture: boolean; isPromo: boolean }>();
    const moves = chess.moves({ square: selected, verbose: true });
    const map = new Map<string, { isCapture: boolean; isPromo: boolean }>();
    for (const m of moves) {
      map.set(m.to, { isCapture: m.isCapture() || m.isEnPassant(), isPromo: Boolean(m.promotion) });
    }
    return map;
  }, [chess, selected, isMyTurn]);

  const checkSquare = useMemo(() => {
    if (!publicState.inCheck) return null;
    const turn = chess.turn();
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r]![c];
        if (piece && piece.type === 'k' && piece.color === turn) {
          return piece.square;
        }
      }
    }
    return null;
  }, [chess, publicState.inCheck]);

  const elapsed =
    publicState.phase === 'playing' && publicState.clockMode !== 'none'
      ? Math.max(0, nowMs - publicState.turnStartedAtMs)
      : 0;
  const whiteLiveMs =
    publicState.whiteRemainingMs === null
      ? null
      : publicState.turnColor === 'w'
      ? publicState.whiteRemainingMs - elapsed
      : publicState.whiteRemainingMs;
  const blackLiveMs =
    publicState.blackRemainingMs === null
      ? null
      : publicState.turnColor === 'b'
      ? publicState.blackRemainingMs - elapsed
      : publicState.blackRemainingMs;

  const displayRanks = flipped ? [...RANKS].reverse() : RANKS;
  const displayFiles = flipped ? [...FILES].reverse() : FILES;

  const oppColor: ChessColor = myColor === 'w' ? 'b' : 'w';
  const oppUid = oppColor === 'w' ? publicState.whiteUid : publicState.blackUid;
  const oppName = room.players[oppUid]?.displayName ?? 'Rival';
  const myName = room.players[currentUserId]?.displayName ?? 'Tú';

  const topColor: ChessColor = flipped ? 'w' : 'b';
  const bottomColor: ChessColor = flipped ? 'b' : 'w';

  function playerRow(color: ChessColor) {
    const uid = color === 'w' ? publicState.whiteUid : publicState.blackUid;
    const name =
      uid === currentUserId
        ? `${myName} (tú)`
        : room.players[uid]?.displayName ?? (color === 'w' ? 'Blancas' : 'Negras');
    const clock = color === 'w' ? whiteLiveMs : blackLiveMs;
    const active = publicState.phase === 'playing' && publicState.turnColor === color;
    const inCheck = active && publicState.inCheck;
    const capturedList = material.capturedBy[color];
    const oppPieceColor: ChessColor = color === 'w' ? 'b' : 'w';
    const adv = material.advantage[color];

    return (
      <div
        className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 transition ${
          inCheck
            ? 'border-rose-500/70 bg-rose-500/10'
            : active
            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
            : 'border-[var(--border)] bg-[var(--surface-muted)]/50'
        }`}
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`h-3.5 w-3.5 rounded-full border shrink-0 shadow-sm ${
                color === 'w' ? 'bg-amber-50 border-zinc-500' : 'bg-zinc-900 border-zinc-500'
              }`}
            />
            <span className="truncate text-sm font-semibold">{name}</span>
            {inCheck ? (
              <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                ¡Jaque!
              </span>
            ) : (
              active && (
                <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                  Turno
                </span>
              )
            )}
          </div>
          {(capturedList.length > 0 || adv > 0) && (
            <div className="flex items-center flex-wrap pl-5 min-h-[16px]">
              {capturedList.map((pt, i) => (
                <ChessPieceSvg
                  key={`${pt}-${i}`}
                  color={oppPieceColor}
                  type={pt}
                  className="h-4 w-4 -ml-1 first:ml-0 opacity-90"
                />
              ))}
              {adv > 0 && (
                <span className="ml-1.5 font-mono text-[11px] font-bold text-[var(--text-muted)]">
                  +{adv}
                </span>
              )}
            </div>
          )}
        </div>
        {publicState.clockMode !== 'none' && (
          <span
            className={`font-mono text-sm font-extrabold tabular-nums shrink-0 rounded-lg px-2 py-1 ${
              clock !== null && clock <= 30_000
                ? 'bg-rose-500/15 text-[var(--danger)]'
                : 'bg-[var(--surface)]/70'
            }`}
          >
            {formatClock(clock)}
          </span>
        )}
      </div>
    );
  }

  async function handleSquareClick(sq: Square) {
    if (!isMyTurn || isSubmitting) return;

    if (selected && legalTargets.has(sq)) {
      const info = legalTargets.get(sq)!;
      if (info.isPromo) {
        setPendingPromo({ from: selected, to: sq });
        return;
      }
      const from = selected;
      setSelected(null);
      await onMove({ type: 'make_move', from, to: sq });
      return;
    }

    const piece = chess.get(sq);
    if (piece && piece.color === myColor) {
      setSelected(selected === sq ? null : sq);
    } else {
      setSelected(null);
    }
  }

  async function handlePromoChoice(piece: 'q' | 'r' | 'b' | 'n') {
    if (!pendingPromo) return;
    const { from, to } = pendingPromo;
    setPendingPromo(null);
    setSelected(null);
    await onMove({ type: 'make_move', from, to, promotion: piece });
  }

  const drawOfferedToMe = publicState.drawOfferBy === oppUid;
  const drawOfferedByMe = publicState.drawOfferBy === currentUserId;

  return (
    <div className="space-y-3">
      {drawOfferedToMe && publicState.phase === 'playing' && (
        <div className="card-salon flex flex-wrap items-center justify-between gap-2 border-[var(--accent)] bg-[var(--accent-soft)] p-3.5 text-sm">
          <span className="font-semibold">{oppName} te propone tablas.</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void onMove({ type: 'respond_draw', accept: true })}
              className="btn-primary min-h-[38px] px-3 text-xs"
            >
              Aceptar
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => void onMove({ type: 'respond_draw', accept: false })}
              className="btn-secondary min-h-[38px] px-3 text-xs"
            >
              Rechazar
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto w-full max-w-[540px] space-y-2.5">
        {playerRow(topColor)}

        {/* Marco artesanal + Tablero 8x8 */}
        <div
          className="rounded-2xl p-2 sm:p-3 shadow-2xl select-none"
          style={{
            background: theme.frame,
            boxShadow: '0 18px 36px rgba(0,0,0,0.38), inset 0 1px 0 rgba(255,255,255,0.14)',
          }}
        >
          <div
            className="grid grid-cols-8 overflow-hidden rounded-lg aspect-square"
            style={{
              boxShadow: `0 0 0 2px ${theme.innerBorder}, inset 0 2px 6px rgba(0,0,0,0.28)`,
            }}
          >
            {displayRanks.map((rank, rIdx) =>
              displayFiles.map((file, fIdx) => {
                const sq = `${file}${rank}` as Square;
                const piece = chess.get(sq);
                const isLight = (FILES.indexOf(file) + rank) % 2 === 1;
                const isSelected = selected === sq;
                const target = legalTargets.get(sq);
                const isLastMove =
                  publicState.lastMove?.from === sq || publicState.lastMove?.to === sq;
                const isChecked = checkSquare === sq;
                const isSelectable = Boolean(isMyTurn && piece && piece.color === myColor);

                let bgColor = isLight ? theme.light : theme.dark;
                if (isLastMove) {
                  bgColor = isLight ? theme.lastLight : theme.lastDark;
                }
                if (isSelected) {
                  bgColor = '#facc15';
                }

                const coordColor = isSelected
                  ? '#422006'
                  : isLight
                  ? theme.coordOnLight
                  : theme.coordOnDark;

                return (
                  <button
                    key={sq}
                    type="button"
                    onClick={() => void handleSquareClick(sq)}
                    aria-label={`Casilla ${sq}`}
                    style={{
                      background: isChecked
                        ? `radial-gradient(circle at center, #ef4444 0%, #b91c1c 62%, ${bgColor} 100%)`
                        : bgColor,
                    }}
                    className={`group relative flex items-center justify-center transition ${
                      isSelectable || target ? 'cursor-pointer' : 'cursor-default'
                    }`}
                  >
                    {fIdx === 0 && (
                      <span
                        className="pointer-events-none absolute left-[6%] top-[4%] text-[clamp(0.55rem,1.8vw,0.68rem)] font-bold leading-none"
                        style={{ color: coordColor }}
                      >
                        {rank}
                      </span>
                    )}
                    {rIdx === 7 && (
                      <span
                        className="pointer-events-none absolute bottom-[4%] right-[6%] text-[clamp(0.55rem,1.8vw,0.68rem)] font-bold leading-none"
                        style={{ color: coordColor }}
                      >
                        {file}
                      </span>
                    )}
                    {target && !target.isCapture && (
                      <span className="pointer-events-none h-[28%] w-[28%] rounded-full bg-black/28 shadow-inner" />
                    )}
                    {target && target.isCapture && (
                      <span className="pointer-events-none absolute inset-[6%] rounded-full border-[5px] border-black/32" />
                    )}
                    {piece && (
                      <span
                        className={`relative z-10 h-[86%] w-[86%] transition-transform duration-150 ${
                          isSelected
                            ? 'scale-110 -translate-y-0.5 drop-shadow-[0_6px_6px_rgba(0,0,0,0.42)]'
                            : isSelectable
                            ? 'group-hover:scale-105 drop-shadow-[0_2px_2px_rgba(0,0,0,0.35)]'
                            : 'drop-shadow-[0_2px_2px_rgba(0,0,0,0.32)]'
                        }`}
                      >
                        <ChessPieceSvg color={piece.color} type={piece.type} />
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {playerRow(bottomColor)}
      </div>

      {/* Controles y temas de tablero */}
      <div className="mx-auto w-full max-w-[540px] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="btn-secondary min-h-[40px] px-3 text-xs flex items-center gap-1.5"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Girar
          </button>

          <div
            className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-1"
            role="group"
            aria-label="Estilo del tablero"
          >
            {(Object.keys(BOARD_THEMES) as ChessBoardTheme[]).map((id) => {
              const t = BOARD_THEMES[id];
              const active = boardTheme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setBoardTheme(id)}
                  className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    active
                      ? 'bg-[var(--surface)] text-[var(--text)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-[3px] border border-black/25 shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${t.light} 50%, ${t.dark} 50%)`,
                    }}
                  />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {publicState.phase === 'playing' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSubmitting || drawOfferedByMe || drawOfferedToMe}
              onClick={() => void onMove({ type: 'offer_draw' })}
              className="btn-secondary min-h-[40px] px-3 text-xs flex items-center gap-1.5"
            >
              <Handshake className="h-3.5 w-3.5" />
              {drawOfferedByMe ? 'Tablas ofrecidas' : 'Tablas'}
            </button>
            {confirmResign ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setConfirmResign(false);
                    void onMove({ type: 'resign' });
                  }}
                  className="min-h-[40px] rounded-xl bg-[var(--danger)] px-3 text-xs font-bold text-white"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResign(false)}
                  className="btn-secondary min-h-[40px] px-2.5 text-xs"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setConfirmResign(true)}
                className="btn-secondary min-h-[40px] px-3 text-xs text-[var(--danger)] flex items-center gap-1.5"
              >
                <Flag className="h-3.5 w-3.5" />
                Rendirse
              </button>
            )}
          </div>
        )}
      </div>

      {/* Historial compacto SAN */}
      {publicState.moves.length > 0 && (
        <section className="mx-auto w-full max-w-[540px] card-salon p-3 space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Jugadas ({publicState.moves.length})
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs max-h-24 overflow-y-auto">
            {Array.from({ length: Math.ceil(publicState.moves.length / 2) }, (_, i) => {
              const wm = publicState.moves[i * 2];
              const bm = publicState.moves[i * 2 + 1];
              return (
                <span key={i} className="whitespace-nowrap">
                  <span className="text-[var(--text-muted)]">{i + 1}.</span>{' '}
                  <span className="font-semibold">{wm?.san}</span>
                  {bm ? ` ${bm.san}` : ''}
                </span>
              );
            })}
          </div>
        </section>
      )}

      {/* Modal coronación */}
      {pendingPromo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="card-salon p-5 space-y-3 text-center max-w-xs w-full">
            <h3 className="font-display text-lg font-bold">Elige pieza de coronación</h3>
            <div className="grid grid-cols-4 gap-2">
              {(['q', 'r', 'b', 'n'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => void handlePromoChoice(p)}
                  className="btn-secondary h-16 p-2 flex items-center justify-center"
                >
                  <ChessPieceSvg color={myColor} type={p} className="h-12 w-12" />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPendingPromo(null)}
              className="text-xs text-[var(--text-muted)] underline"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
