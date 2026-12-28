import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, RefreshCw, CreditCard } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSubscription } from '../context/SubscriptionContext';
import { PLAN_LABEL, PRICE_LABEL, RENEW_WINDOW_DAYS, daysLeft } from '../data/plan';

export default function SettingsScreen() {
  const { user, signOut } = useAuth();
  const { subscribed, accessUntil, startCheckout, checkSubscription } = useSubscription();
  const navigate = useNavigate();
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const remaining = daysLeft(accessUntil);
  const canBuy = !subscribed || remaining <= RENEW_WINDOW_DAYS;

  const handleStartCheckout = async () => {
    setCheckoutLoading(true);
    setCheckoutError(null);
    const { error } = await startCheckout();
    if (error) {
      setCheckoutError(error);
      setCheckoutLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await checkSubscription();
    } finally {
      setRefreshing(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('pt-BR', {
      day: '2-digit', month: 'long', year: 'numeric'
    });
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
      padding: '40px 20px', animation: 'fadeUp .3s ease-out'
    }}>
      <div style={{ maxWidth: 520, width: '100%' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 }}>
          <h1 style={{
            fontFamily: 'var(--font-head)', fontSize: 32, fontWeight: 700,
            color: 'var(--text)', letterSpacing: 1
          }}>
            CONFIGURAÇÕES
          </h1>
          <button
            onClick={() => navigate('/escalacao')}
            style={{
              background: 'none', border: '1px solid var(--border2)', color: 'var(--text2)',
              padding: '8px 16px', borderRadius: 'var(--radius)', cursor: 'pointer',
              fontSize: 12, fontFamily: 'var(--font-body)', transition: 'all .2s',
              display: 'flex', alignItems: 'center', gap: 5
            }}
          >
            <ArrowLeft size={13} /> Voltar
          </button>
        </div>

        {/* Account info */}
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius)', padding: 24, marginBottom: 16
        }}>
          <h3 style={{
            fontFamily: 'var(--font-head)', fontSize: 20, fontWeight: 600,
            color: 'var(--text)', letterSpacing: 1, marginBottom: 16
          }}>
            CONTA
          </h3>
          <InfoRow label="E-mail" value={user?.email || '—'} />
        </div>

        {/* Subscription info */}
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius)', padding: 24, marginBottom: 16
        }}>
          <h3 style={{
            fontFamily: 'var(--font-head)', fontSize: 20, fontWeight: 600,
            color: 'var(--text)', letterSpacing: 1, marginBottom: 16
          }}>
            SEU ACESSO
          </h3>
          <InfoRow label="Plano" value={PLAN_LABEL} />
          <InfoRow label="Status" value={subscribed ? 'Ativo' : 'Inativo'} valueColor={subscribed ? 'var(--green)' : 'var(--red)'} />
          <InfoRow label="Válido até" value={formatDate(accessUntil)} last />
        </div>

        {/* Actions */}
        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius)', padding: 24, marginBottom: 16
        }}>
          <h3 style={{
            fontFamily: 'var(--font-head)', fontSize: 20, fontWeight: 600,
            color: 'var(--text)', letterSpacing: 1, marginBottom: 16
          }}>
            GERENCIAR
          </h3>

          {canBuy ? (
            <button
              onClick={handleStartCheckout}
              disabled={checkoutLoading}
              className="btn-green"
              style={{
                width: '100%', padding: 14, marginBottom: 10,
                fontSize: 14, fontWeight: 700, letterSpacing: 1, opacity: checkoutLoading ? 0.5 : 1,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
              }}
            >
              {checkoutLoading ? 'ABRINDO...' : <><CreditCard size={15} /> {subscribed ? 'RENOVAR' : 'LIBERAR 1 ANO'} POR {PRICE_LABEL}</>}
            </button>
          ) : (
            <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 10, textAlign: 'center' }}>
              Faltam {remaining} dias. A renovação abre nos últimos {RENEW_WINDOW_DAYS} dias, sem perder os que sobrarem.
            </div>
          )}
          {checkoutError && (
            <div style={{ fontSize: 13, color: 'var(--red)', marginBottom: 10, textAlign: 'center' }}>{checkoutError}</div>
          )}

          <button
            onClick={handleRefresh}
            disabled={refreshing}
            style={{
              width: '100%', padding: 12,
              background: 'var(--bg3)', color: 'var(--text2)',
              fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-body)',
              border: '1px solid var(--border2)', borderRadius: 'var(--radius)',
              cursor: refreshing ? 'not-allowed' : 'pointer',
              transition: 'all .2s', opacity: refreshing ? 0.5 : 1,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
            }}
          >
            {refreshing ? 'Atualizando...' : <><RefreshCw size={13} /> Atualizar status do acesso</>}
          </button>
        </div>

        {/* Logout */}
        <button
          onClick={handleLogout}
          style={{
            width: '100%', padding: 14, marginTop: 8,
            background: 'rgba(214,40,34,0.08)', color: 'var(--red)',
            fontSize: 14, fontWeight: 600, fontFamily: 'var(--font-body)',
            border: '1px solid rgba(214,40,34,0.2)', borderRadius: 'var(--radius)',
            cursor: 'pointer', transition: 'all .2s'
          }}
        >
          SAIR DA CONTA
        </button>
      </div>
    </div>
  );
}

function InfoRow({ label, value, valueColor, last }: { label: string; value: string; valueColor?: string; last?: boolean }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: '10px 0', borderBottom: last ? 'none' : '1px solid var(--border)'
    }}>
      <span style={{ fontSize: 12, color: 'var(--text3)', letterSpacing: 1, textTransform: 'uppercase' }}>{label}</span>
      <span style={{ fontSize: 14, color: valueColor || 'var(--text)', fontWeight: 500 }}>{value}</span>
    </div>
  );
}
