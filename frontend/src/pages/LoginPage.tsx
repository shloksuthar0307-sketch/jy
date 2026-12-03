import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  TextureCard,
  RevealSection,
  LuxuryButton,
  LuxuryInput,
  luxuryInputClassName,
} from '../components/cult';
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
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-[82vh] flex items-center justify-center py-16 px-4">
      <RevealSection className="w-full max-w-md">
        <TextureCard innerFrame className="p-8 sm:p-10 space-y-6">
          <div className="text-center space-y-2">
            <span className="text-[10px] uppercase tracking-[0.26em] text-[#DCC7A1] font-medium block">
              Client Portal
            </span>
            <h1 className="font-serif text-3xl text-[#F8F4EE] font-normal">
              Sign In to JyotiMirrors
            </h1>
            <p className="text-xs text-[#B9AD9D] font-light">
              Track architectural orders and custom quotations
            </p>
          </div>

          {mfaEnrollRequired && (
            <div className="p-4 bg-[#6F4E37]/25 border border-[#6F4E37] rounded-sm text-xs text-[#F8F4EE] space-y-1.5">
              <div className="font-medium flex items-center gap-2 text-[#DCC7A1]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Administrator MFA Enrollment Required</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#B9AD9D]">
                Your administrator account does not have an active TOTP authenticator device. Please enroll a TOTP device via Django Admin or ask a Super Administrator to provision one before signing in.
              </p>
            </div>
          )}

          {errorMsg && !mfaEnrollRequired && (
            <div className="p-3.5 bg-[#6F4E37]/25 border border-[#6F4E37] rounded-sm text-xs text-[#F8F4EE] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#DCC7A1] shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <LuxuryInput
              label="Email Address"
              icon={<Mail className="w-4 h-4" />}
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
            />

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] uppercase tracking-[0.18em] font-medium text-[#B9AD9D]">
                  Password
                </label>
                <Link to="/forgot-password" className="text-[11px] text-[#DCC7A1] hover:text-[#E7D5B5] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#B9AD9D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                  className={`${luxuryInputClassName} pl-10`}
                />
              </div>
            </div>

            {mfaRequired && (
              <div className="p-4 bg-[#11100E] border border-[#6F4E37] rounded-sm space-y-2.5">
                <label className="text-[11px] uppercase tracking-[0.18em] font-medium text-[#DCC7A1] flex items-center gap-1.5">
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
                  className={`${luxuryInputClassName} font-mono tracking-widest bg-[#1C1916]`}
                />
                <p className="text-[11px] text-[#B9AD9D] font-light">
                  Enter the 6-digit code from your authenticator app or a static recovery code.
                </p>
              </div>
            )}

            <LuxuryButton type="submit" variant="primary" size="md" disabled={submitting} className="w-full">
              {submitting ? 'Authenticating...' : mfaRequired ? 'Verify & Sign In' : 'Sign In'}
            </LuxuryButton>
          </form>

          <div className="text-center text-xs text-[#B9AD9D] pt-3 border-t border-[#3B3027]">
            <span>Don&apos;t have an account? </span>
            <Link to="/register" className="text-[#DCC7A1] font-medium hover:text-[#E7D5B5] hover:underline">
              Register Here
            </Link>
          </div>
        </TextureCard>
      </RevealSection>
    </div>
  );
};
