import { LiveState, LiveTeam, Match, Player, Team } from './types';
import { initPlayerEvents, sortByNumber, sortStartersByNumber } from './store';

// Leva para o "Ao Vivo" o que foi mudado na Escalação depois de tocar em
// Narrar. Devolve o mesmo objeto quando nada muda.

const named = (list: Player[]) => list.filter(p => p.name.trim());
const nameKey = (name: string) => name.trim().toUpperCase();

/** Time do Ao Vivo montado do zero a partir da Escalação. */
export function buildLiveTeam(team: Team, sortOrder: string): LiveTeam {
  const byNumber = sortOrder !== 'manual';
  const starters = initPlayerEvents(named(team.starters));
  // O primeiro da lista é o goleiro: só fica no topo se ele já foi escalado.
  const hasKeeper = !!team.starters[0]?.name.trim();
  return {
    ...team,
    starters: !byNumber ? starters : hasKeeper ? sortStartersByNumber(starters) : sortByNumber(starters),
    reserves: sortByNumber(initPlayerEvents(named(team.reserves))),
    subsOut: [],
  };
}

// Sem gol, cartão ou substituição não há nada a preservar.
function hasEvents(team: LiveTeam): boolean {
  return team.subsOut.length > 0 || [...team.starters, ...team.reserves]
    .some(p => (p.goals || 0) > 0 || (p.yellowCards || 0) > 0 || p.redCard || p.subIn);
}

const signature = (t: LiveTeam) => JSON.stringify([
  t.name, t.coach, t.formation, t.color, t.accent, t.logo ?? null,
  t.starters.map(p => [p.id, p.number, p.name]),
  t.reserves.map(p => [p.id, p.number, p.name]),
]);

function mergeTeam(match: Team, live: LiveTeam, sortOrder: string): LiveTeam {
  const byNumber = sortOrder !== 'manual';
  const pool = [...match.starters, ...match.reserves, ...(match.unlisted || [])];
  const byId = new Map(pool.map(p => [p.id, p]));
  const liveAll = [...live.starters, ...live.reserves, ...live.subsOut];
  const liveIds = new Set(liveAll.map(p => p.id));
  const matchNamed = named([...match.starters, ...match.reserves]);

  // Time escolhido de novo: os jogadores vêm
  // com ids novos, então o mesmo nome é a mesma pessoa.
  const newIds = new Map(
    matchNamed.filter(p => !liveIds.has(p.id)).map(p => [nameKey(p.name), p.id]),
  );

  let changed = live.coach !== match.coach;
  const patch = <T extends Player>(list: T[]) => list.map(p => {
    const id = byId.has(p.id) ? p.id : newIds.get(nameKey(p.name)) ?? p.id;
    const m = byId.get(id);
    if (!m || (id === p.id && m.name === p.name && m.number === p.number)) return p;
    changed = true;
    return { ...p, id, name: m.name, number: m.number };
  });

  let starters = patch(live.starters);
  const patchedReserves = patch(live.reserves);
  const reserves = patchedReserves.filter(p => p.name.trim());
  const subsOut = patch(live.subsOut);
  if (reserves.length !== patchedReserves.length) changed = true;

  const known = new Set([...starters, ...reserves, ...subsOut].map(p => p.id));
  const added = matchNamed.filter(p => !known.has(p.id));
  const addedReserves: Player[] = [];

  if (added.length) {
    changed = true;
    const starterIds = new Set(match.starters.map(p => p.id));
    for (const p of initPlayerEvents(added)) {
      if (starterIds.has(p.id) && starters.length < 11) {
        if (p.id === match.starters[0]?.id) starters = [p, ...starters];
        else starters = [...starters, p];
      } else {
        addedReserves.push(p);
      }
    }
    if (byNumber) starters = sortStartersByNumber(starters);
  }

  if (!changed) return live;
  const allReserves = [...reserves, ...addedReserves];
  return {
    ...live,
    coach: match.coach,
    starters,
    reserves: byNumber && addedReserves.length ? sortByNumber(allReserves) : allReserves,
    subsOut,
  };
}

function syncTeam(match: Team, live: LiveTeam, sortOrder: string): LiveTeam {
  if (!hasEvents(live)) {
    const fresh = buildLiveTeam(match, sortOrder);
    return signature(fresh) === signature(live) ? live : fresh;
  }
  // Trocaram o time no meio da narração: o que está no ar fica como está.
  if (match.name !== live.name) return live;
  return mergeTeam(match, live, sortOrder);
}

export function syncLiveState(match: Match, live: LiveState): LiveState {
  const teamA = syncTeam(match.teamA, live.teamA, live.sortOrder);
  const teamB = syncTeam(match.teamB, live.teamB, live.sortOrder);
  if (teamA === live.teamA && teamB === live.teamB) return live;
  return { ...live, teamA, teamB };
}
