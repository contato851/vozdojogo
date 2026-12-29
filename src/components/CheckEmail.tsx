import { useEffect, useState } from 'react';
import { MailCheck } from 'lucide-react';
import BuySteps from './BuySteps';
import { useAuth } from '../context/AuthContext';

/** Depois de criar a conta: deixa claro que falta abrir o e-mail. */
export default function CheckEmail({ email, onBack, onLogin }: { email: string; onBack: () => void; onLogin: () => void }) {
  const { resendConfirmation } = useAuth();
  const [wait, setWait] = useState(60);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const resend = async () => {
    setWait(60);
    const { error } = await resendConfirmation(email);
    setNote(error ?? 'E-mail reenviado.');
  };

  const link = { background: 'none', border: 'none', color: 'var(--text2)', fontSize: 13, textDecoration: 'underline', cursor: 'pointer' } as const;

  return (
    <div role="status">
      <BuySteps current={2} />
      <div style={{ background: 'var(--bg2)', border: '2px solid var(--green)', borderRadius: 'var(--radius)', padding: '28px 22px' }}>
        <MailCheck size={52} color="var(--green)" style={{ display: 'block', margin: '0 auto 10px' }} />
        <div style={{ fontFamily: 'var(--font-head)', fontSize: 28, fontWeight: 700, letterSpacing: 1 }}>
          FALTA CONFIRMAR SEU E-MAIL
        </div>
        <p style={{ color: 'var(--text2)', fontSize: 14, margin: '8px 0 4px' }}>Enviamos um link para</p>
        <p style={{ fontWeight: 700, fontSize: 16, wordBreak: 'break-all', marginBottom: 16 }}>{email}</p>
        <p style={{ fontSize: 14, lineHeight: 1.7 }}>
          Abra o e-mail e toque em <strong>Confirmar meu e-mail</strong>.<br />
          Você volta para o site já na tela de pagamento.
        </p>
        <p style={{ color: 'var(--text3)', fontSize: 12, marginTop: 14 }}>Não chegou? Olhe também a caixa de spam.</p>
        <button className="btn-ghost" onClick={resend} disabled={wait > 0} style={{ marginTop: 10, width: '100%', padding: 12, opacity: wait > 0 ? 0.5 : 1 }}>
          {wait > 0 ? `Reenviar e-mail (${wait}s)` : 'Reenviar e-mail'}
        </button>
        {note && <p style={{ fontSize: 13, marginTop: 8, color: 'var(--text2)' }}>{note}</p>}
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 14, flexWrap: 'wrap' }}>
        <button onClick={onLogin} style={link}>Já confirmei, entrar</button>
        <button onClick={onBack} style={link}>Usar outro e-mail</button>
      </div>
    </div>
  );
}
