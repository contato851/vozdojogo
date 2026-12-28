import { useState } from 'react';
import { Lock, RefreshCw, WifiOff } from 'lucide-react';
import Logo from './Logo';
import { useSubscription } from '../context/SubscriptionContext';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { PRICE_LABEL } from '../data/plan';

export default function PaywallScreen() {
  const { startCheckout, checkSubscription, unreachable } = useSubscription();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  const handleBuy = async () => {
    setOpening(true);
    setError(null);
    const result = await startCheckout();
    if (result.error) {
      setError(result.error);
      setOpening(false);
    }
  };

  const handleCheck = async () => {
    setChecking(true);
    await checkSubscription();
    setChecking(false);
  };

  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      minHeight: '100vh', padding: 20
    }}>
      <div style={{ textAlign: 'center', maxWidth: 440, width: '100%' }}>
        <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'center' }}>
          <Logo size="lg" />
        </div>

        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius)', padding: '32px 24px', marginBottom: 20
        }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12, color: 'var(--text2)' }}>
            {unreachable ? <WifiOff size={40} /> : <Lock size={40} />}
          </div>
          <div style={{
            fontFamily: 'var(--font-head)', fontSize: 22, fontWeight: 700,
            letterSpacing: 2, color: 'var(--text)', marginBottom: 8
          }}>
            {unreachable ? 'SEM CONEXÃO' : 'ATIVE SEU ACESSO'}
          </div>
          <p style={{ color: 'var(--text2)', fontSize: 14, lineHeight: 1.6, marginBottom: 20 }}>
            {unreachable
              ? 'Não foi possível verificar seu acesso. Confira a internet e tente de novo.'
              : 'Pagamento único, válido por 1 ano. Sem mensalidade e sem cobrança automática.'}
          </p>

          {!unreachable && (
            <button
              onClick={handleBuy}
              disabled={opening}
              className="btn-green"
              style={{ width: '100%', padding: 14, marginBottom: 10, fontSize: 16, fontWeight: 700, letterSpacing: 1, opacity: opening ? 0.5 : 1 }}
            >
              {opening ? 'ABRINDO PAGAMENTO...' : `LIBERAR 1 ANO POR ${PRICE_LABEL}`}
            </button>
          )}
          {error && <p style={{ color: 'var(--red)', fontSize: 13, marginBottom: 10 }}>{error}</p>}

          <button
            onClick={handleCheck}
            disabled={checking}
            className="btn-ghost"
            style={{ width: '100%', padding: 12, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
          >
            <RefreshCw size={13} />
            {checking ? 'Verificando...' : unreachable ? 'Tentar novamente' : 'Já paguei, verificar'}
          </button>
        </div>

        <button
          onClick={handleLogout}
          style={{
            background: 'none', border: 'none', color: 'var(--text3)',
            fontSize: 12, cursor: 'pointer', fontFamily: 'var(--font-body)',
            textDecoration: 'underline'
          }}
        >
          Sair da conta
        </button>

        <p style={{ color: 'var(--text3)', fontSize: 11, marginTop: 12 }}>
          Pagamento seguro pelo Mercado Pago.
        </p>
      </div>
    </div>
  );
}
