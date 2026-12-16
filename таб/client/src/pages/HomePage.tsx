import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { apiFetchTournaments, Tournament, apiCreateTournament, apiDeleteTournament, apiAdminLogin } from '../hooks/useTournamentSocket';
import { socket, onAdminChange } from '../hooks/useTournamentSocket';

export default function HomePage() {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showCreateTournament, setShowCreateTournament] = useState(false);
  const [newTournamentName, setNewTournamentName] = useState('');
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'error' | 'success' } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    loadTournaments();
    const off = onAdminChange(setIsAdmin);
    return off;
  }, []);

  useEffect(() => {
    function handleTournamentsUpdated(data: any) {
      setTournaments(data);
    }
    socket.on('tournaments_updated', handleTournamentsUpdated);
    return () => {
      socket.off('tournaments_updated', handleTournamentsUpdated);
    };
  }, []);

  useEffect(() => {
    if (toast) {
      timerRef.current = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timerRef.current);
    }
  }, [toast]);

  function showToast(message: string, type: 'error' | 'success' = 'error') {
    setToast({ message, type });
  }

  async function loadTournaments() {
    const data = await apiFetchTournaments();
    setTournaments(data);
  }

  async function handleCreateTournament() {
    if (!newTournamentName.trim()) {
      showToast('Введите название турнира');
      return;
    }
    setCreating(true);
    try {
      await apiCreateTournament(newTournamentName.trim());
      setNewTournamentName('');
      setShowCreateTournament(false);
      showToast('Турнир создан', 'success');
    } catch (err: any) {
      showToast('Ошибка: ' + err.message);
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteTournament(id: string) {
    if (confirmDelete === id) {
      setDeleting(id);
      try {
        await apiDeleteTournament(id);
        showToast('Турнир удалён', 'success');
      } catch (err: any) {
        showToast('Ошибка удаления: ' + err.message);
      } finally {
        setDeleting(null);
        setConfirmDelete(null);
      }
    } else {
      setConfirmDelete(id);
      setTimeout(() => setConfirmDelete(null), 3000);
    }
  }

  async function handleAdminLogin() {
    const password = window.prompt('Пароль администратора');
    if (!password) return;
    const ok = await apiAdminLogin(password);
    if (ok) {
      showToast('Режим администратора включён', 'success');
      loadTournaments();
    } else {
      showToast('Неверный пароль');
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-brand-950/40 via-gray-950 to-gray-950 pointer-events-none" />

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: -20, x: '-50%' }}
            className={`fixed top-6 left-1/2 z-50 px-6 py-3 rounded-xl font-medium shadow-lg ${
              toast.type === 'error'
                ? 'bg-red-600 text-white'
                : 'bg-green-600 text-white'
            }`}
          >
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative z-10 max-w-4xl mx-auto px-4 py-12">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center mb-12"
        >
          <h1 className="text-5xl md:text-6xl font-black mb-4 tracking-tight">
            <span className="text-gradient">Double Elimination</span>
          </h1>
          <p className="text-gray-400 text-lg">
            Турнирная сетка с двойным выбыванием
          </p>
        </motion.div>

        <div className="flex flex-wrap justify-center items-center gap-3 mb-8">
          <button
            onClick={() => setShowCreateTournament(true)}
            className="px-8 py-3 bg-green-600 hover:bg-green-500 rounded-xl text-lg font-bold transition-all shadow-lg shadow-green-500/20"
          >
            + Создать турнир
          </button>

          {isAdmin ? (
            <span className="px-4 py-2 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400 text-sm font-semibold">
              Режим администратора
            </span>
          ) : (
            <button
              onClick={handleAdminLogin}
              className="px-5 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 border border-gray-700 text-sm font-semibold transition-all"
            >
              Войти как админ
            </button>
          )}
        </div>

        {showCreateTournament && (
          <div className="mb-8 max-w-md mx-auto">
            <div className="bg-gray-900/80 backdrop-blur-xl border border-gray-800 rounded-xl p-4">
              <input
                type="text"
                value={newTournamentName}
                onChange={(e) => setNewTournamentName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreateTournament()}
                placeholder="Название турнира..."
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all"
                autoFocus
              />
              <div className="flex gap-2 mt-2">
                <button
                  onClick={() => setShowCreateTournament(false)}
                  className="flex-1 px-4 py-2.5 bg-gray-700 hover:bg-gray-600 rounded-xl font-medium transition-all"
                >
                  Отмена
                </button>
                <button
                  onClick={handleCreateTournament}
                  disabled={!newTournamentName.trim() || creating}
                  className="flex-1 px-4 py-2.5 bg-green-600 hover:bg-green-500 disabled:bg-gray-700 disabled:cursor-not-allowed rounded-xl font-bold transition-all"
                >
                  {creating ? 'Создание...' : 'Создать'}
                </button>
              </div>
            </div>
          </div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
        >
          <h2 className="text-xl font-bold mb-4">Турниры</h2>
          {tournaments.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
              <p className="text-lg">Пока нет турниров</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {tournaments.map((t, i) => (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: i * 0.1 }}
                  className="bg-gray-900/80 backdrop-blur-xl border border-gray-800 rounded-xl p-4 hover:border-gray-700 transition-all"
                >
                  <div className="mb-3">
                    <h3 className="font-bold text-lg">{t.name}</h3>
                    <div className="flex items-center gap-3 text-sm text-gray-400">
                      <StatusBadge status={t.status} />
                      <span>{new Date(t.created_at).toLocaleDateString('ru-RU')}</span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Link
                      to={`/tournament/${t.id}`}
                      className="flex items-center gap-1.5 flex-1 justify-center px-4 py-2.5 bg-green-600 hover:bg-green-500 rounded-lg text-sm font-bold transition-all text-white shadow-lg shadow-green-500/20"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                      Сетка
                    </Link>
                    <Link
                      to={`/admin/${t.id}`}
                      className="flex items-center gap-1.5 px-4 py-2.5 bg-brand-600 hover:bg-brand-500 rounded-lg text-sm font-bold transition-all text-white shadow-lg shadow-brand-500/20"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      Управление
                    </Link>
                    <button
                      onClick={() => handleDeleteTournament(t.id)}
                      disabled={deleting === t.id}
                      className="flex items-center gap-1.5 px-4 py-2.5 bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-600/30 rounded-lg text-sm font-bold transition-all disabled:opacity-50"
                    >
                      {confirmDelete === t.id ? (
                        'Подтвердить?'
                      ) : deleting === t.id ? (
                        '...'
                      ) : (
                        <>
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          Удалить
                        </>
                      )}
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    waiting: 'bg-yellow-500/20 text-yellow-400',
    active: 'bg-green-500/20 text-green-400',
    completed: 'bg-gray-500/20 text-gray-400',
  };
  const labels: Record<string, string> = {
    waiting: 'Ожидание',
    active: 'Активный',
    completed: 'Завершён',
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${styles[status] || ''}`}>
      {labels[status] || status}
    </span>
  );
}

