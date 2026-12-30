import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Match, LiveState, SavedLive } from '../data/types';
import {
  genId, newMatchData, saveMatches as saveMatchesToLS, loadMatches, saveLive as saveLiveToLS,
  loadLive, clearLive as clearLiveLS
} from '../data/store';
import { buildLiveTeam, syncLiveState } from '../data/syncLive';

interface AppContextType {
  match: Match;
  setMatch: React.Dispatch<React.SetStateAction<Match>>;
  liveState: LiveState | null;
  setLiveState: React.Dispatch<React.SetStateAction<LiveState | null>>;
  showSubs: boolean;
  setShowSubs: React.Dispatch<React.SetStateAction<boolean>>;
  showCur: boolean;
  setShowCur: React.Dispatch<React.SetStateAction<boolean>>;
  curTab: string;
  setCurTab: React.Dispatch<React.SetStateAction<string>>;
  liveView: string;
  setLiveView: React.Dispatch<React.SetStateAction<string>>;
  saveMatch: () => void;
  saveLiveState: () => void;
  startLive: () => void;
  resetLive: () => void;
  newMatch: () => void;
  exportMatch: () => void;
  importMatch: (file: File) => void;
  savedIndicator: boolean;
}

const AppContext = createContext<AppContextType | null>(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be inside AppProvider');
  return ctx;
}

export function AppProvider({ children, basePath = '' }: { children: React.ReactNode; basePath?: string }) {
  const navigate = useNavigate();

  const [match, setMatch] = useState<Match>(() => {
    const matches = loadMatches();
    return matches.length > 0 ? matches[0] : newMatchData();
  });

  const [liveState, setLiveState] = useState<LiveState | null>(() => {
    const saved = loadLive();
    if (saved && saved.matchId === match.id && saved.state) return saved.state;
    return null;
  });

  const [showSubs, setShowSubs] = useState(() => { const s = loadLive(); return s?.showSubs || false; });
  const [showCur, setShowCur] = useState(() => { const s = loadLive(); return s?.showCur || false; });
  const [curTab, setCurTab] = useState(() => { const s = loadLive(); return s?.curTab || 'a'; });
  const [liveView, setLiveView] = useState(() => { const s = loadLive(); return s?.liveView || 'list'; });
  const [savedIndicator, setSavedIndicator] = useState(false);
  const savedTimeout = useRef<number>();

  const showSaved = useCallback(() => {
    setSavedIndicator(true);
    clearTimeout(savedTimeout.current);
    savedTimeout.current = window.setTimeout(() => setSavedIndicator(false), 1200);
  }, []);

  const saveMatch = useCallback(() => {
    saveMatchesToLS([match]);
    showSaved();
  }, [match, showSaved]);

  // Auto-save match on change
  useEffect(() => {
    saveMatchesToLS([match]);
  }, [match]);

  const saveLiveState = useCallback(() => {
    if (!liveState) return;
    saveLiveToLS({ matchId: match.id, state: liveState, showSubs, showCur, curTab, liveView });
    showSaved();
  }, [liveState, match.id, showSubs, showCur, curTab, liveView, showSaved]);

  // Auto-save live state on change
  useEffect(() => {
    if (liveState) {
      saveLiveToLS({ matchId: match.id, state: liveState, showSubs, showCur, curTab, liveView });
    }
  }, [liveState, match.id, showSubs, showCur, curTab, liveView]);

  // O que muda na Escalação (inclusive jogador adicionado depois do Narrar)
  // chega ao Ao Vivo sem apagar gols, cartões, substituições ou cronômetro.
  // Também roda após o "Desfazer", que restaura uma lista antiga.
  useEffect(() => {
    if (!liveState) return;
    const synced = syncLiveState(match, liveState);
    if (synced !== liveState) setLiveState(synced);
  }, [match, liveState]);

  const startLive = useCallback(() => {
    const sortOrder = match.sortOrder || 'number';
    const newLive: LiveState = {
      sortOrder,
      goalLog: [],
      fieldPos: {},
      fieldFlipped: false,
      clock: { running: false, elapsed: 0, startedAt: null },
      teamA: buildLiveTeam(match.teamA, sortOrder),
      teamB: buildLiveTeam(match.teamB, sortOrder),
    };
    setLiveState(newLive);
    setShowSubs(false);
    setShowCur(false);
    navigate(`${basePath}/ao-vivo`);
  }, [match, navigate, basePath]);

  const resetLive = useCallback(() => {
    if (!window.confirm('Reiniciar a transmissão? Substituições e eventos serão perdidos.')) return;
    setLiveState(null);
    clearLiveLS();
    setTimeout(() => startLive(), 0);
  }, [startLive]);

  const newMatchFn = useCallback(() => {
    if (!window.confirm('Limpar todos os dados e criar uma nova partida?')) return;
    setLiveState(null);
    clearLiveLS();
    const m = newMatchData();
    setMatch(m);
    saveMatchesToLS([m]);
    navigate(`${basePath}/escalacao`);
  }, [navigate, basePath]);

  const exportMatchFn = useCallback(() => {
    const name = `${match.teamA.name || 'TimeA'} x ${match.teamB.name || 'TimeB'}.json`;
    const blob = new Blob([JSON.stringify(match, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  }, [match]);

  const importMatchFn = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        if (parsed && parsed.teamA && parsed.teamB) {
          parsed.id = genId();
          parsed.createdAt = parsed.createdAt || new Date().toISOString();
          setLiveState(null);
          clearLiveLS();
          setMatch(parsed);
          saveMatchesToLS([parsed]);
          navigate(`${basePath}/escalacao`);
        } else {
          alert('Arquivo inválido.');
        }
      } catch (err: any) {
        alert('Erro: ' + err.message);
      }
    };
    reader.readAsText(file);
  }, [navigate, basePath]);

  // beforeunload warning
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (liveState) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [liveState]);

  return (
    <AppContext.Provider value={{
      match, setMatch, liveState, setLiveState,
      showSubs, setShowSubs, showCur, setShowCur, curTab, setCurTab,
      liveView, setLiveView, saveMatch, saveLiveState,
      startLive, resetLive, newMatch: newMatchFn, exportMatch: exportMatchFn,
      importMatch: importMatchFn, savedIndicator
    }}>
      {children}
    </AppContext.Provider>
  );
}

// Partida de mentira para a zona de teste da página de venda: vive só na
// memória. Não lê nem grava nada no aparelho, para não encostar na partida
// de ninguém.
export function SandboxProvider({ match, initialLive, children }: {
  match: Match; initialLive: () => LiveState; children: React.ReactNode;
}) {
  const [liveState, setLiveState] = useState<LiveState | null>(initialLive);
  const [showSubs, setShowSubs] = useState(false);
  const [showCur, setShowCur] = useState(false);
  const [curTab, setCurTab] = useState('a');
  const [liveView, setLiveView] = useState('list');
  const nothing = () => {};

  return (
    <AppContext.Provider value={{
      match, setMatch: nothing, liveState, setLiveState,
      showSubs, setShowSubs, showCur, setShowCur, curTab, setCurTab,
      liveView, setLiveView, saveMatch: nothing, saveLiveState: nothing,
      startLive: nothing, resetLive: nothing, newMatch: nothing, exportMatch: nothing,
      importMatch: nothing, savedIndicator: false,
    }}>
      {children}
    </AppContext.Provider>
  );
}
