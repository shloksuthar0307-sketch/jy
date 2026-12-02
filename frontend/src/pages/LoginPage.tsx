import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Lock, Mail, AlertCircle, ShieldCheck } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpToken, setOtpToken] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaEnrollRequired, setMfaEnrollRequired] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const rawRedirect = searchParams.get('redirect') || '/dashboard';
  const redirect =
    rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') && !rawRedirect.includes(':')
      ? rawRedirect
      : '/dashboard';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setMfaEnrollRequired(false);
    setSubmitting(true);

    try {
      const payload: Record<string, string> = { email, password };
      if (mfaRequired && otpToken.trim()) {
        payload.otp_token = otpToken.trim();
      }
      const res = await api.post('/auth/login/', payload);
      login(res.data.tokens, res.data.user);
      navigate(redirect);
    } catch (err: any) {
      const errData = err.response?.data || {};
      if (err.response?.status === 403 && errData.mfa_enroll_required) {
        setMfaEnrollRequired(true);
        setMfaRequired(false);
        setErrorMsg(
          errData.error ||
            'MFA enrollment is required for administrator accounts. Please enroll a TOTP device in the admin security settings before signing in.'
        );
      } else if (err.response?.status === 403 && errData.mfa_required) {
        setMfaRequired(true);
        setErrorMsg('');
      } else {
        setErrorMsg(errData.error || 'Invalid email or password.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-[80vh] flex items-center justify-center py-16 px-4">
      <div className="w-full max-w-md bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm space-y-6">
        <div className="text-center space-y-2">
          <span className="text-[10px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">Client Portal</span>
          <h1 className="font-serif text-2xl text-[#F8F4EE]">Sign In to JyotiMirrors</h1>
          <p className="text-xs text-[#B9AD9D] font-light">Track architectural orders and custom quotations</p>
        </div>

        {mfaEnrollRequired && (
          <div className="p-3.5 bg-amber-950/40 border border-amber-700/70 rounded text-xs text-amber-200 space-y-1">
            <div className="font-semibold flex items-center gap-2 text-amber-300">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Administrator MFA Enrollment Required</span>
            </div>
            <p className="text-[11px] leading-relaxed text-amber-200/90">
              Your administrator account does not have an active TOTP authenticator device. Please enroll a TOTP device via Django Admin or ask a Super Administrator to provision one before signing in.
            </p>
          </div>
        )}

        {errorMsg && !mfaEnrollRequired && (
          <div className="p-3 bg-red-950/40 border border-red-800 rounded text-xs text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="text-[11px] uppercase tracking-wider font-semibold text-[#F8F4EE] block mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#B9AD9D] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (mfaRequired) {
                    setMfaRequired(false);
                    setOtpToken('');
                  }
                }}
                placeholder="name@architects.in"
                className="w-full pl-9 pr-4 py-2.5 text-xs bg-[#11100E] text-[#F8F4EE] border border-[#3B3027] rounded-sm focus:outline-none focus:border-[#DCC7A1]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] uppercase tracking-wider font-semibold text-[#F8F4EE]">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-[11px] text-[#DCC7A1] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#B9AD9D] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (mfaRequired) {
                    setMfaRequired(false);
                    setOtpToken('');
                  }
                }}
                placeholder="••••••••"
                className="w-full pl-9 pr-4 py-2.5 text-xs bg-[#11100E] text-[#F8F4EE] border border-[#3B3027] rounded-sm focus:outline-none focus:border-[#DCC7A1]"
              />
            </div>
          </div>

          {mfaRequired && (
            <div className="p-3 bg-[#11100E] border border-[#6F4E37] rounded-sm space-y-2">
              <label className="text-[11px] uppercase tracking-wider font-semibold text-[#DCC7A1] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Two-Factor Authentication Code</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                autoFocus
                maxLength={16}
                value={otpToken}
                onChange={(e) => setOtpToken(e.target.value)}
                placeholder="Enter 6-digit TOTP or recovery code"
                className="w-full px-3 py-2.5 text-xs font-mono tracking-widest bg-[#1C1916] text-[#F8F4EE] border border-[#3B3027] rounded-sm focus:outline-none focus:border-[#DCC7A1]"
              />
              <p className="text-[11px] text-[#B9AD9D]">
                Enter the 6-digit code from your authenticator app or a static recovery code.
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded-sm hover:bg-[#E7D5B5] transition-colors disabled:opacity-50"
          >
            {submitting ? 'Authenticating...' : mfaRequired ? 'Verify & Sign In' : 'Sign In'}
          </button>
        </form>

        <div className="text-center text-xs text-[#B9AD9D] pt-2 border-t border-[#3B3027]">
          <span>Don't have an account? </span>
          <Link to="/register" className="text-[#DCC7A1] font-semibold hover:underline">
            Register Here
          </Link>
        </div>
      </div>
    </div>
  );
};
