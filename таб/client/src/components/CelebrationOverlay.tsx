import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState, useMemo } from 'react';

interface CelebrationProps {
  results: { place: number; participant_name: string; participant_id: number }[];
  participants: { id: number; name: string }[];
  onDismiss: () => void;
}

export default function CelebrationOverlay({ results, participants, onDismiss }: CelebrationProps) {
  const [phase, setPhase] = useState<'darken' | 'confetti' | 'podium' | 'final'>('darken');

  const first = results.find(r => r.place === 1);
  const second = results.find(r => r.place === 2);
  const third = results.find(r => r.place === 3);

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase('confetti'), 600),
      setTimeout(() => setPhase('podium'), 2000),
      setTimeout(() => setPhase('final'), 4000),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  const confettiPieces = useMemo(() => {
    return Array.from({ length: 80 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      delay: Math.random() * 2,
      duration: 2 + Math.random() * 3,
      color: ['#0ea5e9', '#8b5cf6', '#f59e0b', '#ef4444', '#10b981', '#ec4899', '#6366f1'][i % 7],
      size: 4 + Math.random() * 8,
      rotation: Math.random() * 360,
    }));
  }, []);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center"
        onClick={phase === 'final' ? onDismiss : undefined}
      >
        {/* Dark overlay */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.9 }}
          className="absolute inset-0 bg-gray-950"
        />

        {/* Confetti */}
        {phase !== 'darken' && phase !== 'final' && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {confettiPieces.map(piece => (
              <motion.div
                key={piece.id}
                initial={{
                  x: `${piece.x}vw`,
                  y: -20,
                  rotate: 0,
                  opacity: 1,
                }}
                animate={{
                  y: '110vh',
                  rotate: piece.rotation + 720,
                  opacity: [1, 1, 0],
                }}
                transition={{
                  duration: piece.duration,
                  delay: piece.delay,
                  ease: 'easeIn',
                }}
                className="absolute"
                style={{
                  width: piece.size,
                  height: piece.size * 0.6,
                  backgroundColor: piece.color,
                  borderRadius: 2,
                }}
              />
            ))}
          </div>
        )}

        {/* Content */}
        <div className="relative z-10 text-center px-4" onClick={(e) => e.stopPropagation()}>
          {phase === 'podium' || phase === 'final' ? (
            <>
              {/* Champion crown animation */}
              <motion.div
                initial={{ scale: 0, y: -50 }}
                animate={{ scale: 1, y: 0 }}
                transition={{ type: 'spring', damping: 12, delay: 0 }}
                className="mb-8"
              >
                <div className="text-7xl mb-4">🏆</div>
                <motion.h1
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.5 }}
                  className="text-4xl md:text-5xl font-black text-gradient"
                >
                  Чемпион!
                </motion.h1>
              </motion.div>

              {/* Podium */}
              <div className="flex items-end justify-center gap-4 md:gap-6 max-w-2xl mx-auto mb-8">
                {second && (
                  <motion.div
                    initial={{ y: 200, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ type: 'spring', damping: 15, delay: 0.8 }}
                    className="text-center"
                  >
                    <div className="text-3xl mb-2">🥈</div>
                    <div className="text-sm font-bold mb-2 text-gray-300 truncate max-w-[130px]">
                      {second.participant_name}
                    </div>
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: 96 }}
                      transition={{ duration: 0.6, delay: 1.2 }}
                      className="w-28 md:w-32 bg-gradient-to-t from-gray-400/30 to-gray-300/10 border border-gray-400/50 rounded-t-xl flex items-center justify-center overflow-hidden"
                    >
                      <span className="text-4xl font-black text-white/80">2</span>
                    </motion.div>
                  </motion.div>
                )}

                {first && (
                  <motion.div
                    initial={{ y: 200, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ type: 'spring', damping: 15, delay: 0.4 }}
                    className="text-center"
                  >
                    <motion.div
                      animate={{ y: [0, -8, 0] }}
                      transition={{ repeat: Infinity, duration: 2 }}
                      className="text-4xl mb-2"
                    >
                      👑
                    </motion.div>
                    <div className="text-lg font-black mb-2 text-yellow-400 truncate max-w-[150px]">
                      {first.participant_name}
                    </div>
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: 144 }}
                      transition={{ duration: 0.6, delay: 0.8 }}
                      className="w-32 md:w-36 bg-gradient-to-t from-yellow-500/30 to-yellow-600/10 border border-yellow-500/50 rounded-t-xl flex items-center justify-center overflow-hidden animate-glow-pulse"
                    >
                      <span className="text-5xl font-black text-yellow-400/80">1</span>
                    </motion.div>
                  </motion.div>
                )}

                {third && (
                  <motion.div
                    initial={{ y: 200, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ type: 'spring', damping: 15, delay: 1.0 }}
                    className="text-center"
                  >
                    <div className="text-3xl mb-2">🥉</div>
                    <div className="text-sm font-bold mb-2 text-gray-300 truncate max-w-[130px]">
                      {third.participant_name}
                    </div>
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: 64 }}
                      transition={{ duration: 0.6, delay: 1.4 }}
                      className="w-28 md:w-32 bg-gradient-to-t from-amber-700/30 to-amber-800/10 border border-amber-700/50 rounded-t-xl flex items-center justify-center overflow-hidden"
                    >
                      <span className="text-4xl font-black text-white/80">3</span>
                    </motion.div>
                  </motion.div>
                )}
              </div>

              {phase === 'final' && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.5 }}
                >
                  <button
                    onClick={onDismiss}
                    className="px-6 py-3 bg-brand-600 hover:bg-brand-500 rounded-xl font-medium transition-all hover:shadow-lg hover:shadow-brand-500/25"
                  >
                    Просмотреть сетку
                  </button>
                </motion.div>
              )}
            </>
          ) : (
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="text-6xl"
            >
              🎉
            </motion.div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
