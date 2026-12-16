import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTournamentSocket, TournamentData } from '../hooks/useTournamentSocket';
import { socket } from '../hooks/useTournamentSocket';
import BracketView from '../components/BracketView';
import CelebrationOverlay from '../components/CelebrationOverlay';
import TournamentInfo from '../components/TournamentInfo';
import { useEffect, useState } from 'react';

export default function TournamentPage() {
  const { id } = useParams<{ id: string }>();
  const { data, connected } = useTournamentSocket(id || null);
  const navigate = useNavigate();
  const [showCelebration, setShowCelebration] = useState(false);

  useEffect(() => {
    if (data?.tournament?.status === 'completed' && data.results.length > 0) {
      const key = 'celebration_seen_' + id;
      if (sessionStorage.getItem(key)) return;
      const timer = setTimeout(() => {
        setShowCelebration(true);
        sessionStorage.setItem(key, '1');
      }, 500);
      return () => clearTimeout(timer);
    }
    setShowCelebration(false);
  }, [data?.tournament?.status, data?.results?.length, id]);

  // Если турнир удалён — перенаправить на главную
  useEffect(() => {
    function handleTournamentDeleted(payload: any) {
      const list = Array.isArray(payload) ? payload : null;
      const deletedId = list
        ? (list.some((t: any) => t.id === id) ? null : id)
        : (typeof payload === 'string' ? payload : payload?.tournamentId);
      if (deletedId === id) {
        navigate('/');
      }
    }
    socket.on('tournaments_updated', handleTournamentDeleted);
    return () => {
      socket.off('tournaments_updated', handleTournamentDeleted);
    };
  }, [id, navigate]);

  if (!data) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-gray-400 text-lg animate-pulse">Загрузка турнира...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-brand-950/30 via-gray-950 to-gray-950 pointer-events-none" />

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
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 py-6">
          {data.tournament.status === 'waiting' && (
            <WaitingView data={data} />
          )}

          {data.tournament.status === 'active' && (
            <>
              <TournamentInfo data={data} />
              <BracketView data={data} isAdmin={false} />
            </>
          )}

          {data.tournament.status === 'completed' && (
            <>
              {data.results.length > 0 && <ResultsPodium results={data.results} />}
              <BracketView data={data} isAdmin={false} />
            </>
          )}
        </main>
      </div>

      {showCelebration && data.results.length > 0 && (
        <CelebrationOverlay
          results={data.results}
          participants={data.participants}
          onDismiss={() => setShowCelebration(false)}
        />
      )}
    </div>
  );
}

function WaitingView({ data }: { data: TournamentData }) {
  return (
    <div className="text-center py-20">
      <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-brand-500/10 mb-6">
        <svg className="w-10 h-10 text-brand-400 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
        </svg>
      </div>
      <h2 className="text-2xl font-bold mb-2">Турнир ожидает начала</h2>
      <p className="text-gray-400 mb-6">Администратор добавляет участников</p>
      <div className="flex flex-wrap justify-center gap-2 max-w-lg mx-auto">
        {data.participants.map((p) => (
          <span key={p.id} className="px-3 py-1 bg-gray-800 rounded-full text-sm">
            {p.name}
          </span>
        ))}
      </div>
      <p className="text-gray-500 text-sm mt-4">{data.participants.length} участников</p>
    </div>
  );
}

function ResultsPodium({ results }: { results: TournamentData['results'] }) {
  const first = results.find(r => r.place === 1);
  const second = results.find(r => r.place === 2);
  const third = results.find(r => r.place === 3);

  return (
    <div className="mb-8">
      <h2 className="text-2xl font-bold text-center mb-6">Результаты</h2>
      <div className="flex items-end justify-center gap-4 max-w-lg mx-auto">
        {second && (
          <PodiumPlace place={2} name={second.participant_name} height="h-24" medal="🥈" />
        )}
        {first && (
          <PodiumPlace place={1} name={first.participant_name} height="h-36" medal="🥇" />
        )}
        {third && (
          <PodiumPlace place={3} name={third.participant_name} height="h-16" medal="🥉" />
        )}
      </div>
    </div>
  );
}

function PodiumPlace({ place, name, height, medal }: { place: number; name: string; height: string; medal: string }) {
  const colors: Record<number, string> = {
    1: 'from-yellow-500/30 to-yellow-600/10 border-yellow-500/50',
    2: 'from-gray-300/30 to-gray-400/10 border-gray-400/50',
    3: 'from-amber-700/30 to-amber-800/10 border-amber-700/50',
  };

  return (
    <div className="text-center">
      <div className="text-2xl mb-2">{medal}</div>
      <div className="text-sm font-medium mb-2 truncate max-w-[120px]">{name}</div>
      <div className={`${height} w-28 bg-gradient-to-t ${colors[place]} border rounded-t-xl flex items-center justify-center`}>
        <span className="text-3xl font-black text-white/80">#{place}</span>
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