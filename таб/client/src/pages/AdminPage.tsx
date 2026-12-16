import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTournamentSocket, TournamentData, apiSetParticipants, apiStartTournament, apiResetTournament } from '../hooks/useTournamentSocket';
import BracketView from '../components/BracketView';
import TournamentInfo from '../components/TournamentInfo';
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export default function AdminPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data, connected, refetch, isAdmin, adminReady } = useTournamentSocket(id || null);
  const [participantInput, setParticipantInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [starting, setStarting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'error' | 'success' } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (adminReady && !isAdmin) {
      navigate('/tournament/' + id);
    }
  }, [adminReady, isAdmin, id, navigate]);

  useEffect(() => {
    if (data?.participants) {
      const names = data.participants.map((p: any) => p.name).join('\n');
      setParticipantInput(names);
    }
  }, [data?.participants]);

  useEffect(() => {
    if (toast) {
      timerRef.current = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timerRef.current);
    }
  }, [toast]);

  function showToast(message: string, type: 'error' | 'success' = 'error') {
    setToast({ message, type });
  }

  if (!data || !adminReady) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-gray-400 text-lg animate-pulse">Загрузка...</div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-gray-400 text-lg">Нет доступа к управлению</div>
      </div>
    );
  }

  const handleSaveParticipants = async () => {
    setErrorMsg('');
    const names = participantInput
      .split("\n")
      .map(n => n.trim())
      .filter(n => n.length > 0);
    if (names.length < 2) {
      setErrorMsg('Минимум 2 участника');
      return;
    }
    setSaving(true);
    try {
      await apiSetParticipants(id!, names);
      await refetch();
      showToast('Участники добавлены', 'success');
    } catch (err: any) {
      setErrorMsg(err.message || 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  const handleStart = async () => {
    setErrorMsg('');
    const names = participantInput
      .split("\n")
      .map(n => n.trim())
      .filter(n => n.length > 0);
    if (names.length < 2) {
      setErrorMsg('Нужно минимум 2 участника перед стартом');
      return;
    }
    setStarting(true);
    try {
      await apiStartTournament(id!);
      await refetch();
    } catch (err: any) {
      setErrorMsg(err.message || 'Не удалось запустить турнир');
    } finally {
      setStarting(false);
    }
  };

  const handleReset = async () => {
    setResetting(true);
    try {
      await apiResetTournament(id!);
      await refetch();
      showToast('Турнир сброшен', 'success');
    } catch {
      showToast('Ошибка сброса');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-brand-950/30 via-gray-950 to-gray-950 pointer-events-none" />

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

      <div className="relative z-10">
        <header className="border-b border-gray-800 bg-gray-950/80 backdrop-blur-xl sticky top-0 z-20">
          <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link to="/" className="text-gray-400 hover:text-white transition-colors">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <div>
                <h1 className="font-bold text-lg">{data.tournament.name}</h1>
                <div className="flex items-center gap-2">
                  <StatusBadge status={data.tournament.status} />
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {connected && (
                <span className="flex items-center gap-1 text-xs text-green-400">
                  <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                  Live
                </span>
              )}
              <Link
                to={`/tournament/${id}`}
                className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 rounded-lg text-sm transition-colors"
              >
                Просмотр
              </Link>
              <button
                onClick={() => navigate('/')}
                className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm transition-colors"
              >
                На главную
              </button>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
          {data.tournament.status === 'waiting' && (
            <div className="bg-gray-900/80 rounded-2xl p-6 border border-gray-800 space-y-4">
              <h2 className="text-xl font-bold">Участники</h2>
              <p className="text-gray-400 text-sm">
                Введите имена участников (каждый с новой строки), минимум 2:
              </p>
              <textarea
                value={participantInput}
                onChange={(e) => setParticipantInput(e.target.value)}
                placeholder={"Игрок 1\nИгрок 2\nИгрок 3\nИгрок 4"}
                className="w-full h-40 px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-brand-500 resize-none"
              />
              <div className="flex gap-2">
                <button
                  onClick={handleSaveParticipants}
                  disabled={saving}
                  className="px-4 py-2 bg-brand-600 hover:bg-brand-500 disabled:opacity-50 rounded-lg font-medium transition-colors"
                >
                  {saving ? 'Сохранение...' : 'Сохранить (' + participantInput.split('\n').filter(n => n.trim()).length + ' участников)'}
                </button>
                <button
                  onClick={handleStart}
                  disabled={starting}
                  className="px-4 py-2 bg-green-600 hover:bg-green-500 disabled:opacity-50 rounded-lg font-medium transition-colors"
                >
                  {starting ? 'Запуск...' : 'Запустить турнир'}
                </button>
              </div>
              {errorMsg && <p className="text-red-400 text-sm">{errorMsg}</p>}
            </div>
          )}

          {data.tournament.status === 'active' && (
            <div className="bg-gray-900/80 rounded-2xl p-6 border border-gray-800">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold">Турнир активен</h2>
                  <p className="text-gray-400 text-sm mt-1">
                    {data.participants.length} участников
                  </p>
                </div>
                <button
                  onClick={handleReset}
                  disabled={resetting}
                  className="px-4 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-600/30 rounded-lg font-medium transition-colors"
                >
                  {resetting ? 'Сброс...' : 'Сбросить турнир'}
                </button>
              </div>
            </div>
          )}

          {data.tournament.status === 'completed' && (
            <div className="bg-gray-900/80 rounded-2xl p-6 border border-gray-800">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold">Турнир завершён</h2>
                  <p className="text-gray-400 text-sm mt-1">Результаты зафиксированы</p>
                </div>
                <button
                  onClick={handleReset}
                  disabled={resetting}
                  className="px-4 py-2 bg-yellow-600/20 hover:bg-yellow-600/30 text-yellow-400 border border-yellow-600/30 rounded-lg font-medium transition-colors"
                >
                  {resetting ? 'Сброс...' : 'Начать заново'}
                </button>
              </div>
            </div>
          )}

          {data.tournament.status !== 'waiting' && (
            <>
              <TournamentInfo data={data} />
              <BracketView data={data} isAdmin={isAdmin} />
            </>
          )}
        </main>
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
