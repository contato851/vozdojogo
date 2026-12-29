import { useNavigate } from 'react-router-dom';
import Logo from './Logo';
import CheckoutPanel from './CheckoutPanel';
import { useSubscription } from '../context/SubscriptionContext';
import { PRICE_LABEL, RENEW_WINDOW_DAYS, daysLeft } from '../data/plan';

/** Renovação (ou compra) a partir de dentro do app. */
export default function RenewScreen() {
  const { accessUntil, loading } = useSubscription();
  const navigate = useNavigate();
  if (loading) return null;
  const tooEarly = !!accessUntil && daysLeft(accessUntil) > RENEW_WINDOW_DAYS;

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: 20 }}>
      <div style={{ textAlign: 'center', maxWidth: 440, width: '100%' }}>
        <div style={{ marginBottom: 20, display: 'flex', justifyContent: 'center' }}>
          <Logo size="lg" />
        </div>
        <div style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '28px 24px', marginBottom: 16 }}>
          <div style={{ fontFamily: 'var(--font-head)', fontSize: 26, fontWeight: 700, letterSpacing: 1, marginBottom: 4 }}>
            {accessUntil ? 'RENOVAR ACESSO' : 'ATIVE SEU ACESSO'}
          </div>
          <p style={{ color: 'var(--text2)', fontSize: 14, lineHeight: 1.6, marginBottom: 20 }}>
            {tooEarly
              ? `Seu acesso vale até ${new Date(accessUntil!).toLocaleDateString('pt-BR')}. A renovação abre nos últimos ${RENEW_WINDOW_DAYS} dias.`
              : `Mais 1 ano por ${PRICE_LABEL}.${accessUntil ? ' O novo ano começa quando o atual terminar.' : ''}`}
          </p>
          {!tooEarly && <CheckoutPanel onDone={() => navigate('/escalacao', { replace: true })} />}
        </div>
        <button className="btn-ghost" onClick={() => navigate('/escalacao')}>Voltar ao app</button>
      </div>
    </div>
  );
}
