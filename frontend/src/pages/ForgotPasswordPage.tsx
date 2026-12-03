import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { TextureCard, RevealSection, LuxuryButton, LuxuryInput } from '../components/cult';
import { Mail, CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      await api.post('/auth/password/reset/', { email: email.trim().toLowerCase() });
      setSubmitted(true);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || 'Unable to process password reset request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-[80vh] flex items-center justify-center py-16 px-4">
      <RevealSection className="w-full max-w-md">
        <TextureCard innerFrame className="p-8 sm:p-10 space-y-6">
          <div className="text-center space-y-2">
            <span className="text-[10px] uppercase tracking-[0.26em] text-[#DCC7A1] font-medium block">
              Account Recovery
            </span>
            <h1 className="font-serif text-3xl text-[#F8F4EE] font-normal">Reset Your Password</h1>
            <p className="text-xs text-[#B9AD9D] font-light">
              Enter your registered email address to receive password reset instructions.
            </p>
          </div>

          {errorMsg && (
            <div className="p-3.5 bg-[#6F4E37]/25 border border-[#6F4E37] rounded-sm text-xs text-[#F8F4EE] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#DCC7A1] shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {submitted ? (
            <div className="p-6 bg-[#11100E] border border-[#DCC7A1]/50 rounded-sm text-center space-y-4">
              <CheckCircle2 className="w-8 h-8 text-[#DCC7A1] mx-auto" />
              <h3 className="font-serif text-xl text-[#F8F4EE]">Reset Instructions Dispatched</h3>
              <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                If an account is associated with <span className="text-[#DCC7A1] font-medium">{email}</span>, you will receive an email shortly containing a secure password reset link.
              </p>
              <div className="pt-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 text-xs text-[#DCC7A1] hover:text-[#E7D5B5] font-medium uppercase tracking-[0.18em]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Return to Sign In
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <LuxuryInput
                label="Email Address"
                icon={<Mail className="w-4 h-4" />}
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
              />

              <LuxuryButton type="submit" variant="primary" size="md" disabled={submitting} className="w-full">
                {submitting ? 'Dispatching...' : 'Send Reset Link'}
              </LuxuryButton>

              <div className="text-center pt-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-xs text-[#B9AD9D] hover:text-[#DCC7A1] transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                </Link>
              </div>
            </form>
          )}
        </TextureCard>
      </RevealSection>
    </div>
  );
};
