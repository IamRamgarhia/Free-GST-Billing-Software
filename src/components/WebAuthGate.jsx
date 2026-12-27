import { useEffect, useState, useCallback } from 'react';
import LoginPage from './LoginPage';
import { AUTH_REQUIRED_EVENT, setCsrfToken, setWebUser, clearWebSession } from '../utils/authSession';

export default function WebAuthGate({ children, onAuthenticated }) {
  const [state, setState] = useState({ loading: true, user: null, needsSetup: false, allowRegistration: false });

  const checkAuth = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include', cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.authenticated && data.user) {
        setCsrfToken(data.csrfToken);
        setWebUser(data.user);
        setState({ loading: false, user: data.user, needsSetup: false, allowRegistration: !!data.allowRegistration });
        onAuthenticated?.();
      } else {
        clearWebSession();
        setState({
          loading: false,
          user: null,
          needsSetup: !!data.needsSetup,
          allowRegistration: !!data.allowRegistration,
        });
      }
    } catch {
      clearWebSession();
      setState({ loading: false, user: null, needsSetup: false, allowRegistration: false });
    }
  }, [onAuthenticated]);

  useEffect(() => {
    checkAuth();
    const onRequired = () => checkAuth();
    window.addEventListener(AUTH_REQUIRED_EVENT, onRequired);
    return () => window.removeEventListener(AUTH_REQUIRED_EVENT, onRequired);
  }, [checkAuth]);

  if (state.loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted, #64748b)', fontFamily: 'Inter, system-ui, sans-serif' }}>
        Checking session…
      </div>
    );
  }

  if (!state.user) {
    return (
      <LoginPage
        needsSetup={state.needsSetup}
        allowRegistration={state.allowRegistration}
        onSuccess={(user) => {
          setState({ loading: false, user, needsSetup: false, allowRegistration: state.allowRegistration });
          onAuthenticated?.();
        }}
      />
    );
  }

  return children;
}
