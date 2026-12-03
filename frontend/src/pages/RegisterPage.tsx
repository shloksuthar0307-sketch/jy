import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import {
  TextureCard,
  RevealSection,
  LuxuryButton,
  LuxuryLinkButton,
  LuxuryInput,
} from '../components/cult';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

export const RegisterPage: React.FC = () => {
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    password: '',
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const res = await api.post('/auth/register/', formData);
      setSuccessMsg(res.data.message || 'Registration request received. Please check your email to verify your account.');
    } catch (err: any) {
      setErrorMsg(err.response?.data?.email?.[0] || 'Registration failed. Please check your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-[85vh] flex items-center justify-center py-16 px-4">
      <RevealSection className="w-full max-w-md">
        <TextureCard innerFrame className="p-8 sm:p-10 space-y-6">
          <div className="text-center space-y-2">
            <span className="text-[10px] uppercase tracking-[0.26em] text-[#DCC7A1] font-medium block">
              Join Portfolio
            </span>
            <h1 className="font-serif text-3xl text-[#F8F4EE] font-normal">Create Client Account</h1>
            <p className="text-xs text-[#B9AD9D] font-light">
              For residential clients, architects &amp; specifiers
            </p>
          </div>

          {errorMsg && (
            <div className="p-3.5 bg-[#6F4E37]/25 border border-[#6F4E37] rounded-sm text-xs text-[#F8F4EE] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#DCC7A1] shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg ? (
            <div className="space-y-5 text-center py-4">
              <div className="p-5 bg-[#11100E] border border-[#DCC7A1]/50 rounded-sm text-xs text-[#F8F4EE] leading-relaxed space-y-2">
                <CheckCircle2 className="w-7 h-7 text-[#DCC7A1] mx-auto" />
                <p>{successMsg}</p>
              </div>
              <p className="text-xs text-[#B9AD9D] font-light">
                Once verified, please sign in with your credentials.
              </p>
              <LuxuryLinkButton to="/login" variant="primary" size="md">
                Go to Sign In
              </LuxuryLinkButton>
            </div>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <LuxuryInput
                  label="First Name"
                  type="text"
                  required
                  value={formData.first_name}
                  onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                />
                <LuxuryInput
                  label="Last Name"
                  type="text"
                  required
                  value={formData.last_name}
                  onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                />
              </div>

              <LuxuryInput
                label="Email Address"
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />

              <LuxuryInput
                label="Phone Number"
                type="tel"
                required
                placeholder="+91 98765 43210"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />

              <LuxuryInput
                label="Password (Min 8 chars)"
                type="password"
                required
                minLength={8}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              />

              <LuxuryButton type="submit" variant="primary" size="md" disabled={submitting} className="w-full">
                {submitting ? 'Registering...' : 'Complete Registration'}
              </LuxuryButton>
            </form>
          )}

          <div className="text-center text-xs text-[#B9AD9D] pt-3 border-t border-[#3B3027]">
            <span>Already registered? </span>
            <Link to="/login" className="text-[#DCC7A1] font-medium hover:text-[#E7D5B5] hover:underline">
              Sign In Here
            </Link>
          </div>
        </TextureCard>
      </RevealSection>
    </div>
  );
};
