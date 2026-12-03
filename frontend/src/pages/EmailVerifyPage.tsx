import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { TextureCard, RevealSection, LuxuryLinkButton } from '../components/cult';
import { AlertCircle, RefreshCw, ArrowRight, ShieldCheck } from 'lucide-react';

export const EmailVerifyPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const uid = searchParams.get('uid') || '';
  const token = searchParams.get('token') || '';

  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!uid || !token) {
      setLoading(false);
      setErrorMsg('Missing verification parameters. Please use the link sent to your registered email.');
      return;
    }

    const verifyToken = async () => {
      try {
        await api.post('/auth/verify-email/', { uid, token });
        setSuccess(true);
      } catch (err: any) {
        setErrorMsg(err.response?.data?.error || 'Verification link is invalid or has expired.');
      } finally {
        setLoading(false);
      }
    };

    verifyToken();
  }, [uid, token]);

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-[80vh] flex items-center justify-center py-16 px-4">
      <RevealSection className="w-full max-w-md">
        <TextureCard innerFrame className="p-8 sm:p-10 space-y-6 text-center">
          <span className="text-[10px] uppercase tracking-[0.26em] text-[#DCC7A1] font-medium block">
            Client Account Security
          </span>

          {loading ? (
            <div className="py-8 space-y-4">
              <RefreshCw className="w-8 h-8 text-[#DCC7A1] animate-spin mx-auto" />
              <h2 className="font-serif text-2xl text-[#F8F4EE]">Verifying Your Email Address...</h2>
              <p className="text-xs text-[#B9AD9D] font-light">
                Validating cryptographic authentication token with JyotiMirrors servers.
              </p>
            </div>
          ) : success ? (
            <div className="space-y-5">
              <div className="w-16 h-16 bg-[#11100E] border border-[#DCC7A1] rounded-full flex items-center justify-center mx-auto">
                <ShieldCheck className="w-8 h-8 text-[#DCC7A1]" />
              </div>
              <h2 className="font-serif text-3xl text-[#F8F4EE]">Email Address Verified</h2>
              <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                Your email address has been verified. You now enjoy unrestricted access to architectural checkout, quotation downloads, and live fabrication tracking.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                <LuxuryLinkButton to="/checkout" variant="primary" size="sm" className="w-full sm:w-auto">
                  Proceed to Checkout
                </LuxuryLinkButton>
                <LuxuryLinkButton to="/shop" variant="secondary" size="sm" className="w-full sm:w-auto">
                  Explore Collection
                </LuxuryLinkButton>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <AlertCircle className="w-12 h-12 text-[#DCC7A1] mx-auto" />
              <h2 className="font-serif text-2xl text-[#F8F4EE]">Verification Failed</h2>
              <p className="text-xs text-[#F8F4EE] bg-[#6F4E37]/25 p-3.5 rounded-sm border border-[#6F4E37]">
                {errorMsg}
              </p>
              <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                If your link has expired, you can request a new verification email from your client dashboard or profile page.
              </p>
              <div className="pt-2">
                <LuxuryLinkButton to="/dashboard" variant="primary" size="sm">
                  <span>Go to Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </LuxuryLinkButton>
              </div>
            </div>
          )}
        </TextureCard>
      </RevealSection>
    </div>
  );
};
