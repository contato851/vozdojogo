// Regras do acesso anual, usadas por check-access e pelo webhook.
export const PRICE_BRL = 97;

export interface MpPayment {
  id: number | string;
  status?: string;
  currency_id?: string;
  transaction_amount?: number;
  external_reference?: string | null;
}

interface Db {
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ error: unknown }>;
  from: (table: string) => {
    update: (values: Record<string, unknown>) => {
      eq: (column: string, value: string) => PromiseLike<{ error: unknown }>;
    };
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// O pagamento sempre vem da API do Mercado Pago (nunca do corpo da requisição).
// Erro de banco é lançado para o Mercado Pago tentar o aviso de novo.
export async function applyPayment(db: Db, payment: MpPayment): Promise<'granted' | 'revoked' | 'ignored'> {
  const userId = payment.external_reference ?? '';
  if (!UUID.test(userId)) return 'ignored';
  const paymentId = String(payment.id);

  if (payment.status === 'refunded' || payment.status === 'charged_back') {
    const { error } = await db.from('access_passes')
      .update({ revoked_at: new Date().toISOString() })
      .eq('mp_payment_id', paymentId);
    if (error) throw error;
    return 'revoked';
  }

  const paidInFull = payment.currency_id === 'BRL' && (payment.transaction_amount ?? 0) >= PRICE_BRL;
  if (payment.status !== 'approved' || !paidInFull) return 'ignored';

  const { error } = await db.rpc('grant_access', {
    p_user: userId,
    p_payment_id: paymentId,
    p_amount: payment.transaction_amount,
  });
  if (error) throw error;
  return 'granted';
}

// Assinatura dos avisos do Mercado Pago (cabeçalhos x-signature e x-request-id).
export async function hasValidSignature(
  headers: Headers, dataId: string, secret: string,
): Promise<boolean> {
  const parts = new Map(
    (headers.get('x-signature') ?? '').split(',').map(p => {
      const [k, v] = p.split('=');
      return [k?.trim(), v?.trim()] as const;
    }),
  );
  const ts = parts.get('ts');
  const v1 = parts.get('v1') ?? '';
  if (!ts || !/^[0-9a-f]{64}$/i.test(v1)) return false;

  const manifest = `id:${dataId.toLowerCase()};request-id:${headers.get('x-request-id') ?? ''};ts:${ts};`;
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'],
  );
  const signature = new Uint8Array(v1.match(/../g)!.map(h => parseInt(h, 16)));
  // verify() compara em tempo constante.
  return crypto.subtle.verify('HMAC', key, signature, new TextEncoder().encode(manifest));
}
