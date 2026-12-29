import { useSyncExternalStore } from 'react';

// Instalar como app. O Chrome avisa que dá para instalar por um evento que
// pode chegar antes de a tela existir, por isso fica guardado aqui.
interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let prompt: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(l => l());

const standalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

// O iPhone não oferece o evento: a instalação é pelo menu Compartilhar.
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

export type InstallState = 'prompt' | 'ios' | 'none';
const state = (): InstallState => (standalone() ? 'none' : prompt ? 'prompt' : isIos() ? 'ios' : 'none');

export function setupPwa() {
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    prompt = e as InstallPrompt;
    notify();
  });
  window.addEventListener('appinstalled', () => { prompt = null; notify(); });
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(err => console.error('Service worker:', err));
    });
  }
}

export async function install() {
  if (!prompt) {
    window.alert('No iPhone: toque em Compartilhar (o quadrado com a seta) e depois em “Adicionar à Tela de Início”.');
    return;
  }
  await prompt.prompt();
  await prompt.userChoice;
  prompt = null;
  notify();
}

export function useInstall(): InstallState {
  return useSyncExternalStore(
    l => { listeners.add(l); return () => { listeners.delete(l); }; },
    state,
  );
}
