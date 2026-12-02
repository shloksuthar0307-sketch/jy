import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { AlertCircle } from 'lucide-react';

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
  const navigate = useNavigate();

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
      <div className="w-full max-w-md bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm space-y-6">
        <div className="text-center space-y-2">
          <span className="text-[10px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">Join Portfolio</span>
          <h1 className="font-serif text-2xl text-[#F8F4EE]">Create Client Account</h1>
          <p className="text-xs text-[#B9AD9D] font-light">For residential clients, architects & specifiers</p>
        </div>

        {errorMsg && (
          <div className="p-3 bg-red-950/40 border border-red-800 rounded text-xs text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg ? (
          <div className="space-y-4 text-center py-4">
            <div className="p-4 bg-emerald-950/40 border border-emerald-800 rounded text-xs text-emerald-300 leading-relaxed">
              {successMsg}
            </div>
            <p className="text-xs text-[#B9AD9D]">
              Once verified, please sign in with your credentials.
            </p>
            <Link
              to="/login"
              className="inline-block px-6 py-2.5 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded-sm hover:bg-[#E7D5B5] transition-colors"
            >
              Go to Sign In
            </Link>
          </div>
        ) : (
        <form onSubmit={handleRegister} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] uppercase tracking-wider font-semibold text-[#F8F4EE] block mb-1">First Name</label>
              <input
                type="text"
                required
                value={formData.first_name}
                onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                className="w-full p-2.5 text-xs bg-[#11100E] text-[#F8F4EE] border border-[#3B3027] rounded-sm focus:outline-none focus:border-[#DCC7A1]"
              />
            </div>
            <div>
              <label className="text-[11px] uppercase tracking-wider font-semibold text-[#F8F4EE] block mb-1">Last Name</label>
              <input
                type="text"
                required
                value={formData.last_name}
                onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                className="w-full p-2.5 text-xs bg-[#11100E] text-[#F8F4EE] border border-[#3B3027] rounded-sm focus:outline-none focus:border-[#DCC7A1]"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-wider font-semibold text-[#F8F4EE] block mb-1">Email Address</label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full p-2.5 text-xs bg-[#11100E] text-[#F8F4EE] border border-[#3B3027] rounded-sm focus:outline-none focus:border-[#DCC7A1]"
            />
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-wider font-semibold text-[#F8F4EE] block mb-1">Phone Number</label>
            <input
              type="tel"
              required
              placeholder="+91 98765 43210"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className="w-full p-2.5 text-xs bg-[#11100E] text-[#F8F4EE] border border-[#3B3027] rounded-sm focus:outline-none focus:border-[#DCC7A1]"
            />
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-wider font-semibold text-[#F8F4EE] block mb-1">Password (Min 8 chars)</label>
            <input
              type="password"
              required
              minLength={8}
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full p-2.5 text-xs bg-[#11100E] text-[#F8F4EE] border border-[#3B3027] rounded-sm focus:outline-none focus:border-[#DCC7A1]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded-sm hover:bg-[#E7D5B5] transition-colors disabled:opacity-50"
          >
            {submitting ? 'Registering...' : 'Complete Registration'}
          </button>
        </form>
        )}

        <div className="text-center text-xs text-[#B9AD9D] pt-2 border-t border-[#3B3027]">
          <span>Already registered? </span>
          <Link to="/login" className="text-[#DCC7A1] font-semibold hover:underline">
            Sign In Here
          </Link>
        </div>
      </div>
    </div>
  );
};
