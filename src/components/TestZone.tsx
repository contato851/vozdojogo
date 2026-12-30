import { useEffect, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import LiveScreen from './LiveScreen';
import { SandboxProvider, useApp } from '../context/AppContext';
import { DEMO_MATCH, demoLiveState } from '../data/demoMatch';
import { LiveState } from '../data/types';

const STEPS: { title: string; how: string; done: (s: LiveState) => boolean }[] = [
  {
    title: 'Marque um gol',
    how: 'Toque na ⚽ ao lado de um jogador. O placar e o minuto entram sozinhos.',
    done: s => s.goalLog.length > 0,
  },
  {
    title: 'Expulse alguém',
    how: 'Toque duas vezes no cartão amarelo do mesmo jogador. O vermelho acende sozinho.',
    done: s => [...s.teamA.starters, ...s.teamB.starters].some(p => p.redCard),
  },
  {
    title: 'Faça uma substituição',
    how: 'Toque no nome de quem sai e escolha quem entra.',
    done: s => s.teamA.subsOut.length + s.teamB.subsOut.length > 0,
  },
];

function Guide({ onRestart }: { onRestart: () => void }) {
  const { liveState } = useApp();
  const [done, setDone] = useState<boolean[]>(() => STEPS.map(() => false));

  // Um passo cumprido continua cumprido, mesmo que a pessoa use o Desfazer.
  useEffect(() => {
    if (!liveState) return;
    setDone(prev => {
      const next = STEPS.map((step, i) => prev[i] || step.done(liveState));
      return next.some((v, i) => v !== prev[i]) ? next : prev;
    });
  }, [liveState]);

  const current = done.indexOf(false);

  return (
    <>
      <ol className="lp-steps">
        {STEPS.map((step, i) => (
          <li key={step.title} className={done[i] ? 'done' : i === current ? 'now' : ''}
            aria-current={i === current ? 'step' : undefined}>
            <span className="lp-num">{done[i] ? <Check size={16} aria-label="Feito" /> : i + 1}</span>
            <div>
              <h3>{step.title}</h3>
              <p>{step.how}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="lp-screen">
        <LiveScreen sandbox />
      </div>

      <div className="lp-status" role="status">
        {current === -1
          ? <><span>É isso que você faz durante o jogo.</span><a className="lp-btn solid" href="#preco">Quero usar</a></>
          : <span className="lp-how"><strong>Passo {current + 1} de 3.</strong> {STEPS[current].how}</span>}
        <button type="button" onClick={onRestart} className="btn-ghost"><RotateCcw size={13} aria-hidden="true" /><span>Recomeçar</span></button>
      </div>
    </>
  );
}

export default function TestZone() {
  const [round, setRound] = useState(0);
  return (
    <SandboxProvider key={round} match={DEMO_MATCH} initialLive={demoLiveState}>
      <Guide onRestart={() => setRound(r => r + 1)} />
    </SandboxProvider>
  );
}
