import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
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
      <div className="w-full max-w-md bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm space-y-6">
        <div className="text-center space-y-2">
          <span className="text-[10px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
            Account Recovery
          </span>
          <h1 className="font-serif text-2xl text-[#F8F4EE]">Reset Your Password</h1>
          <p className="text-xs text-[#B9AD9D] font-light">
            Enter your registered email address to receive password reset instructions.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 bg-red-950/40 border border-red-800 rounded text-xs text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {submitted ? (
          <div className="p-5 bg-[#11100E] border border-[#DCC7A1]/40 rounded-sm text-center space-y-4">
            <CheckCircle2 className="w-8 h-8 text-[#DCC7A1] mx-auto" />
            <h3 className="font-serif text-lg text-[#F8F4EE]">Reset Instructions Dispatched</h3>
            <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
              If an account is associated with <span className="text-[#DCC7A1] font-medium">{email}</span>, you will receive an email shortly containing a secure password reset link.
            </p>
            <div className="pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 text-xs text-[#DCC7A1] hover:text-[#E7D5B5] font-semibold uppercase tracking-wider"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Return to Sign In
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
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
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full pl-9 pr-4 py-2.5 text-xs bg-[#11100E] text-[#F8F4EE] border border-[#3B3027] rounded-sm focus:outline-none focus:border-[#DCC7A1]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded-sm hover:bg-[#E7D5B5] transition-colors disabled:opacity-50"
            >
              {submitting ? 'Dispatching...' : 'Send Reset Link'}
            </button>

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
      </div>
    </div>
  );
};
