import { Check } from 'lucide-react';

const STEPS = ['Criar conta', 'Confirmar e-mail', 'Pagar'];

export default function BuySteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol style={{ display: 'flex', justifyContent: 'center', gap: 8, listStyle: 'none', padding: 0, margin: '0 0 20px' }}>
      {STEPS.map((label, i) => {
        const step = i + 1;
        const done = step < current;
        const active = step === current;
        return (
          <li key={label} aria-current={active ? 'step' : undefined} style={{ flex: 1, maxWidth: 130 }}>
            <div style={{
              width: 28, height: 28, borderRadius: '50%', margin: '0 auto 6px',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700,
              background: active || done ? 'var(--green)' : 'var(--bg3)',
              color: active || done ? 'var(--green-text)' : 'var(--text2)',
            }}>
              {done ? <Check size={15} /> : step}
            </div>
            <div style={{ fontSize: 11, color: active ? 'var(--text)' : 'var(--text3)', fontWeight: active ? 700 : 400 }}>
              {label}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
