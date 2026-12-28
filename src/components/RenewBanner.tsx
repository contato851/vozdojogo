import { Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSubscription } from '../context/SubscriptionContext';
import { RENEW_WINDOW_DAYS, daysLeft } from '../data/plan';

export default function RenewBanner() {
  const { accessUntil } = useSubscription();
  const navigate = useNavigate();
  const remaining = daysLeft(accessUntil);

  if (!accessUntil || remaining > RENEW_WINDOW_DAYS) return null;

  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 10,
      padding: '10px 16px', marginBottom: 14, borderRadius: 'var(--radius)', fontSize: 13,
      background: 'var(--bg2)', border: '1px solid var(--gold)', color: 'var(--gold)'
    }}>
      <Clock size={15} />
      <span>Seu acesso vence em {remaining} dia{remaining !== 1 ? 's' : ''}.</span>
      <button className="btn-ghost" onClick={() => navigate('/configuracoes')}>Renovar</button>
    </div>
  );
}
