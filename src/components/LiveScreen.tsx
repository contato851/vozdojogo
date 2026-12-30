import { Fragment, useState, useEffect, useRef, useCallback } from 'react';
import {
  Play, Pause, RotateCcw, Loader2, Check, Link, RadioTower, X,
  Square, List, Target, ChevronsUpDown, ArrowLeftRight, ArrowUp,
  ArrowDown, ArrowRight, RefreshCw, NotebookPen, Maximize, Minimize, Undo2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { LiveTeam, Player, LiveState } from '../data/types';
import { FORMATIONS } from '../data/formations';
import { MOBILE_FIELD_HEIGHT, defaultFieldPos, flipSides, mobileFieldLayout, mobileMarkerWidth } from '../lib/fieldLayout';
import { formatClock, getClockElapsed, getClockMinute, sortStartersByNumber, teamScore, restoreSnapshot } from '../data/store';
import { useTeamLogo } from '../hooks/useTeamLogo';
import { useIsMobile } from '../hooks/useIsMobile';
import { useWakeLock } from '../hooks/useWakeLock';
import {
  createBroadcast, updateBroadcastState, stopBroadcast,
  getCurrentShareCode, getCurrentBroadcastId, setCurrentBroadcast
} from '../data/broadcast';

// Small inline logo for live screen
function LiveTeamLogo({ teamName, size = 38, logo }: { teamName: string; size?: number; logo?: string | null }) {
  const { logoUrl } = useTeamLogo(teamName, logo);
  const [err, setErr] = useState(false);
  if (!logoUrl || err) return null;
  return (
    <img
      src={logoUrl}
      alt={teamName}
      onError={() => setErr(true)}
      style={{ width: size, height: size, objectFit: 'contain', flexShrink: 0 }}
      loading="lazy"
    />
  );
}

// sandbox: a zona de teste da página de venda usa esta mesma tela, sem
// compartilhar, sem tela cheia e sem prender a tela do aparelho acesa.
export default function LiveScreen({ sandbox = false }: { sandbox?: boolean }) {
  const Heading = sandbox ? 'h2' : 'h1';
  const { match, liveState, setLiveState, showSubs, setShowSubs, showCur, setShowCur, curTab, setCurTab, liveView, setLiveView } = useApp();
  const isMobile = useIsMobile();
  const [mobileTeamTab, setMobileTeamTab] = useState<'teamA' | 'teamB'>('teamA');
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [clockDisplay, setClockDisplay] = useState('00:00');
  const [editingGoal, setEditingGoal] = useState<number | null>(null);
  const [editMinuteValue, setEditMinuteValue] = useState('');
  const [infoTab, setInfoTab] = useState('partida');
  const clockRef = useRef<number>();
  const [shareCode, setShareCode] = useState<string | null>(sandbox ? null : getCurrentShareCode());
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const undoStackRef = useRef<LiveState[]>([]);
  const [canUndo, setCanUndo] = useState(false);

  const ls = liveState;
  useWakeLock(!sandbox);

  useEffect(() => {
    if (!openDropdown) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenDropdown(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openDropdown]);

  const undo = useCallback(() => {
    const last = undoStackRef.current.pop();
    if (!last) return;
    setLiveState(current => current ? restoreSnapshot(current, last) : last);
    setCanUndo(undoStackRef.current.length > 0);
  }, [setLiveState]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest('input, textarea, select');
      if (!typing && (e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo]);

  // Clock tick
  useEffect(() => {
    if (!ls?.clock) return;
    const tick = () => {
      if (ls?.clock) setClockDisplay(formatClock(getClockElapsed(ls.clock)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [ls?.clock?.running, ls?.clock?.startedAt, ls?.clock?.elapsed]);



  useEffect(() => {
    if (shareCode && ls) {
      updateBroadcastState(ls, match);
    }
  }, [ls, shareCode, match]);

  const handleShare = async () => {
    if (shareCode) {
      // Copy link
      const url = `${window.location.origin}/ao-vivo/${shareCode}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      return;
    }
    if (!ls) return;
    setSharing(true);
    try {
      const code = await createBroadcast(match);
      setShareCode(code);
      await updateBroadcastState(ls, match);
      const url = `${window.location.origin}/ao-vivo/${code}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Erro ao compartilhar:', err);
    } finally {
      setSharing(false);
    }
  };

  const handleStopShare = async () => {
    await stopBroadcast();
    setShareCode(null);
  };

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  };


  if (!ls) return null;

  const tA = ls.teamA;
  const tB = ls.teamB;
  const sidesFlipped = !!ls.fieldFlipped;
  const handleFlip = () => setLiveState(prev => prev ? flipSides(prev) : prev);

  const pushUndo = () => {
    undoStackRef.current.push(ls);
    if (undoStackRef.current.length > 20) undoStackRef.current.shift();
    setCanUndo(true);
  };

  const toggleClock = () => {
    setLiveState(prev => {
      if (!prev) return prev;
      const c = { ...prev.clock };
      if (c.running) {
        c.elapsed += Date.now() - (c.startedAt || 0);
        c.startedAt = null;
        c.running = false;
      } else {
        c.startedAt = Date.now();
        c.running = true;
      }
      return { ...prev, clock: c };
    });
  };

  const resetClock = () => {
    if (!window.confirm('Zerar o cronômetro?')) return;
    setLiveState(prev => prev ? { ...prev, clock: { running: false, elapsed: 0, startedAt: null } } : prev);
  };

  const addYellow = (tk: 'teamA' | 'teamB', idx: number) => {
    pushUndo();
    setLiveState(prev => {
      if (!prev) return prev;
      const team = { ...prev[tk], starters: [...prev[tk].starters] };
      const p = { ...team.starters[idx] };
      const next = ((p.yellowCards || 0) + 1) % 3;
      // Segundo amarelo = expulsão automática: some com os amarelos e
      // acende o vermelho, em vez de acumular "2 amarelos + vermelho".
      if (next === 2) {
        p.yellowCards = 0;
        p.redCard = true;
      } else {
        p.yellowCards = next;
      }
      team.starters[idx] = p;
      return { ...prev, [tk]: team };
    });
  };

  const toggleRed = (tk: 'teamA' | 'teamB', idx: number) => {
    pushUndo();
    setLiveState(prev => {
      if (!prev) return prev;
      const team = { ...prev[tk], starters: [...prev[tk].starters] };
      const p = { ...team.starters[idx] };
      p.redCard = !p.redCard;
      team.starters[idx] = p;
      return { ...prev, [tk]: team };
    });
  };

  const addGoal = (tk: 'teamA' | 'teamB', idx: number) => {
    pushUndo();
    setLiveState(prev => {
      if (!prev) return prev;
      const team = { ...prev[tk], starters: [...prev[tk].starters] };
      const p = { ...team.starters[idx] };
      p.goals = (p.goals || 0) + 1;
      team.starters[idx] = p;
      const min = getClockMinute(prev.clock);
      const goalLog = [...prev.goalLog, { team: tk, playerName: p.name, playerNumber: p.number, minute: min }];
      return { ...prev, [tk]: team, goalLog };
    });
  };

  const addOwnGoal = (tk: 'teamA' | 'teamB', idx: number) => {
    pushUndo();
    setLiveState(prev => {
      if (!prev) return prev;
      const p = prev[tk].starters[idx];
      const credited: 'teamA' | 'teamB' = tk === 'teamA' ? 'teamB' : 'teamA';
      const goal = { team: credited, playerName: p.name, playerNumber: p.number, minute: getClockMinute(prev.clock), ownGoal: true };
      return { ...prev, goalLog: [...prev.goalLog, goal] };
    });
    setOpenDropdown(null);
  };

  const removeGoal = (tk: 'teamA' | 'teamB', idx: number) => {
    if ((ls[tk].starters[idx].goals || 0) <= 0) return;
    pushUndo();
    setLiveState(prev => {
      if (!prev) return prev;
      const team = { ...prev[tk], starters: [...prev[tk].starters] };
      const p = { ...team.starters[idx] };
      if ((p.goals || 0) <= 0) return prev;
      p.goals = (p.goals || 0) - 1;
      team.starters[idx] = p;
      const goalLog = [...prev.goalLog];
      let lastIdx = -1;
      for (let i = goalLog.length - 1; i >= 0; i--) { if (!goalLog[i].ownGoal && goalLog[i].team === tk && goalLog[i].playerName === p.name) { lastIdx = i; break; } }
      if (lastIdx >= 0) goalLog.splice(lastIdx, 1);
      return { ...prev, [tk]: team, goalLog };
    });
  };

  const saveGoalMinute = (idx: number) => {
    const val = parseInt(editMinuteValue, 10);
    if (!isNaN(val) && val >= 0) {
      setLiveState(prev => {
        if (!prev) return prev;
        const goalLog = [...prev.goalLog];
        goalLog[idx] = { ...goalLog[idx], minute: val };
        return { ...prev, goalLog };
      });
    }
    setEditingGoal(null);
  };

  const doSub = (tk: 'teamA' | 'teamB', si: number, ri: number) => {
    pushUndo();
    setLiveState(prev => {
      if (!prev) return prev;
      const team = { ...prev[tk], starters: [...prev[tk].starters], reserves: [...prev[tk].reserves], subsOut: [...prev[tk].subsOut] };
      const out = team.starters[si];
      const res = team.reserves[ri];
      let ev = '';
      if ((out.goals || 0) > 0) ev += ` ⚽×${out.goals}`;
      if ((out.yellowCards || 0) > 0) ev += ` 🟨×${out.yellowCards}`;
      if (out.redCard) ev += ' 🟥';
      team.starters[si] = { ...res, subIn: true, yellowCards: 0, redCard: false, goals: 0 };
      if (prev.sortOrder !== 'manual') team.starters = sortStartersByNumber(team.starters);
      team.reserves.splice(ri, 1);
      team.subsOut.push({ ...out, replacedBy: `${res.number} ${res.name}`, eventSummary: ev } as any);
      return { ...prev, [tk]: team };
    });
    setOpenDropdown(null);
  };

  const goalsA = teamScore(ls, 'teamA');
  const goalsB = teamScore(ls, 'teamB');
  const totalSubs = tA.subsOut.length + tB.subsOut.length;
  const goalLog = ls.goalLog || [];
  const clk = ls.clock;

  const formattedDate = match.matchDate
    ? new Date(`${match.matchDate}T00:00:00`).toLocaleDateString('pt-BR')
    : '';
  const filterInfos = (infos: [string, string][]) => infos.filter(x => x[1]) as [string, string][];
  const infoGroups: { id: string; label: string; infos: [string, string][] }[] = [
    {
      id: 'partida', label: 'Partida', infos: filterInfos([
        ['COMPETIÇÃO', match.competition], ['RODADA', match.round],
        ['DATA', [formattedDate, match.matchTime].filter(Boolean).join(' · ')],
        ['ESTÁDIO', match.stadium],
      ])
    },
    {
      id: 'arbitragem', label: 'Arbitragem', infos: filterInfos([
        ['ÁRBITRO', match.referee], ['ASSISTENTE 1', match.assistant1],
        ['ASSISTENTE 2', match.assistant2], ['VAR', match.var_ref],
        ['QUARTO ÁRBITRO', match.fourthReferee],
      ])
    },
    {
      id: 'transmissao', label: 'Transmissão', infos: filterInfos([
        ['REPORTAGEM', match.reporter], ['COMENTARISTA 1', match.commentator1],
        ['COMENTARISTA 2', match.commentator2],
      ])
    },
  ].filter(g => g.infos.length > 0);

  return (
    <div style={{ animation: 'vdj-enter var(--dur-base) var(--ease-out)', background: 'var(--bg)' }}>
      <Heading className="sr-only">Ao vivo: {tA.name || 'Time A'} contra {tB.name || 'Time B'}</Heading>
      {/* Placar e cronômetro. No celular ficam presos no topo: o narrador
          não pode perder o tempo de vista ao descer pelo elenco. */}
      <div style={isMobile ? { position: 'sticky', top: 0, zIndex: 600, background: 'var(--bg)', padding: '6px 0', marginTop: -6 } : undefined}>
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)',
          padding: isMobile ? '8px 6px' : '10px 12px',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: isMobile ? 4 : 8,
        }}>
          {/* Team A */}
          <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: isMobile ? 6 : 8 }}>
            <LiveTeamLogo teamName={tA.name} logo={tA.logo} size={isMobile ? 34 : 80} />
            <div aria-label={`Gols do ${tA.name || 'time A'}`} style={{ fontFamily: 'var(--font-head)', fontSize: isMobile ? 34 : 48, fontWeight: 700, letterSpacing: 2, lineHeight: 1 }}>
              {goalsA}
            </div>
          </div>

          {/* Clock center */}
          <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: isMobile ? 6 : 12, padding: isMobile ? '4px 4px 4px 10px' : '6px 16px', background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 'var(--radius)' }}>
            <span role="timer" aria-label="Cronômetro" style={{ fontFamily: 'var(--font-head)', fontSize: isMobile ? 30 : 36, fontWeight: 600, letterSpacing: isMobile ? 1 : 4, minWidth: isMobile ? 70 : 90, textAlign: 'center', fontVariantNumeric: 'tabular-nums', color: clk.running ? 'var(--green)' : 'var(--text2)' }}>
              {clockDisplay}
            </span>
            <div style={{ display: 'flex', gap: 4, flexDirection: 'column' }}>
              <button onClick={toggleClock} aria-label={clk.running ? 'Pausar cronômetro' : 'Iniciar cronômetro'} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                fontSize: 12, padding: isMobile ? 0 : '4px 12px', width: isMobile ? 42 : 'auto', height: isMobile ? 34 : 'auto',
                borderRadius: 'var(--radius)', cursor: 'pointer',
                fontFamily: 'var(--font-body)', fontWeight: 700, letterSpacing: 0.5, whiteSpace: 'nowrap',
                border: `1px solid ${clk.running ? 'rgba(255,215,64,0.45)' : 'var(--green)'}`,
                background: clk.running ? 'rgba(255,215,64,0.14)' : 'var(--green)',
                color: clk.running ? 'var(--gold)' : 'var(--green-text)'
              }}>
                {clk.running ? <Pause size={isMobile ? 16 : 12} /> : <Play size={isMobile ? 16 : 12} />}
                {!isMobile && (clk.running ? 'PAUSAR' : 'INICIAR')}
              </button>
              <button onClick={resetClock} aria-label="Zerar cronômetro" style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                fontSize: 12, padding: isMobile ? 0 : '4px 12px', width: isMobile ? 42 : 'auto', height: isMobile ? 28 : 'auto',
                borderRadius: 'var(--radius)', cursor: 'pointer',
                fontFamily: 'var(--font-body)', fontWeight: 700, border: '1px solid var(--border)',
                background: 'var(--bg3)', color: 'var(--text2)',
                letterSpacing: 0.5, whiteSpace: 'nowrap'
              }}>
                <RotateCcw size={isMobile ? 14 : 12} />{!isMobile && ' ZERAR'}
              </button>
            </div>
          </div>

          {/* Team B */}
          <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: isMobile ? 6 : 8 }}>
            <div aria-label={`Gols do ${tB.name || 'time B'}`} style={{ fontFamily: 'var(--font-head)', fontSize: isMobile ? 34 : 48, fontWeight: 700, letterSpacing: 2, lineHeight: 1 }}>
              {goalsB}
            </div>
            <LiveTeamLogo teamName={tB.name} logo={tB.logo} size={isMobile ? 34 : 80} />
          </div>
        </div>
      </div>

      {/* Gols e ações */}
      <div style={{ marginTop: isMobile ? 0 : 8, marginBottom: 12 }}>
        {/* Goals log */}
        {goalLog.length > 0 && (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 4 }}>
            <div style={{ flex: 1, textAlign: 'center' }}>
              {goalLog.map((g, i) => ({ g, i })).filter(({ g }) => g.team === 'teamA').map(({ g, i }) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, fontSize: 12, color: 'var(--text2)', lineHeight: 1.6 }}>
                  ⚽ <strong style={{ color: 'var(--text)' }}>{g.playerName}</strong>{g.ownGoal && ' (contra)'}
                  {editingGoal === i ? (
                    <input
                      autoFocus type="number" min={0} value={editMinuteValue} aria-label="Minuto do gol"
                      onChange={e => setEditMinuteValue(e.target.value)}
                      onBlur={() => saveGoalMinute(i)}
                      onKeyDown={e => { if (e.key === 'Enter') saveGoalMinute(i); if (e.key === 'Escape') setEditingGoal(null); }}
                      style={{
                        width: 36, fontSize: 12, padding: '1px 3px', background: 'var(--bg3)',
                        border: '1px solid var(--green)', borderRadius: 4, color: 'var(--text)'
                      }}
                    />
                  ) : (
                    <button
                      onClick={() => { setEditingGoal(i); setEditMinuteValue(String(g.minute)); }}
                      title="Corrigir o minuto"
                      aria-label={`Gol de ${g.playerName} aos ${g.minute} minutos. Corrigir o minuto`}
                      style={{ color: 'var(--green)', fontSize: 12, cursor: 'pointer', textDecoration: 'underline dotted', background: 'none', border: 'none', padding: '2px 4px' }}
                    >{g.minute}'</button>
                  )}
                </div>
              ))}
            </div>
            <div style={{ flexShrink: 0, width: isMobile ? 12 : 140 }} />
            <div style={{ flex: 1, textAlign: 'center' }}>
              {goalLog.map((g, i) => ({ g, i })).filter(({ g }) => g.team === 'teamB').map(({ g, i }) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, fontSize: 12, color: 'var(--text2)', lineHeight: 1.6 }}>
                  ⚽ <strong style={{ color: 'var(--text)' }}>{g.playerName}</strong>{g.ownGoal && ' (contra)'}
                  {editingGoal === i ? (
                    <input
                      autoFocus type="number" min={0} value={editMinuteValue} aria-label="Minuto do gol"
                      onChange={e => setEditMinuteValue(e.target.value)}
                      onBlur={() => saveGoalMinute(i)}
                      onKeyDown={e => { if (e.key === 'Enter') saveGoalMinute(i); if (e.key === 'Escape') setEditingGoal(null); }}
                      style={{
                        width: 36, fontSize: 12, padding: '1px 3px', background: 'var(--bg3)',
                        border: '1px solid var(--green)', borderRadius: 4, color: 'var(--text)'
                      }}
                    />
                  ) : (
                    <button
                      onClick={() => { setEditingGoal(i); setEditMinuteValue(String(g.minute)); }}
                      title="Corrigir o minuto"
                      aria-label={`Gol de ${g.playerName} aos ${g.minute} minutos. Corrigir o minuto`}
                      style={{ color: 'var(--green)', fontSize: 12, cursor: 'pointer', textDecoration: 'underline dotted', background: 'none', border: 'none', padding: '2px 4px' }}
                    >{g.minute}'</button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
        {/* Share button + fullscreen -- desktop only, not useful/worth the
            space on a phone screen */}
        {!isMobile && <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 10 }}>
              {!sandbox && <button
                onClick={handleShare}
                disabled={sharing}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  fontSize: 12, padding: '6px 16px', borderRadius: 'var(--radius)', cursor: 'pointer',
                  fontFamily: 'var(--font-body)', fontWeight: 700, letterSpacing: 0.5,
                  border: `1px solid ${shareCode ? 'var(--green)' : 'var(--border2)'}`,
                  background: shareCode ? 'var(--green-dim)' : 'var(--bg3)',
                  color: shareCode ? 'var(--green)' : 'var(--text2)'
                }}
              >
                {sharing ? <><Loader2 size={13} className="animate-spin" /> Gerando...</>
                  : copied ? <><Check size={13} /> Link copiado!</>
                  : shareCode ? <><Link size={13} /> Copiar Link</>
                  : <><RadioTower size={13} /> Compartilhar Ao Vivo</>}
              </button>}
              {shareCode && (
                <button
                  onClick={handleStopShare}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 5,
                    fontSize: 12, padding: '6px 12px', borderRadius: 'var(--radius)', cursor: 'pointer',
                    fontFamily: 'var(--font-body)', fontWeight: 700,
                    border: '1px solid rgba(214,40,34,0.25)', background: 'rgba(214,40,34,0.08)',
                    color: 'var(--red)'
                  }}
                >
                  <X size={13} /> Encerrar
                </button>
              )}
          <button
            onClick={undo}
            disabled={!canUndo}
            title="Desfazer o último lance (Ctrl ou Cmd + Z)"
            className="btn-ghost"
            style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, padding: '6px 16px', opacity: canUndo ? 1 : 0.5, cursor: canUndo ? 'pointer' : 'default' }}
          >
            <Undo2 size={13} /> Desfazer
          </button>
          {!sandbox && <button
            onClick={toggleFullscreen}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              fontSize: 12, padding: '6px 16px', borderRadius: 'var(--radius)', cursor: 'pointer',
              fontFamily: 'var(--font-body)', fontWeight: 700, letterSpacing: 0.5,
              border: '1px solid var(--border2)', background: 'var(--bg3)', color: 'var(--text2)'
            }}
          >
            {isFullscreen ? <><Minimize size={13} /> Sair da Tela Cheia</> : <><Maximize size={13} /> Tela Cheia</>}
          </button>}
        </div>}

        {/* Mobile has no right-click, so goal removal (and any other
            event) is undone via this instead */}
        {isMobile && (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 10 }}>
            <button onClick={undo} disabled={!canUndo} style={{
              display: 'flex', alignItems: 'center', gap: 6,
              fontSize: 12, padding: '6px 16px', borderRadius: 'var(--radius)',
              cursor: canUndo ? 'pointer' : 'default',
              fontFamily: 'var(--font-body)', fontWeight: 700, letterSpacing: 0.5,
              border: '1px solid var(--border2)', background: 'var(--bg3)',
              color: canUndo ? 'var(--text2)' : 'var(--text3)',
              opacity: canUndo ? 1 : 0.5
            }}>
              <Undo2 size={13} /> Desfazer
            </button>
          </div>
        )}
      </div>

      {/* Match info block */}
      {infoGroups.length > 0 && (() => {
        const activeGroup = infoGroups.find(g => g.id === infoTab) || infoGroups[0];
        return (
          <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '8px 16px 10px', marginBottom: 12 }}>
            {infoGroups.length > 1 && (
              <div style={{ display: 'flex', gap: 4, justifyContent: 'center', marginBottom: 8 }}>
                {infoGroups.map(g => (
                  <button key={g.id} onClick={() => setInfoTab(g.id)} style={{
                    fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 'var(--radius)', cursor: 'pointer',
                    fontFamily: 'var(--font-body)', letterSpacing: 0.5, border: 'none',                    background: activeGroup.id === g.id ? 'var(--green-dim)' : 'var(--bg3)',
                    color: activeGroup.id === g.id ? 'var(--green)' : 'var(--text3)'
                  }}>
                    {g.label}
                  </button>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '12px 20px' }}>
              {activeGroup.infos.map(([l, v]) => (
                <div key={l} style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1.5, fontWeight: 700, textTransform: 'uppercase' }}>{l}</div>
                  <div style={{ fontSize: 12, color: 'var(--text2)', fontWeight: 500 }}>{v}</div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Hint */}
      <div style={{ textAlign: 'center', marginBottom: 10, fontSize: 12, color: 'var(--text3)', lineHeight: 1.6 }}>
        {liveView === 'field' ? (
          'Visualização tática · Eventos e substituições na vista Lista'
        ) : isMobile ? (
          'Toque no nome do jogador para substituir ou marcar gol contra.'
        ) : (
          <>
            <Square size={9} fill="var(--yellow-card)" stroke="none" style={{ display: 'inline', verticalAlign: 'middle' }} />{' '}
            <Square size={9} fill="var(--red)" stroke="none" style={{ display: 'inline', verticalAlign: 'middle' }} />{' '}
            ⚽ Ícones para marcar eventos · Nome ou <ChevronsUpDown size={10} style={{ display: 'inline', verticalAlign: 'middle' }} /> para substituir ou marcar gol contra · Clique direito no ⚽ remove gol
          </>
        )}
      </div>

      {/* View toggle */}
      <div style={{ display: 'flex', gap: 4, justifyContent: 'center', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap' }}>
        <ViewBtn active={liveView === 'list'} onClick={() => setLiveView('list')}><List size={12} /> Lista</ViewBtn>
        <ViewBtn active={liveView === 'field'} onClick={() => setLiveView('field')}><Target size={12} /> Campo Tático</ViewBtn>
        {liveView === 'list' && (
          <button onClick={handleFlip} className="btn-ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, padding: '3px 10px' }}>
            <ArrowLeftRight size={10} /> Inverter lados
          </button>
        )}
      </div>

      {liveView === 'field' ? (
        <TacticalField ls={ls} setLiveState={setLiveState} match={match} />
      ) : isMobile ? (
        <>
          {/* Mobile: one team's lineup at a time, switched via tabs -- two
              full 11-player lists stacked would be an extremely long scroll */}
          <div style={{ display: 'flex', gap: 4, marginBottom: 10 }}>
            {(sidesFlipped ? ['teamB', 'teamA'] : ['teamA', 'teamB'] as const).map(tk => (
              <MobileTeamTab key={tk} active={mobileTeamTab === tk} onClick={() => setMobileTeamTab(tk)} team={tk === 'teamA' ? tA : tB} />
            ))}
          </div>
          <div style={{ marginBottom: 10 }}>
            <LiveTeamCard team={mobileTeamTab === 'teamA' ? tA : tB} tk={mobileTeamTab} openDropdown={openDropdown} setOpenDropdown={setOpenDropdown}
              addYellow={addYellow} toggleRed={toggleRed} addGoal={addGoal} addOwnGoal={addOwnGoal} removeGoal={removeGoal} doSub={doSub} sortOrder={ls.sortOrder} />
          </div>
        </>
      ) : (
        <div style={{ display: 'flex', gap: 14, marginBottom: 10 }}>
          {(sidesFlipped ? ['teamB', 'teamA'] : ['teamA', 'teamB'] as const).map(tk => (
            <div key={tk} style={{ flex: 1 }}>
              <LiveTeamCard team={tk === 'teamA' ? tA : tB} tk={tk} openDropdown={openDropdown} setOpenDropdown={setOpenDropdown}
                addYellow={addYellow} toggleRed={toggleRed} addGoal={addGoal} addOwnGoal={addOwnGoal} removeGoal={removeGoal} doSub={doSub} sortOrder={ls.sortOrder} />
            </div>
          ))}
        </div>
      )}

      {/* Banks */}
      <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: 14, marginBottom: 12 }}>
        {(sidesFlipped ? [tB, tA] : [tA, tB]).map((t, i) => (
          <div key={i} style={{ flex: 1, background: 'var(--bg2)', borderRadius: 'var(--radius)', padding: '10px 12px', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: 11, color: 'var(--text3)', letterSpacing: 1.5, fontWeight: 700, marginBottom: 6 }}>
              BANCO — {t.name || (t === tA ? 'TIME A' : 'TIME B')} ({t.reserves.length})
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
              {t.reserves.length ? t.reserves.map((r, j) => (
                <span key={j} style={{ background: 'var(--bg3)', padding: '2px 6px', borderRadius: 'var(--radius)', fontSize: 12, color: 'var(--text2)', fontWeight: 500 }}>
                  {r.number} {r.name}
                </span>
              )) : <span style={{ fontSize: 12, color: 'var(--text3)', fontStyle: 'italic' }}>Sem reservas</span>}
            </div>
          </div>
        ))}
      </div>

      {/* Action buttons */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginBottom: 12 }}>
        <button onClick={() => { setShowSubs(!showSubs); setShowCur(false); }} style={{
          display: 'flex', alignItems: 'center', gap: 5,
          fontSize: 12, padding: '6px 14px', borderRadius: 'var(--radius)', cursor: 'pointer',
          fontFamily: 'var(--font-body)', fontWeight: 600,          border: `1px solid ${totalSubs ? 'rgba(214,40,34,0.2)' : 'var(--border)'}`,
          background: totalSubs ? 'rgba(214,40,34,0.06)' : 'var(--bg3)',
          color: totalSubs ? 'var(--red)' : 'var(--text2)'
        }}>
          <RefreshCw size={11} /> Substituições ({totalSubs})
        </button>
        <button onClick={() => { setShowCur(!showCur); setShowSubs(false); }} style={{
          display: 'flex', alignItems: 'center', gap: 5,
          fontSize: 12, padding: '6px 14px', borderRadius: 'var(--radius)', cursor: 'pointer',
          fontFamily: 'var(--font-body)', fontWeight: 600,          border: `1px solid ${showCur ? 'var(--green)' : 'var(--border)'}`,
          background: showCur ? 'var(--green-dim)' : 'var(--bg3)',
          color: showCur ? 'var(--green)' : 'var(--text2)'
        }}>
          <NotebookPen size={11} /> Curiosidades
        </button>
      </div>

      {/* Subs log */}
      {showSubs && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 20, marginBottom: 10 }}>
          {totalSubs > 0 ? (
            <>
              <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: 1.5, color: 'var(--text3)', textTransform: 'uppercase', marginBottom: 8 }}>Substituições Realizadas</div>
              <div style={{ display: 'flex', gap: 16 }}>
                {[tA, tB].filter(t => t.subsOut.length > 0).map((t, i) => (
                  <div key={i} style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, color: 'var(--text)', fontWeight: 700, marginBottom: 4 }}>{t.name}</div>
                    {t.subsOut.map((p, j) => (
                      <div key={j} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '3px 0', fontSize: 12, color: 'var(--text2)' }}>
                        <ArrowDown size={11} color="var(--red)" />
                        <strong style={{ color: 'var(--text)' }}>{p.number}</strong> {p.name}{p.eventSummary}
                        <ArrowRight size={11} color="var(--text3)" />
                        <span style={{ display: 'flex', alignItems: 'center', gap: 3, color: 'var(--green)', fontSize: 12 }}><ArrowUp size={11} /> {p.replacedBy}</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div style={{ textAlign: 'center' }}>
              <span style={{ color: 'var(--text3)', fontSize: 12 }}>Nenhuma substituição ainda.</span>
            </div>
          )}
        </div>
      )}

      {/* Curiosities panel */}
      {showCur && (
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: 20 }}>
          <div style={{ display: 'flex', gap: 4, justifyContent: 'center', marginBottom: 12 }}>
            {[{ id: 'geral', t: { name: 'GERAL' } }, { id: 'a', t: tA }, { id: 'b', t: tB }].map(tab => (
              <button key={tab.id} onClick={() => setCurTab(tab.id)} style={{
                fontSize: 14, fontWeight: 700, padding: '7px 24px', borderRadius: 'var(--radius)', cursor: 'pointer',
                fontFamily: 'var(--font-head)', letterSpacing: 2, border: 'none',                background: curTab === tab.id ? 'var(--green-dim)' : 'var(--bg3)',
                color: curTab === tab.id ? 'var(--green)' : 'var(--text3)'
              }}>
                {tab.t.name}
              </button>
            ))}
          </div>
          <div style={{ whiteSpace: 'pre-wrap', color: 'var(--text2)', fontSize: 13, lineHeight: 1.8, padding: 8, minHeight: 60 }}>
            {(curTab === 'geral' ? match.generalNotes : curTab === 'a' ? match.teamA.curiosities : match.teamB.curiosities) || (
              <span style={{ color: 'var(--text3)', fontStyle: 'italic' }}>Sem anotações. Adicione na aba Notas.</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Live Team Card (List View) ── */
function LiveTeamCard({ team, tk, openDropdown, setOpenDropdown, addYellow, toggleRed, addGoal, addOwnGoal, removeGoal, doSub, sortOrder }: {
  team: LiveTeam; tk: 'teamA' | 'teamB';
  openDropdown: string | null; setOpenDropdown: (v: string | null) => void;
  addYellow: (tk: 'teamA' | 'teamB', i: number) => void;
  toggleRed: (tk: 'teamA' | 'teamB', i: number) => void;
  addGoal: (tk: 'teamA' | 'teamB', i: number) => void;
  addOwnGoal: (tk: 'teamA' | 'teamB', i: number) => void;
  removeGoal: (tk: 'teamA' | 'teamB', i: number) => void;
  doSub: (tk: 'teamA' | 'teamB', si: number, ri: number) => void;
  sortOrder: string;
}) {
  const side = tk === 'teamA' ? 'left' : 'right';
  const navigate = useNavigate();

  return (
    <div>
      <div style={{ borderRadius: 'var(--radius)', overflow: 'hidden', background: '#fff' }}>
        <div style={{ display: 'flex', height: 5 }}>
          <div style={{ flex: 1, background: team.color }} />
          <div style={{ flex: 1, background: team.accent }} />
        </div>
        <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          <LiveTeamLogo teamName={team.name} logo={team.logo} size={28} />
          <h2 style={{ fontFamily: 'var(--font-head)', fontSize: 26, fontWeight: 700, letterSpacing: 3, color: '#030016' }}>{team.name || (tk === 'teamA' ? 'TIME A' : 'TIME B')}</h2>
        </div>
      </div>
      <div style={{ background: 'var(--bg3)', borderRadius: 'var(--radius)' }}>
        {team.coach && (
          <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 11, letterSpacing: 1.5, color: 'var(--text3)', fontWeight: 700 }}>TÉCNICO:</span>
            <span style={{ color: 'var(--text)', fontSize: 12, fontWeight: 600 }}>{team.coach}</span>
          </div>
        )}
        {team.starters.length === 0 && (
          <div style={{ padding: '24px 16px', textAlign: 'center' }}>
            <p style={{ fontSize: 13, color: 'var(--text2)', lineHeight: 1.6, marginBottom: 12 }}>
              Nenhum jogador escalado. O que você preencher na Escalação aparece aqui na hora.
            </p>
            <button className="btn-ghost" onClick={() => navigate('/escalacao')}>Escalar agora</button>
          </div>
        )}
        {team.starters.map((p, idx) => {
          const did = `${side}-${idx}`;
          const isOpen = openDropdown === did;
          const yc = (p.yellowCards || 0);

          return (
            <div key={p.id} style={{
              display: 'flex', alignItems: 'center', padding: '6px 12px',
              borderBottom: '1px solid var(--border)', cursor: 'pointer',
              userSelect: 'none', position: 'relative',
              background: isOpen ? 'rgba(0,122,67,0.08)' : p.subIn ? 'rgba(0,122,67,0.05)' : 'transparent'
            }}>
              <span style={{ position: 'relative', marginRight: 10, flexShrink: 0 }}>
                <span style={{
                  width: 32, height: 32, borderRadius: 'var(--radius)', display: 'flex',
                  alignItems: 'center', justifyContent: 'center', fontWeight: 700,
                  fontSize: 15, fontFamily: 'var(--font-head)',
                  letterSpacing: 1, background: 'var(--bg3)', color: 'var(--text)'
                }}>{p.number}</span>
                {idx === 0 && (
                  <span title="Goleiro" style={{
                    position: 'absolute', top: -5, left: -3, fontSize: 11, fontWeight: 700,
                    color: 'var(--text3)', background: 'var(--bg2)', padding: '0 3px',
                    borderRadius: 3, lineHeight: 1.4, pointerEvents: 'none'
                  }}>G</span>
                )}
              </span>
              <button
                onClick={e => { e.stopPropagation(); setOpenDropdown(isOpen ? null : did); }}
                aria-expanded={isOpen}
                title="Substituir ou marcar gol contra"
                style={{
                  fontSize: 14, fontWeight: 600, flex: 1, minWidth: 0, minHeight: 32, whiteSpace: 'nowrap',
                  overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'left',
                  cursor: 'pointer', background: 'none', border: 'none', color: 'var(--text)',
                  fontFamily: 'var(--font-body)', opacity: p.redCard ? 0.4 : 1
                }}
              >{p.name}</button>
              {p.subIn && (
                <span style={{
                  display: 'flex', alignItems: 'center', gap: 2,
                  fontSize: 11, color: 'var(--green)', fontWeight: 700,
                  background: 'var(--green-dim)', padding: '2px 6px', borderRadius: 'var(--radius)',
                  marginLeft: 4, flexShrink: 0, letterSpacing: 0.5
                }}><ArrowUp size={9} /> ENTROU</span>
              )}
              <div style={{ display: 'flex', gap: 3, marginLeft: 'auto', marginRight: 4, flexShrink: 0 }}>
                <EvBtn label={`Cartão amarelo para ${p.name}`} active={yc > 0} activeClass={yc >= 2 ? 'y2' : 'y'} onClick={e => { e.stopPropagation(); addYellow(tk, idx); }}>
                  <Square size={11} fill="var(--yellow-card)" stroke="none" />{yc > 1 && <span className="ev-count">{yc}</span>}
                </EvBtn>
                <EvBtn label={`Cartão vermelho para ${p.name}`} active={!!p.redCard} activeClass="r" onClick={e => { e.stopPropagation(); toggleRed(tk, idx); }}><Square size={11} fill="var(--red)" stroke="none" /></EvBtn>
                <EvBtn label={`Gol de ${p.name}`} active={(p.goals || 0) > 0} activeClass="g"
                  onClick={e => { e.stopPropagation(); addGoal(tk, idx); }}
                  onContextMenu={e => { e.preventDefault(); e.stopPropagation(); removeGoal(tk, idx); }}
                >
                  ⚽{(p.goals || 0) > 0 && <span className="ev-count">{p.goals}</span>}
                </EvBtn>
              </div>
              <button
                onClick={e => { e.stopPropagation(); setOpenDropdown(isOpen ? null : did); }}
                tabIndex={-1} aria-hidden="true"
                style={{ display: 'flex', background: 'none', border: 'none', padding: '6px 2px', color: isOpen ? 'var(--green)' : 'var(--text3)', marginLeft: 4, flexShrink: 0, cursor: 'pointer' }}
              ><ChevronsUpDown size={15} /></button>

              {/* Dropdown */}
              {isOpen && (
                <div onClick={e => e.stopPropagation()} style={{
                  position: 'absolute', top: '100%', left: 4, right: 4,
                  background: 'var(--bg2)', border: '1px solid var(--green)',
                  borderRadius: 'var(--radius)', zIndex: 1000, maxHeight: 240,
                  overflowY: 'auto', boxShadow: '0 10px 30px rgba(20,23,28,.18)',
                  animation: 'vdj-drop var(--dur-fast) var(--ease-out)'
                }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 5,
                    padding: '6px 12px', fontSize: 11, color: 'var(--text2)',
                    letterSpacing: 1, fontWeight: 700, textTransform: 'uppercase',
                    borderBottom: '1px solid var(--border)', background: 'var(--green-dim)'
                  }}>
                    <RefreshCw size={10} /> Substituir <strong style={{ color: 'var(--text)' }}>{p.name}</strong> por:
                  </div>
                  <button
                    onClick={() => addOwnGoal(tk, idx)}
                    style={{ width: '100%', textAlign: 'left', padding: '10px 12px', background: 'transparent', border: 'none', borderBottom: '1px solid var(--border)', color: 'var(--text)', fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-body)', cursor: 'pointer' }}
                  >
                    ⚽ Marcar gol contra de {p.name}
                  </button>
                  {team.reserves.map((r, ri) => (
                    <button key={r.id} onClick={() => doSub(tk, idx, ri)} className="vdj-row" style={{
                      display: 'flex', alignItems: 'center', width: '100%', padding: '8px 12px', cursor: 'pointer',
                      border: 'none', borderBottom: '1px solid var(--border)', color: 'var(--text)',
                      textAlign: 'left', fontFamily: 'var(--font-body)'
                    }}>
                      <span style={{
                        width: 28, height: 28, borderRadius: 'var(--radius)', background: 'var(--bg3)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontWeight: 700, fontSize: 13, fontFamily: 'var(--font-head)', marginRight: 10
                      }}>{r.number}</span>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>{r.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Event Button ── */
function EvBtn({ label, active, activeClass, onClick, onContextMenu, children }: {
  label: string; active: boolean; activeClass: string;
  onClick: (e: React.MouseEvent) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  children: React.ReactNode;
}) {
  const bgMap: Record<string, string> = {
    y: 'rgba(255,204,0,0.2)', y2: 'rgba(255,204,0,0.4)',
    r: 'rgba(214,40,34,0.2)',
    g: 'rgba(0,122,67,0.12)'
  };
  const shadowMap: Record<string, string> = {
    y: '0 0 6px rgba(255,204,0,0.3)', y2: '0 0 10px rgba(255,204,0,0.4)',
    r: '0 0 6px rgba(214,40,34,0.25)',
    g: '0 0 6px rgba(0,122,67,0.25)'
  };
  const isMobile = useIsMobile();
  const size = isMobile ? 34 : 28;

  return (
    <button onClick={onClick} onContextMenu={onContextMenu} aria-label={label} title={label} aria-pressed={active} style={{
      width: size, height: size, borderRadius: 'var(--radius)', border: 'none', cursor: 'pointer',
      fontSize: isMobile ? 15 : 12, display: 'flex', alignItems: 'center', justifyContent: 'center',
      position: 'relative', lineHeight: 1,
      background: active ? bgMap[activeClass] : 'rgba(20,23,28,0.04)',
      opacity: active ? 1 : (activeClass === 'g' ? 0.4 : 0.6),
      boxShadow: active ? shadowMap[activeClass] : 'none'
    }}>
      {children}
    </button>
  );
}

/* ── Tactical Field ── */
function TacticalField({ ls, setLiveState, match }: { ls: LiveState; setLiveState: React.Dispatch<React.SetStateAction<LiveState | null>>; match: any }) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ el: HTMLElement; key: string } | null>(null);

  const tA = ls.teamA;
  const tB = ls.teamB;
  const formA = FORMATIONS[tA.formation || match.teamA.formation || '4-4-2'] || FORMATIONS['4-4-2'];
  const formB = FORMATIONS[tB.formation || match.teamB.formation || '4-4-2'] || FORMATIONS['4-4-2'];
  const flipped = !!ls.fieldFlipped;

  const leftTeam = flipped ? tB : tA;
  const rightTeam = flipped ? tA : tB;
  const leftForm = flipped ? formB : formA;
  const rightForm = flipped ? formA : formB;
  const leftPrefix = flipped ? 'b' : 'a';
  const rightPrefix = flipped ? 'a' : 'b';

  // No celular o campo fica em pé; fieldPos continua salvo no formato deitado.
  const isMobile = useIsMobile();
  const layout = isMobile ? mobileFieldLayout(leftForm, rightForm) : null;

  const getPos = (key: string, form: { pos: [number, number][] }, idx: number, isRight: boolean) => {
    const saved = ls.fieldPos[key] || (idx < form.pos.length ? defaultFieldPos(form.pos[idx], isRight) : { x: 50, y: 50 });
    return layout ? layout.toScreen(saved) : saved;
  };

  const handlePointerDown = (e: React.MouseEvent | React.TouchEvent, key: string) => {
    const el = (e.target as HTMLElement).closest('[data-pk]') as HTMLElement;
    if (!el || !fieldRef.current) return;
    e.preventDefault();
    el.style.zIndex = '100';
    dragRef.current = { el, key };

    const onMove = (ev: MouseEvent | TouchEvent) => {
      if (!dragRef.current || !fieldRef.current) return;
      ev.preventDefault();
      const rect = fieldRef.current.getBoundingClientRect();
      const pos = 'touches' in ev ? { x: ev.touches[0].clientX, y: ev.touches[0].clientY } : { x: ev.clientX, y: ev.clientY };
      let px = ((pos.x - rect.left) / rect.width) * 100;
      let py = ((pos.y - rect.top) / rect.height) * 100;
      px = Math.max(1, Math.min(99, px));
      py = Math.max(1, Math.min(99, py));
      dragRef.current.el.style.left = px + '%';
      dragRef.current.el.style.top = py + '%';
    };

    const onUp = () => {
      if (!dragRef.current) return;
      const el = dragRef.current.el;
      const k = dragRef.current.key;
      el.style.zIndex = '10';
      const dropped = { x: parseFloat(el.style.left), y: parseFloat(el.style.top) };
      const saved = layout ? layout.toField(dropped) : dropped;
      setLiveState(prev => {
        if (!prev) return prev;
        return { ...prev, fieldPos: { ...prev.fieldPos, [k]: saved } };
      });
      dragRef.current = null;
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onUp);
    };

    document.addEventListener('mousemove', onMove, { passive: false });
    document.addEventListener('mouseup', onUp);
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onUp);
  };

  const getEventIcons = (p: Player) => {
    const items: React.ReactNode[] = [];
    if ((p.goals || 0) > 0) items.push(
      <span key="g" style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
        ⚽{(p.goals || 0) > 1 ? `×${p.goals}` : ''}
      </span>
    );
    if ((p.yellowCards || 0) > 0) items.push(
      <span key="y" style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
        <Square size={8} fill="var(--yellow-card)" stroke="none" />{(p.yellowCards || 0) > 1 ? `×${p.yellowCards}` : ''}
      </span>
    );
    if (p.redCard) items.push(<Square key="r" size={8} fill="var(--red)" stroke="none" />);
    if (p.subIn) items.push(<ArrowUp key="s" size={9} />);
    return items;
  };

  const resetPos = () => {
    setLiveState(prev => prev ? { ...prev, fieldPos: {} } : prev);
  };

  const renderPlayers = (team: LiveTeam, form: { pos: [number, number][] }, prefix: string, isRight: boolean) => {
    return team.starters.map((p, i) => {
      if (i >= form.pos.length) return null;
      const key = `${prefix}-${i}`;
      const pos = getPos(key, form, i, isRight);
      const evts = getEventIcons(p);
      return (
        <div
          key={key}
          data-pk={key}
          onMouseDown={e => handlePointerDown(e, key)}
          onTouchStart={e => handlePointerDown(e, key)}
          style={{
            position: 'absolute', transform: 'translate(-50%,-50%)', zIndex: 10,
            textAlign: 'center', cursor: 'grab',            userSelect: 'none', left: pos.x + '%', top: pos.y + '%',
            opacity: p.redCard ? 0.4 : 1,
            // Largura fixa no celular: sem isso, o nome de quem está na borda quebra ao meio.
            ...(isMobile && { width: mobileMarkerWidth(form, i) + '%', display: 'flex', flexDirection: 'column', alignItems: 'center', touchAction: 'none' })
          }}
        >
          <div style={{
            width: isMobile ? 28 : 36, height: isMobile ? 28 : 36, margin: '0 auto', borderRadius: '50%', display: 'flex',
            alignItems: 'center', justifyContent: 'center', fontSize: isMobile ? 14 : 18,
            fontWeight: 900, fontFamily: 'var(--font-head)', letterSpacing: 0,
            boxShadow: '0 3px 10px rgba(0,0,0,0.5)',
            border: p.redCard ? '2px solid var(--red)' : '2px solid rgba(255,255,255,0.3)',
            background: team.color, color: team.accent,            lineHeight: 1
          }}>
            {p.number || (i + 1)}
          </div>
          <div style={{
            fontSize: isMobile ? 11 : 12, fontWeight: 700, color: '#fff',
            textShadow: '0 1px 4px rgba(0,0,0,0.8)', margin: '2px auto 0',
            letterSpacing: isMobile ? 0 : 0.3, maxWidth: isMobile ? '100%' : 70, lineHeight: 1.2,
            textAlign: 'center', wordBreak: isMobile ? 'normal' : 'break-word',
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
            overflow: 'hidden', textOverflow: 'ellipsis'
          }}>
            {p.name}
          </div>
          {evts.length > 0 && <div style={{
            display: 'flex', gap: 3, justifyContent: 'center', fontSize: 11, color: '#fff',
            // No celular os eventos viram um selo em cima do círculo, sem ocupar outra linha.
            ...(isMobile && { position: 'absolute', top: -7, left: '50%', transform: 'translateX(-50%)', alignItems: 'center', gap: 2, padding: '1px 3px', borderRadius: 6, background: 'rgba(0,0,0,0.65)', fontSize: 10, lineHeight: 1.2, whiteSpace: 'nowrap' })
          }}>{evts}</div>}
        </div>
      );
    });
  };

  const leftName = flipped ? tB.name : tA.name;
  const rightName = flipped ? tA.name : tB.name;
  const leftLabel = leftForm.label;
  const rightLabel = rightForm.label;

  const line = '2px solid rgba(255,255,255,0.7)';
  const lineFill = 'rgba(255,255,255,0.7)';
  const stripes = (deg: number) => `repeating-linear-gradient(${deg}deg,rgba(0,0,0,0) 0%,rgba(0,0,0,0) 9.09%,rgba(0,0,0,0.04) 9.09%,rgba(0,0,0,0.04) 18.18%)`;
  const teamLabel = (name: string, label: string) => (
    <span>{name}: <strong style={{ color: 'var(--text2)', whiteSpace: 'nowrap' }}>{label}</strong></span>
  );
  const fieldButtons = (
    <div style={{ display: 'flex', gap: 4 }}>
      <button onClick={() => setLiveState(prev => prev ? flipSides(prev) : prev)} className="btn-ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, padding: isMobile ? '7px 12px' : '3px 10px' }}><ArrowLeftRight size={10} /> Inverter lados</button>
      <button onClick={resetPos} className="btn-ghost" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, padding: isMobile ? '7px 12px' : '3px 10px' }}><RotateCcw size={10} /> Resetar</button>
    </div>
  );

  return (
    <div>
      {isMobile && <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text3)', marginBottom: 6 }}>{teamLabel(leftName, leftLabel)}</div>}
      <div style={{ position: 'relative', width: '100%', ...(isMobile ? { maxWidth: 480, height: MOBILE_FIELD_HEIGHT, margin: '0 auto 12px' } : { paddingTop: '62%', margin: '0 0 12px' }), background: '#3a8c3f', borderRadius: 'var(--radius)', overflow: 'hidden', border: '2px solid rgba(255,255,255,0.15)' }}>
        <div key={String(flipped)} ref={fieldRef} style={{ position: 'absolute', inset: 0, animation: 'vdj-fade var(--dur-base) var(--ease-out)' }}>
          {/* Grass stripes */}
          <div style={{ position: 'absolute', inset: 0, background: stripes(isMobile ? 180 : 90) }} />
          {/* Field lines */}
          <div style={{ position: 'absolute', inset: '3%', border: line }} />
          <div style={{ position: 'absolute', ...(isMobile ? { top: '50%', left: '3%', right: '3%', height: 2 } : { left: '50%', top: '3%', bottom: '3%', width: 2 }), background: lineFill }} />
          <div style={{ position: 'absolute', left: '50%', top: '50%', width: isMobile ? '28%' : '16%', paddingTop: isMobile ? '28%' : '16%', transform: 'translate(-50%,-50%)', border: line, borderRadius: '50%' }} />
          <div style={{ position: 'absolute', left: '50%', top: '50%', width: 6, height: 6, background: lineFill, borderRadius: '50%', transform: 'translate(-50%,-50%)' }} />
          {/* Penalty areas */}
          {isMobile ? (
            <Fragment key="em-pe">
              <div style={{ position: 'absolute', top: '3%', left: '22%', right: '22%', height: '12%', border: line, borderTop: 'none' }} />
              <div style={{ position: 'absolute', bottom: '3%', left: '22%', right: '22%', height: '12%', border: line, borderBottom: 'none' }} />
              <div style={{ position: 'absolute', top: '3%', left: '35%', right: '35%', height: '5%', border: line, borderTop: 'none' }} />
              <div style={{ position: 'absolute', bottom: '3%', left: '35%', right: '35%', height: '5%', border: line, borderBottom: 'none' }} />
            </Fragment>
          ) : (
            <Fragment key="deitado">
              <div style={{ position: 'absolute', left: '3%', top: '22%', width: '12%', bottom: '22%', border: line, borderLeft: 'none' }} />
              <div style={{ position: 'absolute', right: '3%', top: '22%', width: '12%', bottom: '22%', border: line, borderRight: 'none' }} />
              <div style={{ position: 'absolute', left: '3%', top: '35%', width: '5%', bottom: '35%', border: line, borderLeft: 'none' }} />
              <div style={{ position: 'absolute', right: '3%', top: '35%', width: '5%', bottom: '35%', border: line, borderRight: 'none' }} />
            </Fragment>
          )}

          {tA.starters.length + tB.starters.length === 0 && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
              <span style={{ background: 'var(--bg)', borderRadius: 'var(--radius)', padding: '8px 14px', fontSize: 13, textAlign: 'center' }}>
                Nenhum jogador escalado ainda.
              </span>
            </div>
          )}
          {/* Players */}
          {renderPlayers(leftTeam, leftForm, leftPrefix, false)}
          {renderPlayers(rightTeam, rightForm, rightPrefix, true)}
        </div>
      </div>

      {/* Formation labels + buttons */}
      {isMobile ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, margin: '-6px 0 10px', fontSize: 12, color: 'var(--text3)' }}>
          {teamLabel(rightName, rightLabel)}
          {fieldButtons}
        </div>
      ) : (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '-8px 8px 10px', fontSize: 12, color: 'var(--text3)' }}>
          <span>{leftName}: <strong style={{ color: 'var(--text2)' }}>{leftLabel}</strong></span>
          {fieldButtons}
          <span><strong style={{ color: 'var(--text2)' }}>{rightLabel}</strong> :{rightName}</span>
        </div>
      )}
    </div>
  );
}

function MobileTeamTab({ active, onClick, team }: { active: boolean; onClick: () => void; team: LiveTeam }) {
  return (
    <button onClick={onClick} aria-pressed={active} style={{
      flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
      padding: '8px 10px', borderRadius: 'var(--radius)', cursor: 'pointer',
      fontFamily: 'var(--font-head)', fontSize: 15, fontWeight: 700, letterSpacing: 1,
      border: `1px solid ${active ? team.color : 'var(--border)'}`,
      background: active ? 'var(--green-dim)' : 'var(--bg3)',
      color: active ? 'var(--text)' : 'var(--text3)'
    }}>
      {team.name}
    </button>
  );
}

function ViewBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={active} style={{
      display: 'flex', alignItems: 'center', gap: 5,
      fontSize: 12, padding: '5px 14px', borderRadius: 'var(--radius)', cursor: 'pointer',
      fontFamily: 'var(--font-body)', fontWeight: 600,      border: `1px solid ${active ? 'var(--green)' : 'var(--border)'}`,
      background: active ? 'var(--green-dim)' : 'var(--bg3)',
      color: active ? 'var(--green)' : 'var(--text3)'
    }}>
      {children}
    </button>
  );
}
