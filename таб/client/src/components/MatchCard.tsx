import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TournamentData, apiSetWinner, apiCancelResult } from '../hooks/useTournamentSocket';

interface MatchCardProps {
  match: any;
  data: TournamentData;
  isAdmin: boolean;
  placeMap: Map<number, number>;
}

export default function MatchCard({ match, data, isAdmin, placeMap }: MatchCardProps) {
  const [toast, setToast] = useState<{ message: string; type: 'error' | 'success' } | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const getParticipantName = (id: number | null): string => {
    if (!id) return match.status === 'bye' ? 'BYE' : 'TBD';
    const p = data.participants.find(p => p.id === id);
    return p ? p.name : `Игрок ${id}`;
  };

  const getParticipantSeed = (id: number | null): number | null => {
    if (!id) return null;
    const p = data.participants.find(p => p.id === id);
    return p ? p.seed : null;
  };

  const p1Name = getParticipantName(match.player1_id);
  const p2Name = getParticipantName(match.player2_id);
  const hasPlayers = !!match.player1_id && !!match.player2_id;
  const isCompleted = match.status === 'completed' || match.status === 'bye';
  const isReady = match.status === 'ready';

  // Admin can interact if match has 2 players (ready or completed — changing winner)
  const canInteract = isAdmin && hasPlayers && (isReady || isCompleted) && !pending;

  const handleSetWinner = async (winnerId: number) => {
    // If clicking the current winner, do nothing
    if (match.winner_id === winnerId) return;
    if (pending) return;
    // Защита от случайного перезаписывания уже сыгранного матча
    if (isCompleted && match.winner_id) {
      const ok = window.confirm('Матч уже сыгран. Изменить победителя? Результаты следующих раундов будут пересчитаны.');
      if (!ok) return;
    }
    setPending(true);
    try {
      await apiSetWinner(data.tournament.id, match.id, winnerId);
    } catch (err: any) {
      setToast({ message: err.message, type: 'error' });
    } finally {
      setPending(false);
    }
  };

  const handleCancel = async () => {
    try {
      await apiCancelResult(data.tournament.id, match.id);
    } catch (err: any) {
      setToast({ message: err.message, type: 'error' });
    }
  };

  const getMatchTypeLabel = (): string => {
    if (match.id === 'GF-0') return 'Гранд-финал';
    if (match.id === 'GF-1') return 'Гранд-финал (Reset)';
    return '';
  };

  const isGrandFinal = match.bracket === 'grand';
  const gfLabel = getMatchTypeLabel();
  
  // GF-1 (Grand Final Reset) only shown if at least one player is assigned
  const isGf1Active = match.id === 'GF-1' && (match.player1_id || match.player2_id);
  const showGfLabel = gfLabel && (match.id === 'GF-0' || isGf1Active);

  const p1Place = match.player1_id ? placeMap.get(match.player1_id) : undefined;
  const p2Place = match.player2_id ? placeMap.get(match.player2_id) : undefined;

  return (
    <>
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-4 left-1/2 z-50 px-4 py-2 bg-red-600 text-white rounded-lg text-sm shadow-lg"
          >
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className={`relative w-[200px] rounded-xl border overflow-hidden transition-all duration-300 group ${
        isGrandFinal
          ? 'border-yellow-500/50 bg-gradient-to-b from-yellow-500/10 to-gray-900'
          : isCompleted
          ? 'border-gray-700 bg-gray-900/90'
          : isReady
          ? 'border-brand-500/50 bg-gray-900/90 shadow-lg shadow-brand-500/10'
          : 'border-gray-800 bg-gray-900/60'
      }`}
      >
      {showGfLabel && (
        <div className="text-[10px] font-bold text-center py-1 bg-yellow-500/20 text-yellow-400 uppercase tracking-widest">
          {gfLabel}
        </div>
      )}

      <PlayerRow
        name={p1Name}
        seed={getParticipantSeed(match.player1_id)}
        isWinner={!!match.player1_id && match.winner_id === match.player1_id}
        isLoser={isCompleted && !!match.winner_id && match.winner_id !== match.player1_id && !!match.player1_id}
        canInteract={canInteract}
        onClick={() => canInteract && handleSetWinner(match.player1_id!)}
        hasPlayer={!!match.player1_id}
        place={p1Place}
      />

      <div className="h-px bg-gray-800" />

      <PlayerRow
        name={p2Name}
        seed={getParticipantSeed(match.player2_id)}
        isWinner={!!match.player2_id && match.winner_id === match.player2_id}
        isLoser={isCompleted && !!match.winner_id && match.winner_id !== match.player2_id && !!match.player2_id}
        canInteract={canInteract}
        onClick={() => canInteract && handleSetWinner(match.player2_id!)}
        hasPlayer={!!match.player2_id}
        place={p2Place}
      />

      {isAdmin && isCompleted && match.status !== 'bye' && (
        <button
          onClick={handleCancel}
          title="Отменить результат"
          className="absolute top-1 right-1 w-5 h-5 flex items-center justify-center rounded-md bg-gray-900/90 text-red-400 opacity-0 group-hover:opacity-100 hover:bg-red-500/20 transition-all text-xs leading-none"
        >
          ×
        </button>
      )}

      {!match.player1_id && !match.player2_id && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="text-gray-600 text-xs">—</span>
        </div>
      )}
    </div>
    </>
  );
}

function PlayerRow({
  name,
  seed,
  isWinner,
  isLoser,
  canInteract,
  onClick,
  hasPlayer,
  place,
}: {
  name: string;
  seed: number | null;
  isWinner: boolean;
  isLoser: boolean;
  canInteract: boolean;
  onClick: () => void;
  hasPlayer: boolean;
  place?: number;
}) {
  const placeColor =
    place === 1 ? 'text-yellow-400'
    : place === 2 ? 'text-gray-300'
    : place === 3 ? 'text-amber-600'
    : '';

  return (
    <button
      onClick={onClick}
      disabled={!canInteract}
      className={`w-full flex items-center gap-2 px-3 py-2.5 text-left transition-all duration-200 ${
        canInteract
          ? 'cursor-pointer hover:bg-brand-500/10'
          : 'cursor-default'
      } ${isWinner ? 'bg-green-500/10' : ''} ${isLoser ? 'opacity-40' : ''}`}
    >
      {seed && (
        <span className="text-[10px] font-mono text-gray-500 w-4">
          {seed}
        </span>
      )}
      <span
        className={`flex-1 text-sm font-medium truncate ${
          isWinner ? 'text-green-400' : !hasPlayer ? 'text-gray-600' : place ? placeColor : 'text-gray-200'
        }`}
      >
        {name}
      </span>
      {place && (
        <span className={`text-[10px] font-bold ${placeColor}`}>
          {place === 1 ? '🥇' : place === 2 ? '🥈' : place === 3 ? '🥉' : ''}
        </span>
      )}
      {isWinner && (
        <motion.svg
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', damping: 12 }}
          className="w-4 h-4 text-green-400 shrink-0"
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
        </motion.svg>
      )}
      {isLoser && (
        <svg className="w-4 h-4 text-red-400 shrink-0" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      )}
    </button>
  );
}
