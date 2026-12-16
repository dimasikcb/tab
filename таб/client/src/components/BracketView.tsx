import { useRef, useState, useCallback, useEffect, useLayoutEffect } from 'react';
import { motion } from 'framer-motion';
import html2canvas from 'html2canvas';
import { TournamentData, shareTournament } from '../hooks/useTournamentSocket';
import MatchCard from './MatchCard';

const CARD_W = 200;
const COL_GAP = 64;
const ROW_H = 96;

export default function BracketView({ data, isAdmin }: { data: TournamentData; isAdmin: boolean }) {
  const bracketRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [shared, setShared] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, scrollLeft: 0, scrollTop: 0 });
  const dragging = useRef(false);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    const el = bracketRef.current;
    if (!el) return;
    if (el.scrollWidth <= el.clientWidth) return;
    dragging.current = false;
    dragStart.current = { x: e.clientX, y: e.clientY, scrollLeft: el.scrollLeft, scrollTop: el.scrollTop };
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    const el = bracketRef.current;
    if (!el) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    if (!dragging.current && Math.hypot(dx, dy) > 10) {
      dragging.current = true;
      el.style.cursor = 'grabbing';
    }
    if (!dragging.current) return;
    el.scrollLeft = dragStart.current.scrollLeft - dx;
    el.scrollTop = dragStart.current.scrollTop - dy;
  }, []);

  const handlePointerUp = useCallback(() => {
    if (bracketRef.current) bracketRef.current.style.cursor = '';
    dragging.current = false;
  }, []);

  // Все матчи по раундам (включая пустые) — нужны для сохранения геометрии сетки
  const upperAll = data.matches.filter(m => m.bracket === 'upper');
  const lowerAll = data.matches.filter(m => m.bracket === 'lower');
  const grandFinals = data.matches.filter(
    m => m.bracket === 'grand' && !(m.id === 'GF-1' && !m.player1_id && !m.player2_id)
  );

  const upperRounds = groupByRound(upperAll);
  const lowerRounds = groupByRound(lowerAll);

  const visible = new Set(
    data.matches
      .filter(m => m.status !== 'empty')
      .map(m => m.id)
  );

  const upperLabels = getUpperRoundLabels(upperRounds.length, data.participants.length);
  const lowerLabels = getLowerRoundLabels(lowerRounds.length);

  const placeMap = new Map<number, number>();
  for (const r of data.results) placeMap.set(r.participant_id, r.place);

  async function handleExport() {
    if (!bracketRef.current) return;
    setExporting(true);
    try {
      const canvas = await html2canvas(bracketRef.current, {
        backgroundColor: '#0a0f1e',
        scale: 2,
        useCORS: true,
        scrollY: -window.scrollY,
      });
      const link = document.createElement('a');
      link.download = `tournament-${data.tournament.name.replace(/\s+/g, '-')}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } finally {
      setExporting(false);
    }
  }

  async function handleShare() {
    const ok = await shareTournament(data.tournament.id);
    if (ok) {
      setShared(true);
      setTimeout(() => setShared(false), 2000);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 justify-end">
        <button
          onClick={handleShare}
          className="flex items-center gap-1.5 px-3 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-sm font-medium transition-all"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m9.032 4.026a3 3 0 10-2.684-4.026m2.684 4.026a3 3 0 00-2.684 0M9 12a3 3 0 00-.316 1.342m4.632 2.684a3 3 0 110-2.684m0 2.684l-.316-1.342m.316 1.342a3 3 0 002.684 0" />
          </svg>
          {shared ? 'Скопировано!' : 'Поделиться'}
        </button>
        <button
          onClick={handleExport}
          disabled={exporting}
          className="flex items-center gap-1.5 px-3 py-2 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 rounded-lg text-sm font-medium transition-all"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          {exporting ? 'Экспорт...' : 'Экспорт PNG'}
        </button>
      </div>

      <div
        id="bracket-export"
        ref={bracketRef}
        className="p-4 bg-gray-950/50 rounded-2xl overflow-x-auto"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button, a')) return;
          handlePointerDown(e);
        }}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        style={{ touchAction: 'pan-y' }}
      >
        <BracketSection
          title="Верхняя сетка"
          icon="👑"
          rounds={upperRounds}
          labels={upperLabels}
          visible={visible}
          data={data}
          isAdmin={isAdmin}
          placeMap={placeMap}
        />

        {lowerRounds.length > 0 && (
          <BracketSection
            title="Нижняя сетка"
            icon="⚔️"
            rounds={lowerRounds}
            labels={lowerLabels}
            visible={visible}
            data={data}
            isAdmin={isAdmin}
            placeMap={placeMap}
          />
        )}

        {grandFinals.length > 0 && (
          <div className="mt-8">
            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
              <span>🏆</span> Гранд-финал
            </h3>
            <div className="flex flex-wrap gap-4">
              {grandFinals.map(match => (
                <MatchCard key={match.id} match={match} data={data} isAdmin={isAdmin} placeMap={placeMap} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function BracketSection({
  title,
  icon,
  rounds,
  labels,
  visible,
  data,
  isAdmin,
  placeMap,
}: {
  title: string;
  icon: string;
  rounds: any[][];
  labels: string[];
  visible: Set<string>;
  data: TournamentData;
  isAdmin: boolean;
  placeMap: Map<number, number>;
}) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [links, setLinks] = useState('');
  const layoutRef = useRef({ rounds, visible });
  layoutRef.current = { rounds, visible };

  const cols = rounds.length;
  const rows = rounds[0]?.length || 1;
  const width = cols * CARD_W + Math.max(cols - 1, 0) * COL_GAP;
  const height = Math.max(rows * ROW_H, 120);

  // Подпись для перерисовки связей: меняется при любом изменении сетки
  const signature = rounds
    .map(r => r.map(m => `${m.id}:${m.status}:${m.winner_id ?? 0}:${m.player1_id ?? 0}:${m.player2_id ?? 0}`).join(','))
    .join('|');

  useLayoutEffect(() => {
    const area = areaRef.current;
    if (!area) return;

    const draw = () => {
      const { rounds: allRounds, visible: vis } = layoutRef.current;
      const base = area.getBoundingClientRect();
      const parts: string[] = [];

      allRounds.forEach((roundMatches, r) => {
        if (r === 0) return;
        const prev = allRounds[r - 1];

        roundMatches.forEach((m, j) => {
          if (!vis.has(m.id)) return;
          const pEl = area.querySelector(`[data-mid="${m.id}"]`) as HTMLElement | null;
          if (!pEl) return;

          const pr = pEl.getBoundingClientRect();
          const px = pr.left - base.left;
          const py = pr.top - base.top + pr.height / 2;

          const isOddLower = m.bracket === 'lower' && m.round % 2 === 1;
          const children = isOddLower ? [prev[j]] : [prev[j * 2], prev[j * 2 + 1]];

          for (const c of children) {
            if (!c || !vis.has(c.id)) continue;
            const cEl = area.querySelector(`[data-mid="${c.id}"]`) as HTMLElement | null;
            if (!cEl) continue;

            const cr = cEl.getBoundingClientRect();
            const cx = cr.left - base.left + cr.width;
            const cy = cr.top - base.top + cr.height / 2;
            const midX = cx + (px - cx) / 2;
            const active = !!c.winner_id;
            const stroke = active ? 'rgba(34,197,94,0.55)' : 'rgba(75,85,99,0.6)';

            parts.push(
              `<path d="M${cx} ${cy} H${midX} V${py} H${px}" fill="none" stroke="${stroke}" stroke-width="1.5"` +
              (isOddLower ? ' stroke-dasharray="4 4"' : '') +
              ' stroke-linecap="round" stroke-linejoin="round"/>'
            );
          }
        });
      });

      setLinks(parts.join(''));
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(area);
    return () => ro.disconnect();
  }, [signature]);

  return (
    <div className="mb-10">
      <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
        <span>{icon}</span> {title}
      </h3>

      <div style={{ width }}>
        <div className="flex mb-3" style={{ gap: COL_GAP }}>
          {rounds.map((_, i) => (
            <div
              key={i}
              style={{ width: CARD_W }}
              className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider text-center"
            >
              {labels[i] || `Раунд ${i + 1}`}
            </div>
          ))}
        </div>

        <div ref={areaRef} className="relative" style={{ width, height }}>
          <svg className="absolute inset-0 pointer-events-none" width={width} height={height} dangerouslySetInnerHTML={{ __html: links }} />

          {rounds.map((roundMatches, r) => (
            <div
              key={r}
              className="absolute top-0"
              style={{ left: r * (CARD_W + COL_GAP), width: CARD_W, height }}
            >
              {roundMatches.map((m, j) =>
                visible.has(m.id) ? (
                  <div
                    key={m.id}
                    data-mid={m.id}
                    className="absolute left-0 -translate-y-1/2"
                    style={{ top: `${((j + 0.5) / roundMatches.length) * 100}%` }}
                  >
                    <MatchCard match={m} data={data} isAdmin={isAdmin} placeMap={placeMap} />
                  </div>
                ) : null
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function groupByRound(matches: any[]): any[][] {
  const rounds: Record<number, any[]> = {};
  for (const m of matches) {
    if (!rounds[m.round]) rounds[m.round] = [];
    rounds[m.round].push(m);
  }
  return Object.keys(rounds)
    .sort((a, b) => Number(a) - Number(b))
    .map(r => rounds[Number(r)].sort((a, b) => a.position - b.position));
}

function getUpperRoundLabels(count: number, playerCount: number): string[] {
  const size = nextPow2(playerCount);
  const totalRounds = Math.log2(size);
  const labels: string[] = [];

  for (let i = 0; i < count; i++) {
    const remaining = Math.pow(2, totalRounds - i - 1);
    if (remaining === 1) labels.push('Финал WB');
    else if (remaining === 2) labels.push('Полуфинал WB');
    else labels.push(`1/${remaining}`);
  }
  return labels;
}

function getLowerRoundLabels(count: number): string[] {
  const labels: string[] = [];
  for (let i = 0; i < count; i++) {
    if (i === count - 1) labels.push('Финал LB');
    else if (i === count - 2) labels.push('Полуфинал LB');
    else labels.push(`Раунд ${i + 1}`);
  }
  return labels;
}

function nextPow2(n: number): number {
  let v = 1;
  while (v < n) v <<= 1;
  return v;
}
