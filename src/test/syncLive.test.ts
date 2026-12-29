import { describe, expect, it } from 'vitest';
import { newMatchData } from '../data/store';
import { buildLiveTeam, syncLiveState } from '../data/syncLive';
import { LiveState, Match } from '../data/types';

const goLive = (match: Match): LiveState => ({
  sortOrder: 'number',
  goalLog: [],
  fieldPos: {},
  fieldFlipped: false,
  clock: { running: false, elapsed: 0, startedAt: null },
  teamA: buildLiveTeam(match.teamA, 'number'),
  teamB: buildLiveTeam(match.teamB, 'number'),
});

const fill = (match: Match, list: 'starters' | 'reserves', i: number, number: string, name: string): Match => {
  const players = [...match.teamA[list]];
  players[i] = { ...players[i], number, name };
  return { ...match, teamA: { ...match.teamA, [list]: players } };
};

const names = (s: LiveState) => s.teamA.starters.map(p => p.name);

describe('Escalação depois de tocar em Narrar', () => {
  const base = () => {
    const m = newMatchData();
    m.teamA.name = 'GOIÁS';
    m.teamB.name = 'VILA NOVA';
    return fill(m, 'starters', 1, '5', 'BRUNO');
  };

  it('mostra o jogador adicionado depois, com o goleiro no topo', () => {
    let match = base();
    const live = goLive(match);
    match = fill(match, 'starters', 0, '23', 'TADEU');
    match = fill(match, 'reserves', 0, '12', 'RAFAEL');
    const synced = syncLiveState(match, live);
    expect(names(synced)).toEqual(['TADEU', 'BRUNO']);
    expect(synced.teamA.reserves.map(p => p.name)).toEqual(['RAFAEL']);
    expect(syncLiveState(match, synced)).toBe(synced);
  });

  it('adiciona sem apagar gols e cartões', () => {
    let match = base();
    const live = goLive(match);
    live.teamA.starters[0].goals = 1;
    live.teamA.starters[0].yellowCards = 1;
    match = fill(match, 'starters', 2, '9', 'CARLOS');
    const synced = syncLiveState(match, live);
    expect(names(synced)).toEqual(['BRUNO', 'CARLOS']);
    expect(synced.teamA.starters[0]).toMatchObject({ goals: 1, yellowCards: 1 });
  });

  it('não duplica quando o elenco é carregado de novo', () => {
    const match = base();
    const live = goLive(match);
    live.teamA.starters[0].goals = 2;
    const reloaded = fill(match, 'starters', 1, '5', 'BRUNO');
    reloaded.teamA.starters[1] = { ...reloaded.teamA.starters[1], id: 'outro-id' };
    const synced = syncLiveState(reloaded, live);
    expect(names(synced)).toEqual(['BRUNO']);
    expect(synced.teamA.starters[0]).toMatchObject({ id: 'outro-id', goals: 2 });
  });

  it('não mistura outro time numa narração com lances', () => {
    const match = base();
    const live = goLive(match);
    live.teamA.starters[0].goals = 1;
    const other = fill(match, 'starters', 3, '10', 'DIEGO');
    other.teamA.name = 'ATLÉTICO-GO';
    expect(syncLiveState(other, live)).toBe(live);
  });

  it('quem já saiu substituído não volta', () => {
    const match = base();
    const live = goLive(match);
    const out = live.teamA.starters.pop()!;
    live.teamA.subsOut.push({ ...out, replacedBy: '7 EDU', eventSummary: '' });
    expect(syncLiveState(match, live).teamA.starters).toHaveLength(0);
  });
});
