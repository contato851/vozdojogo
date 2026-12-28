// Preço exibido no site. O valor cobrado fica em supabase/functions/_shared/payments.ts.
export const PRICE_LABEL = 'R$ 97';
export const PLAN_LABEL = `${PRICE_LABEL} por 1 ano`;
// Quantos dias antes do vencimento a renovação é oferecida.
export const RENEW_WINDOW_DAYS = 30;

export function daysLeft(accessUntil: string | null, now = Date.now()): number {
  if (!accessUntil) return 0;
  return Math.max(0, Math.ceil((new Date(accessUntil).getTime() - now) / 86_400_000));
}
