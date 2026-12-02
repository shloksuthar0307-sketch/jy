import React, { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { Lock, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';

export const PasswordResetPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const uid = searchParams.get('uid') || '';
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!uid || !token) {
      setErrorMsg('Invalid or expired password reset link. Please request a new link.');
      return;
    }

    if (newPassword.length < 10) {
      setErrorMsg('Password must be at least 10 characters in length.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/auth/password/reset/confirm/', {
        uid,
        token,
        new_password: newPassword
      });
      setSuccess(true);
    } catch (err: any) {
      const respData = err.response?.data;
      if (respData?.error) {
        if (Array.isArray(respData.error)) {
          setErrorMsg(respData.error.join(' '));
        } else {
          setErrorMsg(respData.error);
        }
      } else {
        setErrorMsg('Failed to reset password. Link may have expired.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-[80vh] flex items-center justify-center py-16 px-4">
      <div className="w-full max-w-md bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm space-y-6">
        <div className="text-center space-y-2">
          <span className="text-[10px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
            Security Credential Update
          </span>
          <h1 className="font-serif text-2xl text-[#F8F4EE]">Create New Password</h1>
          <p className="text-xs text-[#B9AD9D] font-light">
            Set a new high-security password for your JyotiMirrors client account.
          </p>
        </div>

        {(!uid || !token) && !success && (
          <div className="p-4 bg-amber-950/40 border border-amber-800 rounded text-xs text-amber-300 space-y-2">
            <p className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Missing or malformed password reset link.</span>
            </p>
            <Link to="/forgot-password" className="text-[#DCC7A1] font-semibold underline block">
              Request a new reset link &rarr;
            </Link>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 bg-red-950/40 border border-red-800 rounded text-xs text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {success ? (
          <div className="p-6 bg-[#11100E] border border-[#DCC7A1]/40 rounded-sm text-center space-y-4">
            <CheckCircle2 className="w-10 h-10 text-[#DCC7A1] mx-auto" />
            <h3 className="font-serif text-xl text-[#F8F4EE]">Password Reset Complete</h3>
            <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
              Your password has been successfully updated. All active sessions have been safely terminated.
            </p>
            <div className="pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded-sm hover:bg-[#E7D5B5] transition-colors"
              >
                <span>Sign In Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            <div>
              <label className="text-[11px] uppercase tracking-wider font-semibold text-[#F8F4EE] block mb-1">
                New Password (min 10 characters)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#B9AD9D] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full pl-9 pr-4 py-2.5 text-xs bg-[#11100E] text-[#F8F4EE] border border-[#3B3027] rounded-sm focus:outline-none focus:border-[#DCC7A1]"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] uppercase tracking-wider font-semibold text-[#F8F4EE] block mb-1">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#B9AD9D] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full pl-9 pr-4 py-2.5 text-xs bg-[#11100E] text-[#F8F4EE] border border-[#3B3027] rounded-sm focus:outline-none focus:border-[#DCC7A1]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !uid || !token}
              className="w-full py-3 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded-sm hover:bg-[#E7D5B5] transition-colors disabled:opacity-50"
            >
              {submitting ? 'Updating...' : 'Set New Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
