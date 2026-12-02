import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { CheckCircle2, AlertCircle, RefreshCw, ArrowRight, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const EmailVerifyPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const uid = searchParams.get('uid') || '';
  const token = searchParams.get('token') || '';
  const { user } = useAuth();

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
      <div className="w-full max-w-md bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm space-y-6 text-center">
        <span className="text-[10px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold block">
          Client Account Security
        </span>

        {loading ? (
          <div className="py-8 space-y-4">
            <RefreshCw className="w-8 h-8 text-[#DCC7A1] animate-spin mx-auto" />
            <h2 className="font-serif text-xl text-[#F8F4EE]">Verifying Your Email Address...</h2>
            <p className="text-xs text-[#B9AD9D]">Validating cryptographic authentication token with JyotiMirrors servers.</p>
          </div>
        ) : success ? (
          <div className="space-y-5 animate-fadeIn">
            <div className="w-16 h-16 bg-[#11100E] border border-[#DCC7A1] rounded-full flex items-center justify-center mx-auto">
              <ShieldCheck className="w-8 h-8 text-[#DCC7A1]" />
            </div>
            <h2 className="font-serif text-2xl text-[#F8F4EE]">Email Address Verified</h2>
            <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
              Your email address has been verified. You now enjoy unrestricted access to architectural checkout, quotation downloads, and live fabrication tracking.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-3">
              <Link
                to="/checkout"
                className="w-full sm:w-auto px-6 py-2.5 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded-sm hover:bg-[#E7D5B5] transition-colors"
              >
                Proceed to Checkout
              </Link>
              <Link
                to="/shop"
                className="w-full sm:w-auto px-6 py-2.5 border border-[#3B3027] text-[#F8F4EE] text-xs uppercase tracking-widest font-semibold rounded-sm hover:border-[#DCC7A1] hover:text-[#DCC7A1] transition-colors"
              >
                Explore Collection
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <AlertCircle className="w-12 h-12 text-red-400 mx-auto" />
            <h2 className="font-serif text-xl text-[#F8F4EE]">Verification Failed</h2>
            <p className="text-xs text-red-300 bg-red-950/40 p-3 rounded border border-red-800">
              {errorMsg}
            </p>
            <p className="text-xs text-[#B9AD9D] leading-relaxed">
              If your link has expired, you can request a new verification email from your client dashboard or profile page.
            </p>
            <div className="pt-2">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded-sm hover:bg-[#E7D5B5] transition-colors"
              >
                Go to Dashboard <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
