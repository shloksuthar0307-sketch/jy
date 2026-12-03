import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import {
  TextureCard,
  RevealSection,
  LuxuryButton,
  LuxuryLinkButton,
  LuxuryInput,
} from '../components/cult';
import { Lock, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';

export const PasswordResetPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const uid = searchParams.get('uid') || '';
  const token = searchParams.get('token') || '';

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
        new_password: newPassword,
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
      <RevealSection className="w-full max-w-md">
        <TextureCard innerFrame className="p-8 sm:p-10 space-y-6">
          <div className="text-center space-y-2">
            <span className="text-[10px] uppercase tracking-[0.26em] text-[#DCC7A1] font-medium block">
              Security Credential Update
            </span>
            <h1 className="font-serif text-3xl text-[#F8F4EE] font-normal">Create New Password</h1>
            <p className="text-xs text-[#B9AD9D] font-light">
              Set a new high-security password for your JyotiMirrors client account.
            </p>
          </div>

          {(!uid || !token) && !success && (
            <div className="p-4 bg-[#6F4E37]/25 border border-[#6F4E37] rounded-sm text-xs text-[#F8F4EE] space-y-2">
              <p className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                <span>Missing or malformed password reset link.</span>
              </p>
              <Link to="/forgot-password" className="text-[#DCC7A1] font-medium underline block">
                Request a new reset link &rarr;
              </Link>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 bg-[#6F4E37]/25 border border-[#6F4E37] rounded-sm text-xs text-[#F8F4EE] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#DCC7A1] shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {success ? (
            <div className="p-6 bg-[#11100E] border border-[#DCC7A1]/50 rounded-sm text-center space-y-4">
              <CheckCircle2 className="w-10 h-10 text-[#DCC7A1] mx-auto" />
              <h3 className="font-serif text-xl text-[#F8F4EE]">Password Reset Complete</h3>
              <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                Your password has been successfully updated. All active sessions have been safely terminated.
              </p>
              <div className="pt-2">
                <LuxuryLinkButton to="/login" variant="primary" size="sm">
                  <span>Sign In Now</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </LuxuryLinkButton>
              </div>
            </div>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              <LuxuryInput
                label="New Password (min 10 characters)"
                icon={<Lock className="w-4 h-4" />}
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••••"
              />

              <LuxuryInput
                label="Confirm New Password"
                icon={<Lock className="w-4 h-4" />}
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••••"
              />

              <LuxuryButton
                type="submit"
                variant="primary"
                size="md"
                disabled={submitting || !uid || !token}
                className="w-full"
              >
                {submitting ? 'Updating...' : 'Set New Password'}
              </LuxuryButton>
            </form>
          )}
        </TextureCard>
      </RevealSection>
    </div>
  );
};
