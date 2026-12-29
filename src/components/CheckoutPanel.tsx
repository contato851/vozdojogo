import { ReactNode, useCallback, useEffect, useState } from 'react';
import { Copy, CreditCard, Loader2, QrCode, RefreshCw } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '../context/AuthContext';
import { useSubscription, PixCharge } from '../context/SubscriptionContext';
import { PRICE_LABEL } from '../data/plan';
import PaymentSuccess from './PaymentSuccess';

const pixKey = (userId: string) => `vdj-pix:${userId}`;

// Pix já gerado nesta aba: recarregar a página não cria outra cobrança.
function savedPix(userId: string): PixCharge | null {
  try {
    const pix = JSON.parse(sessionStorage.getItem(pixKey(userId)) ?? 'null');
    return pix && Date.parse(pix.expires_at) > Date.now() ? pix : null;
  } catch {
    return null;
  }
}

/** Escolha da forma de pagamento, Pix na própria tela e confirmação automática. */
export default function CheckoutPanel({ returning = false, header, onDone }: { returning?: boolean; header?: ReactNode; onDone: () => void }) {
  const { user } = useAuth();
  const { startCheckout, checkSubscription, accessUntil } = useSubscription();
  const userId = user?.id ?? '';
  const [baseline] = useState(accessUntil);
  const [pix, setPix] = useState<PixCharge | null>(() => savedPix(userId));
  const [busy, setBusy] = useState<'pix' | 'card' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [paidUntil, setPaidUntil] = useState<string | null>(null);
  const [notYet, setNotYet] = useState(false);
  const [chooseAgain, setChooseAgain] = useState(false);
  const waiting = !!pix || returning;

  // Lê o próprio acesso no banco; só um vencimento novo conta como pagamento.
  const lookForPayment = useCallback(async () => {
    const { data } = await supabase.from('access_passes')
      .select('expires_at').eq('user_id', userId).is('revoked_at', null)
      .order('expires_at', { ascending: false }).limit(1);
    const latest = data?.[0]?.expires_at;
    if (!latest || Date.parse(latest) <= Date.now()) return false;
    if (baseline && Date.parse(latest) <= Date.parse(baseline)) return false;
    try { sessionStorage.removeItem(pixKey(userId)); } catch { /* indisponível */ }
    setPaidUntil(latest);
    return true;
  }, [userId, baseline]);

  // Consulta o servidor (que pergunta ao Mercado Pago) caso o aviso automático atrase.
  const askServer = useCallback(async () => {
    await supabase.functions.invoke('check-access');
    return lookForPayment();
  }, [lookForPayment]);

  useEffect(() => {
    if (!waiting || paidUntil) return;
    lookForPayment();
    const fast = setInterval(lookForPayment, 3000);
    const slow = setInterval(askServer, 2 * 60_000);
    const onVisible = () => { if (document.visibilityState === 'visible') lookForPayment(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(fast);
      clearInterval(slow);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [waiting, paidUntil, lookForPayment, askServer]);

  const buy = async (method: 'pix' | 'card') => {
    setBusy(method);
    setError(null);
    const result = await startCheckout(method);
    if (result.error) {
      setError(result.error);
      setBusy(null);
    } else if (result.pix) {
      try { sessionStorage.setItem(pixKey(userId), JSON.stringify(result.pix)); } catch { /* indisponível */ }
      setPix(result.pix);
      setBusy(null);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(pix!.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Não deu para copiar. Selecione o código abaixo e copie.');
    }
  };

  const verify = async () => {
    setNotYet(false);
    if (!(await askServer())) setNotYet(true);
  };

  if (paidUntil) {
    return <PaymentSuccess until={paidUntil} onContinue={async () => { await checkSubscription(); onDone(); }} />;
  }

  const button = { width: '100%', padding: 14, fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 } as const;
  const spinner = (
    <p role="status" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: 'var(--green)', fontSize: 14, fontWeight: 600, margin: '16px 0 4px' }}>
      <Loader2 size={18} className="motion-safe:animate-spin" />
      {pix ? 'Aguardando o pagamento…' : 'Confirmando seu pagamento…'}
    </p>
  );
  const verifyButton = (
    <>
      <button className="btn-ghost" onClick={verify} style={{ ...button, fontSize: 13, padding: 12, fontWeight: 500, marginTop: 10 }}>
        <RefreshCw size={13} /> Já paguei, verificar
      </button>
      {notYet && <p style={{ color: 'var(--text2)', fontSize: 13, marginTop: 8 }}>O pagamento ainda não apareceu. Espere um instante.</p>}
    </>
  );

  if (pix) {
    return (
      <div style={{ textAlign: 'center' }}>
        {header}
        <div style={{ fontWeight: 700, marginBottom: 4 }}>Pague {PRICE_LABEL} com Pix</div>
        <p style={{ color: 'var(--text2)', fontSize: 13, marginBottom: 14 }}>
          No app do seu banco, escolha Pix e leia o QR Code ou use “Pix copia e cola”.
        </p>
        <img src={`data:image/png;base64,${pix.image}`} alt="QR Code do Pix"
          style={{ width: 220, height: 220, background: '#fff', padding: 8, borderRadius: 8, margin: '0 auto 14px', display: 'block' }} />
        <button className="btn-green" onClick={copy} style={button}>
          <Copy size={16} /> {copied ? 'CÓDIGO COPIADO!' : 'COPIAR CÓDIGO PIX'}
        </button>
        <input readOnly value={pix.code} aria-label="Código Pix" onFocus={e => e.target.select()}
          style={{ width: '100%', marginTop: 8, padding: '8px 10px', fontSize: 11, background: 'var(--bg)', color: 'var(--text2)', border: '1px solid var(--border)', borderRadius: 8 }} />
        {error && <p style={{ color: 'var(--red)', fontSize: 13, marginTop: 8 }}>{error}</p>}
        {spinner}
        <p style={{ color: 'var(--text3)', fontSize: 12 }}>Esta tela muda sozinha. O código vale por 1 hora.</p>
        {verifyButton}
        <button onClick={() => { try { sessionStorage.removeItem(pixKey(userId)); } catch { /* indisponível */ } setPix(null); setError(null); }}
          style={{ background: 'none', border: 'none', color: 'var(--text3)', fontSize: 12, textDecoration: 'underline', cursor: 'pointer', marginTop: 12 }}>
          Escolher outra forma de pagamento
        </button>
      </div>
    );
  }

  // Voltando do Mercado Pago: só confirma, sem oferecer pagar de novo.
  if (returning && !chooseAgain) {
    return (
      <div style={{ textAlign: 'center' }}>
        {header}
        {spinner}
        <p style={{ color: 'var(--text3)', fontSize: 12 }}>Esta tela muda sozinha.</p>
        {verifyButton}
        <button onClick={() => setChooseAgain(true)}
          style={{ background: 'none', border: 'none', color: 'var(--text3)', fontSize: 12, textDecoration: 'underline', cursor: 'pointer', marginTop: 12 }}>
          Não paguei, escolher a forma de pagamento
        </button>
      </div>
    );
  }

  return (
    <div style={{ textAlign: 'center' }}>
      {header}
      <button className="btn-green" onClick={() => buy('pix')} disabled={!!busy} style={{ ...button, opacity: busy ? 0.5 : 1 }}>
        <QrCode size={18} /> {busy === 'pix' ? 'GERANDO PIX…' : `PAGAR ${PRICE_LABEL} COM PIX`}
      </button>
      <p style={{ color: 'var(--text3)', fontSize: 12, margin: '6px 0 14px' }}>Libera na hora, sem sair do site.</p>
      <button className="btn-ghost" onClick={() => buy('card')} disabled={!!busy} style={{ ...button, fontSize: 14, padding: 12, opacity: busy ? 0.5 : 1 }}>
        <CreditCard size={16} /> {busy === 'card' ? 'Abrindo o Mercado Pago…' : 'Pagar com cartão'}
      </button>
      <p style={{ color: 'var(--text3)', fontSize: 12, marginTop: 6 }}>Abre a página do Mercado Pago.</p>
      {error && <p style={{ color: 'var(--red)', fontSize: 13, marginTop: 10 }}>{error}</p>}
    </div>
  );
}
