import { motion } from 'framer-motion';
import { TournamentData } from '../hooks/useTournamentSocket';

/**
 * Shows the current tournament stage, eliminated players,
 * and who is in the upper / lower bracket.
 */
export default function TournamentInfo({ data }: { data: TournamentData }) {
  const matches = data.matches.filter(m => m.status !== 'empty');

  // ── Current stage ──
  const readyMatches = matches.filter(m => m.status === 'ready');
  const pendingMatches = matches.filter(m => m.status === 'pending' && (m.player1_id || m.player2_id));
  const currentStage = getCurrentStage(data);

  // ── Eliminated players (lost in lower bracket) ──
  const eliminated = getEliminated(data);
  const eliminatedNames = eliminated.map(id => {
    const p = data.participants.find(p => p.id === id);
    return p ? { id, name: p.name } : null;
  }).filter(Boolean) as { id: number; name: string }[];

  // ── Players still in upper bracket ──
  const upperPlayers = getActiveInBracket(data, 'upper');
  const lowerPlayers = getActiveInBracket(data, 'lower');

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      {/* Current stage */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gray-900/80 backdrop-blur-xl border border-gray-800 rounded-2xl p-4"
      >
        <div className="flex items-center gap-2 mb-2">
          <span className="text-lg">📍</span>
          <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wider">Текущий этап</h3>
        </div>
        <p className="text-lg font-bold text-brand-400">{currentStage}</p>
        {readyMatches.length > 0 && (
          <p className="text-xs text-gray-500 mt-1">
            {readyMatches.length} матч(ей) готов к игре
          </p>
        )}
        {readyMatches.length === 0 && pendingMatches.length === 0 && data.tournament.status === 'active' && (
          <p className="text-xs text-gray-500 mt-1">Все матчи завершены</p>
        )}
      </motion.div>

      {/* Upper bracket players */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-gray-900/80 backdrop-blur-xl border border-gray-800 rounded-2xl p-4"
      >
        <div className="flex items-center gap-2 mb-2">
          <span className="text-lg">👑</span>
          <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wider">Верхняя сетка</h3>
        </div>
        {upperPlayers.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {upperPlayers.map(name => (
              <span key={name} className="px-2 py-0.5 bg-green-500/10 text-green-400 rounded-full text-xs">
                {name}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-gray-600">Нет активных участников</p>
        )}
      </motion.div>

      {/* Lower bracket players */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="bg-gray-900/80 backdrop-blur-xl border border-gray-800 rounded-2xl p-4"
      >
        <div className="flex items-center gap-2 mb-2">
          <span className="text-lg">⚔️</span>
          <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wider">Нижняя сетка</h3>
        </div>
        {lowerPlayers.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {lowerPlayers.map(name => (
              <span key={name} className="px-2 py-0.5 bg-orange-500/10 text-orange-400 rounded-full text-xs">
                {name}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-gray-600">Нет участников в нижней сетке</p>
        )}
      </motion.div>

      {/* Eliminated */}
      {eliminatedNames.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="md:col-span-3 bg-gray-900/80 backdrop-blur-xl border border-gray-800 rounded-2xl p-4"
        >
          <div className="flex items-center gap-2 mb-2">
            <span className="text-lg">💀</span>
            <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wider">
              Выбыли ({eliminatedNames.length})
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {eliminatedNames.map((p, i) => (
              <span key={p.id} className="px-2 py-0.5 bg-red-500/10 text-red-400 rounded-full text-xs flex items-center gap-1">
                <span className="text-gray-600">{eliminatedNames.length - i}</span>
                {p.name}
              </span>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
}

function getCurrentStage(data: TournamentData): string {
  if (data.tournament.status === 'waiting') return 'Ожидание начала';
  if (data.tournament.status === 'completed') return 'Турнир завершён';

  const matches = data.matches.filter(m => m.status !== 'empty');

  // Check if grand final is active
  const gf0 = matches.find(m => m.id === 'GF-0');
  const gf1 = matches.find(m => m.id === 'GF-1');

  if (gf1?.status === 'ready' || gf1?.status === 'completed') return 'Гранд-финал (Reset)';
  if (gf0?.status === 'ready' || gf0?.status === 'completed') return 'Гранд-финал';

  // Find the latest active round in upper bracket
  const upperMatches = matches.filter(m => m.bracket === 'upper');
  const lowerMatches = matches.filter(m => m.bracket === 'lower');

  // Find upper bracket round with ready/pending matches
  for (let r = upperMatches.length > 0 ? Math.max(...upperMatches.map(m => m.round)) : 0; r >= 0; r--) {
    const roundMatches = upperMatches.filter(m => m.round === r);
    const active = roundMatches.some(m => m.status === 'ready' || m.status === 'pending');
    if (active) {
      const total = Math.max(...upperMatches.map(m => m.round)) + 1;
      const remaining = Math.pow(2, total - r - 1);
      if (remaining === 1) return 'Финал верхней сетки';
      if (remaining === 2) return 'Полуфинал верхней сетки';
      return `Верхняя сетка: 1/${remaining}`;
    }
  }

  // Check lower bracket
  for (let r = lowerMatches.length > 0 ? Math.max(...lowerMatches.map(m => m.round)) : 0; r >= 0; r--) {
    const roundMatches = lowerMatches.filter(m => m.round === r);
    const active = roundMatches.some(m => m.status === 'ready' || m.status === 'pending');
    if (active) {
      if (r === Math.max(...lowerMatches.map(m => m.round))) return 'Финал нижней сетки';
      return `Нижняя сетка: раунд ${r + 1}`;
    }
  }

  return 'Активный';
}

/**
 * Players who have been eliminated (lost in lower bracket).
 * A player is eliminated when they lose a lower bracket match.
 */
function getEliminated(data: TournamentData): number[] {
  const matches = data.matches.filter(m => m.status !== 'empty');
  const eliminated: number[] = [];

  for (const match of matches) {
    if (match.bracket === 'lower' && match.winner_id && (match.status === 'completed' || match.status === 'bye')) {
      // The loser of a lower bracket match is eliminated
      const loser = match.winner_id === match.player1_id ? match.player2_id : match.player1_id;
      if (loser && !eliminated.includes(loser)) {
        eliminated.push(loser);
      }
    }
  }

  // Also include players who lost the grand final (2nd place is not "eliminated" but 3rd is from LB final loser)
  // Don't include grand final losers — they are 2nd place

  return eliminated;
}

/** Get names of players currently active in a bracket (not eliminated, in that bracket). */
function getActiveInBracket(data: TournamentData, bracket: 'upper' | 'lower'): string[] {
  const matches = data.matches.filter(m => m.status !== 'empty' && m.bracket === bracket);
  const playerSet = new Set<number>();

  for (const m of matches) {
    // Include players in ready or pending matches
    if (m.status === 'ready' || m.status === 'pending') {
      if (m.player1_id) playerSet.add(m.player1_id);
      if (m.player2_id) playerSet.add(m.player2_id);
    }
    // Include winners of completed matches who haven't lost yet
    if ((m.status === 'completed' || m.status === 'bye') && m.winner_id) {
      // Check if this winner appears as a loser in any lower bracket match
      const lostInLB = data.matches.some(
        lb => lb.bracket === 'lower' && lb.winner_id && lb.winner_id !== m.winner_id &&
          (m.winner_id === lb.player1_id || m.winner_id === lb.player2_id) &&
          (lb.status === 'completed' || lb.status === 'bye')
      );
      if (!lostInLB) {
        playerSet.add(m.winner_id);
      }
    }
  }

  // For upper bracket, also check if player lost in upper (moved to lower)
  if (bracket === 'upper') {
    const upperLosers = new Set<number>();
    for (const m of matches) {
      if ((m.status === 'completed' || m.status === 'bye') && m.winner_id) {
        const loser = m.winner_id === m.player1_id ? m.player2_id : m.player1_id;
        if (loser) upperLosers.add(loser);
      }
    }
    for (const id of upperLosers) {
      playerSet.delete(id);
    }
  }

  // For lower bracket, remove eliminated players
  if (bracket === 'lower') {
    const eliminated = getEliminated(data);
    for (const id of eliminated) {
      playerSet.delete(id);
    }
  }

  // Remove players in results (top 3)
  for (const r of data.results) {
    playerSet.delete(r.participant_id);
  }

  return Array.from(playerSet)
    .map(id => data.participants.find(p => p.id === id)?.name)
    .filter(Boolean) as string[];
}
