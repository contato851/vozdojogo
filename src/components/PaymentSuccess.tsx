import { useEffect, useRef } from 'react';
import { CheckCircle2 } from 'lucide-react';

export default function PaymentSuccess({ until, onContinue }: { until: string | null; onContinue: () => void }) {
  const go = useRef(onContinue);
  go.current = onContinue;

  // Segue sozinho para o app; o botão é para quem não quer esperar.
  useEffect(() => {
    const timer = setTimeout(() => go.current(), 6000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div role="status" style={{ textAlign: 'center' }}>
      <CheckCircle2 size={64} color="var(--green)" style={{ display: 'block', margin: '0 auto 12px' }} />
      <div style={{ fontFamily: 'var(--font-head)', fontSize: 28, fontWeight: 700, letterSpacing: 1 }}>
        PAGAMENTO CONFIRMADO!
      </div>
      <p style={{ color: 'var(--text2)', fontSize: 15, margin: '8px 0 22px' }}>
        Seu acesso está liberado{until ? ` até ${new Date(until).toLocaleDateString('pt-BR')}` : ''}.
      </p>
      <button className="btn-green" onClick={onContinue} style={{ width: '100%', padding: 14, fontSize: 16, fontWeight: 700 }}>
        COMEÇAR A USAR
      </button>
    </div>
  );
}
