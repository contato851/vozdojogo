import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './AuthContext';
import { daysLeft } from '../data/plan';

// Controla o acesso anual. Regra principal: falha de internet nunca tira o
// narrador do app. Só uma resposta clara do servidor bloqueia.
interface AccessState {
  subscribed: boolean;
  loading: boolean;
  /** Não deu para verificar e não há acesso guardado neste aparelho. */
  unreachable: boolean;
  accessUntil: string | null;
  checkSubscription: () => Promise<void>;
  startCheckout: (method: 'pix' | 'card') => Promise<{ error: string | null; pix?: PixCharge }>;
}

export interface PixCharge {
  code: string;
  image: string;
  expires_at: string;
}

const SubscriptionContext = createContext<AccessState | null>(null);

export function useSubscription() {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) throw new Error('useSubscription must be inside SubscriptionProvider');
  return ctx;
}

const cacheKey = (userId: string) => `vdj-access:${userId}`;

function readCache(userId: string): string | null {
  try {
    const until = localStorage.getItem(cacheKey(userId));
    return until && daysLeft(until) > 0 ? until : null;
  } catch {
    return null;
  }
}

function writeCache(userId: string, until: string | null) {
  try {
    if (until) localStorage.setItem(cacheKey(userId), until);
    else localStorage.removeItem(cacheKey(userId));
  } catch { /* armazenamento indisponível */ }
}

async function serverMessage(error: unknown, fallback: string): Promise<string> {
  try {
    const body = await (error as { context?: Response }).context?.json();
    return body?.error ?? fallback;
  } catch {
    return fallback;
  }
}

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [state, setState] = useState<{ userId: string; until: string | null; unreachable: boolean } | null>(() => {
    const until = userId ? readCache(userId) : null;
    return userId && until ? { userId, until, unreachable: false } : null;
  });

  const checkSubscription = useCallback(async () => {
    if (!userId) return;
    try {
      const { data, error } = await supabase.functions.invoke('check-access');
      if (error) throw error;
      if (typeof data?.subscribed !== 'boolean') throw new Error('Resposta inesperada');
      const until: string | null = data.subscribed ? data.access_until : null;
      writeCache(userId, until);
      setState({ userId, until, unreachable: false });
    } catch (err) {
      console.error('Check access error:', err);
      const cached = readCache(userId);
      setState(prev => {
        // Mantém o que já estava liberado nesta sessão.
        if (prev?.userId === userId && prev.until) return prev;
        return { userId, until: cached, unreachable: !cached };
      });
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    const cached = readCache(userId);
    if (cached) setState({ userId, until: cached, unreachable: false });
    checkSubscription();
    const interval = setInterval(checkSubscription, 10 * 60_000);
    window.addEventListener('online', checkSubscription);
    return () => {
      clearInterval(interval);
      window.removeEventListener('online', checkSubscription);
    };
  }, [userId, checkSubscription]);

  const startCheckout = useCallback(async (method: 'pix' | 'card') => {
    const fallback = 'Não foi possível abrir o pagamento. Tente novamente.';
    try {
      const { data, error } = await supabase.functions.invoke('create-payment', { body: { method } });
      if (error) return { error: await serverMessage(error, fallback) };
      if (method === 'pix') return data?.pix?.code ? { error: null, pix: data.pix as PixCharge } : { error: fallback };
      if (!data?.url) return { error: fallback };
      // Mesma aba: o iPhone bloqueia janela nova aberta depois de uma espera.
      window.location.assign(data.url);
      return { error: null };
    } catch (err) {
      console.error('Checkout error:', err);
      return { error: fallback };
    }
  }, []);

  const current = state && state.userId === userId ? state : null;

  return (
    <SubscriptionContext.Provider value={{
      subscribed: !!current?.until,
      loading: !!userId && !current,
      unreachable: !!current?.unreachable,
      accessUntil: current?.until ?? null,
      checkSubscription,
      startCheckout,
    }}>
      {children}
    </SubscriptionContext.Provider>
  );
}
