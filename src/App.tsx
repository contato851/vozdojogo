import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SubscriptionProvider, useSubscription } from './context/SubscriptionContext';
import { AppProvider } from './context/AppContext';
import TopBar from './components/TopBar';
import RenewBanner from './components/RenewBanner';
import SetupScreen from './components/SetupScreen';
import NotesScreen from './components/NotesScreen';
import LiveScreen from './components/LiveScreen';
import NotFound from './pages/NotFound';
import { useIsMobile } from './hooks/useIsMobile';

// A narração (escalação, notas e ao vivo) vai junto no primeiro carregamento;
// o resto só quando é aberto.
const LandingPage = lazy(() => import('./components/LandingPage'));
const LoginScreen = lazy(() => import('./components/LoginScreen'));
const ResetPasswordScreen = lazy(() => import('./components/ResetPasswordScreen'));
const PaywallScreen = lazy(() => import('./components/PaywallScreen'));
const PaymentSuccess = lazy(() => import('./components/PaymentSuccess'));
const RenewScreen = lazy(() => import('./components/RenewScreen'));
const ViewerScreen = lazy(() => import('./components/ViewerScreen'));
const SettingsScreen = lazy(() => import('./components/SettingsScreen'));

function LoadingScreen() {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      minHeight: '100vh', background: 'var(--bg)', color: 'var(--green)',
      fontFamily: 'var(--font-head)', fontSize: 24, letterSpacing: 3
    }}>
      CARREGANDO...
    </div>
  );
}

function AppLayout() {
  const location = useLocation();
  const path = location.pathname;
  const isMobile = useIsMobile();

  let content;
  if (path === '/notas') content = <NotesScreen />;
  else if (path === '/ao-vivo') content = <LiveScreen />;
  else content = <SetupScreen />;

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '16px 20px', minHeight: '100vh',
      paddingBottom: isMobile ? 'calc(84px + env(safe-area-inset-bottom))' : 16 }}>
      <TopBar />
      <RenewBanner />
      <main>{content}</main>
    </div>
  );
}

function SubscriptionGate() {
  const { subscribed, loading, accessUntil } = useSubscription();
  const location = useLocation();
  const navigate = useNavigate();

  if (loading) return <LoadingScreen />;
  if (!subscribed) return <PaywallScreen />;

  // Volta do cartão no Mercado Pago com o pagamento já aprovado.
  if (new URLSearchParams(location.search).get('pagamento') === 'ok') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: 20 }}>
        <div style={{ maxWidth: 440, width: '100%' }}>
          <PaymentSuccess until={accessUntil} onContinue={() => navigate('/escalacao', { replace: true })} />
        </div>
      </div>
    );
  }

  return (
    <AppProvider>
      <AppLayout />
    </AppProvider>
  );
}

function ProtectedSettings() {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <SubscriptionProvider>
      <SettingsScreen />
    </SubscriptionProvider>
  );
}

function ProtectedApp() {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/" replace />;

  return (
    <SubscriptionProvider>
      <SubscriptionGate />
    </SubscriptionProvider>
  );
}

function ProtectedRenew() {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <SubscriptionProvider>
      <RenewScreen />
    </SubscriptionProvider>
  );
}

function AppShell() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<LoadingScreen />}>
        <Routes>
          {/* Public viewer route */}
          <Route path="/ao-vivo/:shareCode" element={
            <AppProvider>
              <ViewerScreen />
            </AppProvider>
          } />

          {/* A demonstração saiu: endereços antigos vão para a página inicial */}
          <Route path="/demo/*" element={<Navigate to="/" replace />} />

          {/* Landing page - entry point at "/", explains the product + login */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginScreen />} />
          <Route path="/redefinir-senha" element={<ResetPasswordScreen />} />

          {/* Compra e renovação - auth required */}
          <Route path="/comprar" element={<ProtectedRenew />} />

          {/* Settings - auth required */}
          <Route path="/configuracoes" element={<ProtectedSettings />} />

          {/* App routes - auth + subscription required */}
          <Route path="/escalacao" element={<ProtectedApp />} />
          <Route path="/notas" element={<ProtectedApp />} />
          <Route path="/ao-vivo" element={<ProtectedApp />} />

          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default AppShell;
