import { useEffect, useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { Flag, Handshake, RotateCw } from 'lucide-react';
import type { AjedrezMove, AjedrezPlayerSecret, AjedrezPublicState } from '@salon/shared';
import type { GameViewProps } from '../types';

const PIECE_GLYPHS: Record<string, string> = {
  wp: '♙',
  wr: '♖',
  wn: '♘',
  wb: '♗',
  wq: '♕',
  wk: '♔',
  bp: '♟',
  br: '♜',
  bn: '♞',
  bb: '♝',
  bq: '♛',
  bk: '♚',
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1];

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
  const myColor: 'w' | 'b' =
    secret?.color ?? (currentUserId === publicState.blackUid ? 'b' : 'w');
  const [flipped, setFlipped] = useState(myColor === 'b');
  const [selected, setSelected] = useState<Square | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: Square; to: Square } | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setFlipped(myColor === 'b');
  }, [myColor]);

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
  const isMyTurn =
    publicState.phase === 'playing' && publicState.turnColor === myColor;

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

  const oppColor: 'w' | 'b' = myColor === 'w' ? 'b' : 'w';
  const oppUid = oppColor === 'w' ? publicState.whiteUid : publicState.blackUid;
  const oppName = room.players[oppUid]?.displayName ?? 'Rival';
  const myName = room.players[currentUserId]?.displayName ?? 'Tú';

  const topColor: 'w' | 'b' = flipped ? 'w' : 'b';
  const bottomColor: 'w' | 'b' = flipped ? 'b' : 'w';

  function playerRow(color: 'w' | 'b') {
    const uid = color === 'w' ? publicState.whiteUid : publicState.blackUid;
    const name = uid === currentUserId ? `${myName} (tú)` : room.players[uid]?.displayName ?? (color === 'w' ? 'Blancas' : 'Negras');
    const clock = color === 'w' ? whiteLiveMs : blackLiveMs;
    const active = publicState.phase === 'playing' && publicState.turnColor === color;
    return (
      <div
        className={`flex items-center justify-between rounded-xl border px-3.5 py-2 ${
          active
            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
            : 'border-[var(--border)] bg-[var(--surface-muted)]/50'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`h-3.5 w-3.5 rounded-full border shrink-0 ${
              color === 'w' ? 'bg-amber-50 border-zinc-400' : 'bg-zinc-900 border-zinc-500'
            }`}
          />
          <span className="truncate text-sm font-semibold">{name}</span>
          {active && (
            <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
              Turno
            </span>
          )}
        </div>
        {publicState.clockMode !== 'none' && (
          <span
            className={`font-mono text-sm font-extrabold tabular-nums ${
              clock !== null && clock <= 30_000 ? 'text-[var(--danger)]' : ''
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

      {playerRow(topColor)}

      {/* Tablero 8x8 */}
      <div className="mx-auto w-full max-w-[460px]">
        <div className="grid grid-cols-8 overflow-hidden rounded-2xl border-2 border-[var(--border)] shadow-lg select-none aspect-square">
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

              let bgClass = isLight
                ? 'bg-[#f0d9b5] dark:bg-[#d8c3a5]'
                : 'bg-[#b58863] dark:bg-[#8c6747]';
              if (isLastMove) {
                bgClass = isLight ? 'bg-[#cdd26a]' : 'bg-[#aaa23a]';
              }
              if (isSelected) {
                bgClass = 'bg-amber-300';
              }
              if (isChecked) {
                bgClass = 'bg-rose-500';
              }

              const glyph = piece ? PIECE_GLYPHS[`${piece.color}${piece.type}`] : null;

              return (
                <button
                  key={sq}
                  type="button"
                  onClick={() => void handleSquareClick(sq)}
                  aria-label={`Casilla ${sq}`}
                  className={`relative flex items-center justify-center transition ${bgClass}`}
                >
                  {fIdx === 0 && (
                    <span className="pointer-events-none absolute left-0.5 top-0.5 text-[9px] font-bold leading-none text-black/45">
                      {rank}
                    </span>
                  )}
                  {rIdx === 7 && (
                    <span className="pointer-events-none absolute bottom-0.5 right-0.5 text-[9px] font-bold leading-none text-black/45">
                      {file}
                    </span>
                  )}
                  {target && !target.isCapture && (
                    <span className="pointer-events-none h-3 w-3 rounded-full bg-black/25" />
                  )}
                  {target && target.isCapture && (
                    <span className="pointer-events-none absolute inset-0.5 rounded-full border-4 border-black/30" />
                  )}
                  {glyph && (
                    <span
                      className={`text-[clamp(1.65rem,7.8vw,2.75rem)] leading-none ${
                        piece!.color === 'w'
                          ? 'text-white drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.9)]'
                          : 'text-zinc-950 drop-shadow-[0_1px_0px_rgba(255,255,255,0.4)]'
                      }`}
                    >
                      {glyph}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {playerRow(bottomColor)}

      {/* Acciones */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          className="btn-secondary min-h-[42px] px-3 text-xs flex items-center gap-1.5"
        >
          <RotateCw className="h-3.5 w-3.5" />
          Girar tablero
        </button>

        {publicState.phase === 'playing' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSubmitting || drawOfferedByMe || drawOfferedToMe}
              onClick={() => void onMove({ type: 'offer_draw' })}
              className="btn-secondary min-h-[42px] px-3 text-xs flex items-center gap-1.5"
            >
              <Handshake className="h-3.5 w-3.5" />
              {drawOfferedByMe ? 'Tablas ofrecidas' : 'Ofrecer tablas'}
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
                  className="min-h-[42px] rounded-xl bg-[var(--danger)] px-3 text-xs font-bold text-white"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResign(false)}
                  className="btn-secondary min-h-[42px] px-2.5 text-xs"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setConfirmResign(true)}
                className="btn-secondary min-h-[42px] px-3 text-xs text-[var(--danger)] flex items-center gap-1.5"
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
        <section className="card-salon p-3 space-y-1.5">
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
                  className="btn-secondary text-3xl h-16 flex items-center justify-center"
                >
                  {PIECE_GLYPHS[`${myColor}${p}`]}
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
