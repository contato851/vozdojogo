import { TEAMS, COMPETITIONS } from '@/data/teams';
import { describe, it, expect } from 'vitest';
import { teamScore, restoreSnapshot } from '../data/store';
import { daysLeft } from '../data/plan';
import { applyPayment, hasValidSignature, PRICE_BRL } from '../../supabase/functions/_shared/payments';
import type { LiveState } from '../data/types';

const live = (over: Partial<LiveState> = {}): LiveState => ({
  sortOrder: 'number', goalLog: [], fieldPos: {}, fieldFlipped: false,
  clock: { running: false, elapsed: 0, startedAt: null },
  teamA: { starters: [{ id: '1', number: '9', name: 'A', goals: 2 }], subsOut: [{ id: '2', number: '7', name: 'B', goals: 1 }] } as never,
  teamB: { starters: [], subsOut: [] } as never,
  ...over,
});

describe('placar', () => {
  it('soma titulares, substituídos e gols contra a favor', () => {
    const state = live({ goalLog: [{ team: 'teamB', playerName: 'A', playerNumber: '9', minute: 10, ownGoal: true }] });
    expect(teamScore(state, 'teamA')).toBe(3);
    expect(teamScore(state, 'teamB')).toBe(1);
  });

  it('desfazer não mexe no cronômetro', () => {
    const before = live();
    const current = live({ clock: { running: true, elapsed: 5000, startedAt: 123 }, fieldFlipped: true });
    const restored = restoreSnapshot(current, before);
    expect(restored.clock).toEqual(current.clock);
    expect(restored.fieldFlipped).toBe(true);
  });
});

describe('dias restantes', () => {
  it('nunca fica negativo', () => {
    expect(daysLeft(null)).toBe(0);
    expect(daysLeft('2020-01-01T00:00:00Z')).toBe(0);
    expect(daysLeft('2027-01-02T00:00:00Z', Date.parse('2027-01-01T00:00:00Z'))).toBe(1);
  });
});

function fakeDb() {
  const calls: string[] = [];
  return {
    calls,
    rpc: async (fn: string) => { calls.push(fn); return { error: null }; },
    from: (table: string) => ({ update: () => ({ eq: async () => { calls.push(`revoke:${table}`); return { error: null }; } }) }),
  };
}

const paid = {
  id: 1, status: 'approved', currency_id: 'BRL', transaction_amount: PRICE_BRL,
  external_reference: '00000000-0000-0000-0000-000000000001',
};

describe('pagamento', () => {
  it('libera só com pagamento aprovado, em reais e no valor cheio', async () => {
    const db = fakeDb();
    expect(await applyPayment(db, paid)).toBe('granted');
    expect(await applyPayment(db, { ...paid, status: 'pending' })).toBe('ignored');
    expect(await applyPayment(db, { ...paid, transaction_amount: 1 })).toBe('ignored');
    expect(await applyPayment(db, { ...paid, currency_id: 'ARS' })).toBe('ignored');
    expect(await applyPayment(db, { ...paid, external_reference: 'x; drop' })).toBe('ignored');
    expect(db.calls).toEqual(['grant_access']);
  });

  it('estorno revoga o acesso', async () => {
    const db = fakeDb();
    expect(await applyPayment(db, { ...paid, status: 'refunded' })).toBe('revoked');
    expect(db.calls).toEqual(['revoke:access_passes']);
  });
});

describe('assinatura do aviso de pagamento', () => {
  const sign = async (manifest: string, secret: string) => {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(manifest)));
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  };

  it('aceita a correta e recusa falsa, ausente ou de outro pagamento', async () => {
    const v1 = await sign('id:123;request-id:abc;ts:999;', 'segredo-de-teste');
    const headers = new Headers({ 'x-signature': `ts=999,v1=${v1}`, 'x-request-id': 'abc' });
    expect(await hasValidSignature(headers, '123', 'segredo-de-teste')).toBe(true);
    expect(await hasValidSignature(headers, '124', 'segredo-de-teste')).toBe(false);
    expect(await hasValidSignature(headers, '123', 'outro')).toBe(false);
    expect(await hasValidSignature(new Headers(), '123', 'segredo-de-teste')).toBe(false);
  });
});

describe('times dos estaduais', () => {
  const names = TEAMS.map(t => t.name);

  it('não repete clube no cadastro', () => {
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  it('todo time de competição existe no cadastro', () => {
    const faltando = COMPETITIONS.flatMap(c => c.teamNames.filter(n => !names.includes(n)).map(n => `${c.id}: ${n}`));
    expect(faltando).toEqual([]);
  });
});
