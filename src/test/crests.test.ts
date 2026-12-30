import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COMPETITIONS, TEAMS } from '../data/teams';
import { LOCAL_CRESTS } from '../hooks/useTeamLogo';

const of = (id: string) => COMPETITIONS.find(c => c.id === id)!.teamNames;

describe('séries nacionais e escudos locais', () => {
  it('tem o número certo de times, sem repetir entre as séries', () => {
    const series = ['a', 'b', 'c'].map(s => of(`brasileirao-serie-${s}`));
    expect(series.map(s => s.length)).toEqual([20, 20, 24]);
    expect(new Set(series.flat()).size).toBe(64);
  });

  it('cada escudo local tem time e arquivo', () => {
    const names = new Set(TEAMS.map(t => t.name));
    for (const [team, path] of Object.entries(LOCAL_CRESTS)) {
      expect(names.has(team), team).toBe(true);
      expect(existsSync(resolve('public', path.slice(1))), path).toBe(true);
    }
  });
});
