import { useState } from 'react';
import { Lock, Mail, User, Building2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { setCsrfToken, setWebUser } from '../utils/authSession';

export default function LoginPage({ needsSetup = false, allowRegistration = false, onSuccess }) {
  const [mode, setMode] = useState(needsSetup ? 'setup' : 'login');
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isRegister = mode === 'setup' || mode === 'register';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';
      const payload = isRegister
        ? { name: name.trim(), businessName: businessName.trim(), email: email.trim(), password }
        : { email: email.trim(), password };
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not sign in. Please try again.');
        return;
      }
      setCsrfToken(data.csrfToken);
      setWebUser(data.user);
      onSuccess?.(data.user);
    } catch {
      setError('Cannot reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1.5rem',
      background: 'var(--bg, #f8fafc)',
      color: 'var(--text, #0f172a)',
    }}>
      <div style={{
        width: '100%',
        maxWidth: 420,
        background: 'var(--card, #ffffff)',
        border: '1px solid var(--border, #e2e8f0)',
        borderRadius: 16,
        padding: '2rem',
        boxShadow: '0 12px 32px rgba(15, 23, 42, 0.08)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: 'var(--primary, #1e40af)', color: '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <ShieldCheck size={24} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700 }}>
              {mode === 'setup' ? 'Create Owner Account' : isRegister ? 'Create Account' : 'Sign in'}
            </h1>
            <p style={{ margin: '0.15rem 0 0', fontSize: '0.85rem', color: 'var(--text-muted, #64748b)' }}>
              GST Billing Software
            </p>
          </div>
        </div>

        {mode === 'setup' && (
          <div style={{
            background: 'rgba(30, 64, 175, 0.08)',
            border: '1px solid rgba(30, 64, 175, 0.2)',
            borderRadius: 10,
            padding: '0.75rem 0.9rem',
            fontSize: '0.85rem',
            marginBottom: '1.25rem',
            lineHeight: 1.45,
          }}>
            Welcome! Set up the first <strong>owner</strong> account to protect your invoices and GST data.
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          {isRegister && (
            <>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.85rem', fontWeight: 500 }}>
                <span>Your name</span>
                <div style={{ position: 'relative' }}>
                  <User size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted, #64748b)' }} />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    style={{ width: '100%', padding: '0.65rem 0.75rem 0.65rem 2.25rem', borderRadius: 8, border: '1px solid var(--border, #cbd5e1)', fontSize: '0.95rem', boxSizing: 'border-box' }}
                  />
                </div>
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.85rem', fontWeight: 500 }}>
                <span>Business name</span>
                <div style={{ position: 'relative' }}>
                  <Building2 size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted, #64748b)' }} />
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Optional — can edit in Settings"
                    style={{ width: '100%', padding: '0.65rem 0.75rem 0.65rem 2.25rem', borderRadius: 8, border: '1px solid var(--border, #cbd5e1)', fontSize: '0.95rem', boxSizing: 'border-box' }}
                  />
                </div>
              </label>
            </>
          )}

          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.85rem', fontWeight: 500 }}>
            <span>Email address</span>
            <div style={{ position: 'relative' }}>
              <Mail size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted, #64748b)' }} />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@business.com"
                style={{ width: '100%', padding: '0.65rem 0.75rem 0.65rem 2.25rem', borderRadius: 8, border: '1px solid var(--border, #cbd5e1)', fontSize: '0.95rem', boxSizing: 'border-box' }}
              />
            </div>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.85rem', fontWeight: 500 }}>
            <span>Password</span>
            <div style={{ position: 'relative' }}>
              <Lock size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted, #64748b)' }} />
              <input
                type={showPw ? 'text' : 'password'}
                required
                minLength={isRegister ? 8 : 1}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isRegister ? 'At least 8 characters' : '••••••••'}
                style={{ width: '100%', padding: '0.65rem 2.5rem 0.65rem 2.25rem', borderRadius: 8, border: '1px solid var(--border, #cbd5e1)', fontSize: '0.95rem', boxSizing: 'border-box' }}
              />
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-muted, #64748b)', padding: 4 }}
              >
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          {error && (
            <div role="alert" style={{
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#991b1b',
              borderRadius: 8,
              padding: '0.6rem 0.8rem',
              fontSize: '0.85rem',
            }}>
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            style={{
              marginTop: '0.25rem',
              padding: '0.75rem 1rem',
              borderRadius: 8,
              border: 'none',
              background: 'var(--primary, #1e40af)',
              color: '#fff',
              fontWeight: 600,
              fontSize: '0.95rem',
              cursor: busy ? 'wait' : 'pointer',
              opacity: busy ? 0.75 : 1,
            }}
          >
            {busy ? 'Please wait…' : mode === 'setup' ? 'Create owner account' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>

        {allowRegistration && mode !== 'setup' && (
          <div style={{ marginTop: '1rem', textAlign: 'center', fontSize: '0.85rem' }}>
            <button
              type="button"
              onClick={() => { setError(''); setMode(isRegister ? 'login' : 'register'); }}
              style={{ border: 'none', background: 'transparent', color: 'var(--primary, #1e40af)', cursor: 'pointer', fontWeight: 500 }}
            >
              {isRegister ? 'Already have an account? Sign in' : 'Create a new account'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
