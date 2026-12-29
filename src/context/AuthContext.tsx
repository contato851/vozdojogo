import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { User, Session } from '@supabase/supabase-js';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  resendConfirmation: (email: string) => Promise<{ error: string | null }>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextType | null>(null);

// O servidor responde em inglês; a pessoa precisa entender o que fazer.
function friendly(message: string | undefined): string | null {
  if (!message) return null;
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'E-mail ou senha incorretos.';
  if (m.includes('not confirmed')) return 'Confirme seu e-mail antes de entrar: procure o link na sua caixa de entrada.';
  if (m.includes('already registered')) return 'Esse e-mail já tem conta. Toque em “Entrar”.';
  if (m.includes('rate limit') || m.includes('security purposes')) return 'Muitas tentativas. Aguarde um minuto e tente de novo.';
  if (m.includes('password')) return 'Escolha uma senha com pelo menos 6 caracteres e diferente da anterior.';
  if (m.includes('email')) return 'Confira se o e-mail está correto.';
  return 'Não foi possível concluir. Confira a internet e tente de novo.';
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
}

// Sem internet, a biblioteca não consegue renovar o token e responde "sem
// sessão", mas mantém o login guardado (ela só apaga quando ele deixa de
// valer). Nesse caso o narrador continua dentro; o servidor segue conferindo o
// token em tudo que depende dele.
function storedUser(): User | null {
  try {
    const key = Object.keys(localStorage).find(k => /^sb-.+-auth-token$/.test(k));
    return key ? JSON.parse(localStorage.getItem(key)!)?.user ?? null : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => navigator.onLine ? null : storedUser());
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(() => !(!navigator.onLine && storedUser()));

  useEffect(() => {
    const apply = (session: Session | null) => {
      setSession(session);
      setUser(session?.user ?? storedUser());
      setLoading(false);
    };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => apply(session));
    supabase.auth.getSession().then(({ data: { session } }) => apply(session));

    return () => subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: friendly(error?.message) };
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({ email, password });
    return { error: friendly(error?.message) };
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const resendConfirmation = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resend({ type: 'signup', email });
    return { error: friendly(error?.message) };
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/redefinir-senha`,
    });
    return { error: friendly(error?.message) };
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    return { error: friendly(error?.message) };
  }, []);

  return (
    <AuthContext.Provider value={{ user, session, loading, signIn, signUp, signOut, resendConfirmation, resetPassword, updatePassword }}>
      {children}
    </AuthContext.Provider>
  );
}
