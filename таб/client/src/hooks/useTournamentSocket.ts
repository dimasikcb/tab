import { useEffect, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';

const API_BASE = '';
const isDev = import.meta.env.DEV;
const SOCKET_URL = isDev ? 'http://localhost:3001' : window.location.origin;
const TOKEN_KEY = 'admin_token';

export const socket = io(SOCKET_URL, {
  transports: ['websocket', 'polling'],
});

// ── Состояние админа (общее для всех страниц) ─────────────
let adminToken: string | null = localStorage.getItem(TOKEN_KEY);
let adminFlag = false;
let adminResolved = false;
const adminListeners = new Set<(v: boolean, ready: boolean) => void>();

function setAdminState(isAdmin: boolean, token: string | null) {
  adminFlag = isAdmin;
  adminResolved = true;
  adminToken = token;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
  adminListeners.forEach((fn) => fn(isAdmin, true));
}

export function onAdminChange(cb: (v: boolean, ready: boolean) => void): () => void {
  adminListeners.add(cb);
  cb(adminFlag, adminResolved);
  return () => {
    adminListeners.delete(cb);
  };
}

export function isAdminNow(): boolean {
  return adminFlag;
}

// Запрашиваем статус админа сразу после каждого подключения:
// так токен не теряется из-за гонки «сокет подключился раньше, чем повесили обработчик».
socket.on('connect', () => {
  socket.emit('request_admin', { token: adminToken }, (res: { isAdmin: boolean; token: string | null }) => {
    setAdminState(res.isAdmin, res.token);
  });
});

socket.on('admin_granted', (res: { isAdmin: boolean; token: string | null }) => {
  setAdminState(res.isAdmin, res.token);
});

export interface Participant {
  id: number;
  tournament_id: string;
  name: string;
  seed: number;
}

export interface Match {
  id: string;
  tournament_id: string;
  bracket: string;
  round: number;
  position: number;
  player1_id: number | null;
  player2_id: number | null;
  winner_id: number | null;
  status: string;
}

export interface Result {
  id: number;
  tournament_id: string;
  participant_id: number;
  place: number;
  participant_name: string;
}

export interface Tournament {
  id: string;
  name: string;
  admin_code?: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface TournamentData {
  tournament: Tournament;
  participants: Participant[];
  matches: Match[];
  results: Result[];
}

export function useTournamentSocket(tournamentId: string | null) {
  const [data, setData] = useState<TournamentData | null>(null);
  const [connected, setConnected] = useState(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(adminFlag);
  const [adminReady, setAdminReady] = useState(false);

  useEffect(() => {
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    if (socket.connected) setConnected(true);

    const off = onAdminChange((v, ready) => {
      setIsAdmin(v);
      setAdminReady(ready);
    });

    return () => {
      off();
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, []);

  useEffect(() => {
    if (!tournamentId) return;

    socket.emit('join_tournament', tournamentId);

    const onUpdate = (newData: TournamentData) => setData(newData);
    const onTournamentsUpdated = () => {
      fetch(`${API_BASE}/api/tournaments`)
        .then(res => res.json())
        .then(list => socket.emit('tournaments_data', list))
        .catch(() => {});
    };

    socket.on('tournament_update', onUpdate);
    socket.on('tournaments_updated', onTournamentsUpdated);

    fetch(`${API_BASE}/api/tournaments/${tournamentId}`)
      .then(res => res.json())
      .then(setData)
      .catch(() => {});

    return () => {
      socket.emit('leave_tournament', tournamentId);
      socket.off('tournament_update', onUpdate);
      socket.off('tournaments_updated', onTournamentsUpdated);
    };
  }, [tournamentId]);

  const refetch = useCallback(async () => {
    if (!tournamentId) return;
    const res = await fetch(`${API_BASE}/api/tournaments/${tournamentId}`);
    const newData = await res.json();
    setData(newData);
  }, [tournamentId]);

  return { data, connected, refetch, socket, isAdmin, adminReady };
}

async function adminFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const token = adminToken || localStorage.getItem(TOKEN_KEY);
  const res = await fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      'Content-Type': 'application/json',
      'x-admin-token': token || '',
    },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || 'Ошибка сервера');
  }
  return res;
}

export async function apiCreateTournament(name: string): Promise<Tournament> {
  const res = await adminFetch(`${API_BASE}/api/tournaments`, {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
  return res.json();
}

export async function apiSetParticipants(tournamentId: string, names: string[]): Promise<void> {
  await adminFetch(`${API_BASE}/api/tournaments/${tournamentId}/participants`, {
    method: 'PUT',
    body: JSON.stringify({ participants: names }),
  });
}

export async function apiStartTournament(tournamentId: string): Promise<void> {
  await adminFetch(`${API_BASE}/api/tournaments/${tournamentId}/start`, {
    method: 'POST',
  });
}

export async function apiSetWinner(tournamentId: string, matchId: string, winnerId: number): Promise<void> {
  await adminFetch(`${API_BASE}/api/tournaments/${tournamentId}/matches/${matchId}/winner`, {
    method: 'PUT',
    body: JSON.stringify({ winnerId }),
  });
}

export async function apiCancelResult(tournamentId: string, matchId: string): Promise<void> {
  await adminFetch(`${API_BASE}/api/tournaments/${tournamentId}/matches/${matchId}/cancel`, {
    method: 'PUT',
  });
}

export async function apiDeleteTournament(tournamentId: string): Promise<void> {
  await adminFetch(`${API_BASE}/api/tournaments/${tournamentId}`, {
    method: 'DELETE',
  });
}

export async function apiResetTournament(tournamentId: string): Promise<void> {
  await adminFetch(`${API_BASE}/api/tournaments/${tournamentId}/reset`, {
    method: 'POST',
  });
}

export async function apiFetchTournaments(): Promise<Tournament[]> {
  const res = await fetch(`${API_BASE}/api/tournaments`);
  return res.json();
}

/** Вход в админку по паролю — страховка, если токен потерян. */
export async function apiAdminLogin(password: string): Promise<boolean> {
  const res = await fetch(`${API_BASE}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) return false;
  const data = await res.json();
  if (data?.token) {
    setAdminState(true, data.token);
    return true;
  }
  return false;
}

/** Copy tournament link to clipboard and return success. */
export async function shareTournament(tournamentId: string): Promise<boolean> {
  const url = `${window.location.origin}/tournament/${tournamentId}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Турнир', url });
      return true;
    }
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
}
