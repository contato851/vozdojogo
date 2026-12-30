// Posições do campo tático, sempre em porcentagem.
//
// O que fica salvo na partida (fieldPos) é sempre o campo deitado, como no
// computador: x vai do gol da esquerda ao da direita, y de cima para baixo.
// No celular o campo fica em pé (o time da esquerda em cima) e estas funções
// só convertem na hora de desenhar e de soltar o jogador. Assim a mesma
// partida aparece certa nos dois aparelhos.

type Point = { x: number; y: number };
type Formation = { pos: [number, number][] };

export const MOBILE_FIELD_HEIGHT = 640;
/** Onde ficam o goleiro e a linha mais avançada, em % da altura do campo em pé. */
const FIRST_ROW = 5;
const LAST_ROW = 45;

export function defaultFieldPos([fx, fy]: [number, number], isRight: boolean): Point {
  return {
    x: isRight ? 97 - (fx / 50) * 45 : 3 + (fx / 50) * 45,
    y: 5 + (fy / 100) * 90,
  };
}

/**
 * Inverte os lados levando junto quem foi arrastado. Espelha só na horizontal,
 * como a posição padrão das formações: quem estava em cima continua em cima.
 */
export function flipSides<T extends { fieldFlipped: boolean; fieldPos: Record<string, Point> }>(live: T): T {
  const fieldPos = Object.fromEntries(
    Object.entries(live.fieldPos).map(([key, p]) => [key, { x: 100 - p.x, y: p.y }]),
  );
  return { ...live, fieldFlipped: !live.fieldFlipped, fieldPos };
}

/** Profundidades da formação agrupadas em linhas (18 e 20 são a mesma linha). */
function lines(form: Formation): number[][] {
  const depths = [...new Set(form.pos.map(([fx]) => fx))].sort((a, b) => a - b);
  return depths.reduce<number[][]>((groups, d) => {
    const last = groups[groups.length - 1];
    if (last && d - last[last.length - 1] <= 2.5) last.push(d);
    else groups.push([d]);
    return groups;
  }, []);
}

/** Pares [x no campo deitado, altura no campo em pé] do time de cima. */
function anchors(form: Formation): [number, number][] {
  const groups = lines(form);
  return groups.map((group, i) => {
    const depth = group.reduce((sum, d) => sum + d, 0) / group.length;
    return [
      defaultFieldPos([depth, 0], false).x,
      FIRST_ROW + (i * (LAST_ROW - FIRST_ROW)) / Math.max(1, groups.length - 1),
    ];
  });
}

function interpolate(value: number, points: [number, number][], from: 0 | 1, to: 0 | 1) {
  let i = 1;
  while (i < points.length - 1 && value > points[i][from]) i++;
  const a = points[i - 1];
  const b = points[i];
  return a[to] + ((value - a[from]) / (b[from] - a[from])) * (b[to] - a[to]);
}

/**
 * Campo em pé. Além de girar 90°, espaça as linhas de cada formação por igual,
 * senão meio-campo e ataque se atropelam numa tela de celular.
 */
export function mobileFieldLayout(top: Formation, bottom: Formation) {
  const points: [number, number][] = [
    [0, 0],
    ...anchors(top),
    [50, 50],
    ...anchors(bottom).reverse().map(([x, y]): [number, number] => [100 - x, 100 - y]),
    [100, 100],
  ];
  return {
    toScreen: (p: Point): Point => ({ x: 100 - p.y, y: interpolate(p.x, points, 0, 1) }),
    toField: (s: Point): Point => ({ x: interpolate(s.y, points, 1, 0), y: 100 - s.x }),
  };
}

/** Largura do marcador no celular, em % do campo: o que cabe sem encostar no vizinho da linha. */
export function mobileMarkerWidth(form: Formation, idx: number) {
  const [fx, fy] = form.pos[idx];
  const line = lines(form).find(group => group.includes(fx)) ?? [fx];
  const gaps = form.pos
    .filter(([x], i) => i !== idx && line.includes(x))
    .map(([, y]) => Math.abs(y - fy) * 0.9);
  return Math.min(24, ...gaps) - 0.4;
}
