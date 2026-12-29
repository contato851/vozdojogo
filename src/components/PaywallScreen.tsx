import { useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import Logo from './Logo';
import BuySteps from './BuySteps';
import CheckoutPanel from './CheckoutPanel';
import { useSubscription } from '../context/SubscriptionContext';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PRICE_LABEL } from '../data/plan';

export default function PaywallScreen() {
  const { checkSubscription, unreachable } = useSubscription();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [checking, setChecking] = useState(false);
  const returning = ['ok', 'pendente'].includes(params.get('pagamento') ?? '');

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  const handleRetry = async () => {
    setChecking(true);
    await checkSubscription();
    setChecking(false);
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: 20 }}>
      <div style={{ textAlign: 'center', maxWidth: 440, width: '100%' }}>
        <div style={{ marginBottom: 20, display: 'flex', justifyContent: 'center' }}>
          <Logo size="lg" />
        </div>

        {!unreachable && <BuySteps current={3} />}

        <div style={{
          background: 'var(--bg2)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius)', padding: '28px 24px', marginBottom: 20
        }}>
          {unreachable ? (
            <>
              <WifiOff size={40} color="var(--text2)" style={{ display: 'block', margin: '0 auto 12px' }} />
              <div style={{ fontFamily: 'var(--font-head)', fontSize: 22, fontWeight: 700, letterSpacing: 2, marginBottom: 8 }}>
                SEM CONEXÃO
              </div>
              <p style={{ color: 'var(--text2)', fontSize: 14, lineHeight: 1.6, marginBottom: 20 }}>
                Não foi possível verificar seu acesso. Confira a internet e tente de novo.
              </p>
              <button className="btn-ghost" onClick={handleRetry} disabled={checking}
                style={{ width: '100%', padding: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <RefreshCw size={13} /> {checking ? 'Verificando...' : 'Tentar novamente'}
              </button>
            </>
          ) : (
            <>
              <CheckoutPanel returning={returning} onDone={() => navigate('/escalacao', { replace: true })} header={
                <>
                  <div style={{ fontFamily: 'var(--font-head)', fontSize: 26, fontWeight: 700, letterSpacing: 1, marginBottom: 4 }}>
                    ATIVE SEU ACESSO
                  </div>
                  <p style={{ color: 'var(--text2)', fontSize: 14, lineHeight: 1.6, marginBottom: 20 }}>
                    1 ano por {PRICE_LABEL}. Pagamento único, sem mensalidade.
                  </p>
                </>
              } />
            </>
          )}
        </div>

        <p style={{ color: 'var(--text3)', fontSize: 12, marginBottom: 8 }}>Conta: {user?.email}</p>
        <button
          onClick={handleLogout}
          style={{ background: 'none', border: 'none', color: 'var(--text3)', fontSize: 12, cursor: 'pointer', textDecoration: 'underline' }}
        >
          Sair da conta
        </button>
        <p style={{ color: 'var(--text3)', fontSize: 11, marginTop: 12 }}>Pagamento seguro pelo Mercado Pago.</p>
      </div>
    </div>
  );
}
