import { describe, expect, it } from 'vitest';
import { FORMATIONS, FORMATION_KEYS } from '../data/formations';
import { MOBILE_FIELD_HEIGHT, defaultFieldPos, flipSides, mobileFieldLayout, mobileMarkerWidth } from '../lib/fieldLayout';

const FIELD_WIDTH = 320; // largura do campo num celular estreito
const MARKER_HEIGHT = 28 + 2 + 2 * 13.2; // círculo + nome em duas linhas

describe('campo em pé no celular', () => {
  it('não sobrepõe marcadores em nenhum confronto de formações', () => {
    for (const a of FORMATION_KEYS) for (const b of FORMATION_KEYS) {
      const top = FORMATIONS[a], bottom = FORMATIONS[b];
      const layout = mobileFieldLayout(top, bottom);
      const boxes = [top, bottom].flatMap((form, side) => form.pos.map((pos, i) => {
        const s = layout.toScreen(defaultFieldPos(pos, side === 1));
        return {
          x: (s.x / 100) * FIELD_WIDTH, y: (s.y / 100) * MOBILE_FIELD_HEIGHT,
          w: (mobileMarkerWidth(form, i) / 100) * FIELD_WIDTH,
        };
      }));
      boxes.forEach((p, i) => {
        // inteiro dentro do campo
        expect(p.x - p.w / 2).toBeGreaterThanOrEqual(0);
        expect(p.x + p.w / 2).toBeLessThanOrEqual(FIELD_WIDTH);
        expect(p.y - MARKER_HEIGHT / 2).toBeGreaterThanOrEqual(0);
        expect(p.y + MARKER_HEIGHT / 2).toBeLessThanOrEqual(MOBILE_FIELD_HEIGHT);
        boxes.slice(i + 1).forEach(q => {
          const overlap = Math.abs(p.x - q.x) < (p.w + q.w) / 2 && Math.abs(p.y - q.y) < MARKER_HEIGHT;
          expect(overlap, `${a} x ${b}`).toBe(false);
        });
      });
    }
  });

  it('arrastar no celular salva a mesma posição que o computador usa', () => {
    const layout = mobileFieldLayout(FORMATIONS['4-2-3-1'], FORMATIONS['3-5-2']);
    for (const x of [1, 7.5, 30, 50, 61, 99]) for (const y of [1, 40, 99]) {
      const back = layout.toField(layout.toScreen({ x, y }));
      expect(back.x).toBeCloseTo(x);
      expect(back.y).toBeCloseTo(y);
    }
  });

  it('gira sem espelhar: esquerda vai para cima, topo vai para a direita', () => {
    const layout = mobileFieldLayout(FORMATIONS['4-4-2'], FORMATIONS['4-4-2']);
    const s = layout.toScreen({ x: 10, y: 10 });
    expect(s.y).toBeLessThan(50);
    expect(s.x).toBeGreaterThan(50);
  });

  it('inverter os lados mantém quem foi arrastado, espelhado, e voltar desfaz', () => {
    const live = { fieldFlipped: false, fieldPos: { 'a-3': { x: 30, y: 20 }, 'b-9': { x: 55.5, y: 80 } } };
    const flipped = flipSides(live);
    expect(flipped.fieldFlipped).toBe(true);
    expect(flipped.fieldPos).toEqual({ 'a-3': { x: 70, y: 20 }, 'b-9': { x: 44.5, y: 80 } });
    expect(flipSides(flipped)).toEqual(live);
  });

  it('inverter os lados espelha o campo em pé de cima para baixo', () => {
    const before = mobileFieldLayout(FORMATIONS['4-2-3-1'], FORMATIONS['3-5-2']);
    const after = mobileFieldLayout(FORMATIONS['3-5-2'], FORMATIONS['4-2-3-1']);
    const a = before.toScreen({ x: 30, y: 20 });
    const b = after.toScreen({ x: 70, y: 20 });
    expect(b.x).toBeCloseTo(a.x);
    expect(b.y).toBeCloseTo(100 - a.y);
  });
});
