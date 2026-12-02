import React, { useState } from 'react';
import { api } from '../services/api';
import { MapPin, Mail, Phone, CheckCircle2 } from 'lucide-react';

export const ContactPage: React.FC = () => {
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await api.post('/contact/', formData);
      setSubmitted(true);
    } catch {
      setErrorMsg('Failed to send enquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-16">
      <div className="max-w-6xl mx-auto px-4 space-y-12">
        <div className="text-center space-y-3">
          <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
            Concierge & Inquiries
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE]">
            Contact JyotiMirrors
          </h1>
          <p className="text-sm text-[#B9AD9D] font-light">Ahmedabad, Gujarat, India</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
          {/* Info */}
          <div className="bg-[#1C1916] border border-[#3B3027] p-8 sm:p-10 rounded-sm space-y-6">
            <h3 className="font-serif text-2xl text-[#DCC7A1]">Architectural Studio</h3>
            <p className="text-xs text-[#B9AD9D] leading-relaxed font-light">
              We welcome interior designers, architects, and private clients to discuss material finishes, custom dimensioning, and project timelines.
            </p>
            <div className="space-y-4 pt-4 text-xs text-[#B9AD9D]">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#DCC7A1] shrink-0" />
                <span>33/1,33/2 Sundarvan shoping centre Naroda kathvada road , Ahmedabad , India</span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-[#DCC7A1] shrink-0" />
                <span>jyotiengg123@gmail.com</span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="w-5 h-5 text-[#DCC7A1] shrink-0" />
                <span>+91 9173113939</span>
              </div>
            </div>
          </div>

          {/* Form */}
          <div className="bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm">
            {submitted ? (
              <div className="text-center py-12 space-y-4">
                <CheckCircle2 className="w-12 h-12 text-[#DCC7A1] mx-auto" />
                <h3 className="font-serif text-2xl text-[#F8F4EE]">Message Delivered</h3>
                <p className="text-xs text-[#B9AD9D]">Our architectural concierge will respond within 4 business hours.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {errorMsg && (
                  <div className="p-3 bg-red-950/40 text-red-300 text-xs rounded border border-red-800">{errorMsg}</div>
                )}
                <input
                  type="text"
                  required
                  placeholder="Your Name *"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full p-3 text-xs bg-[#11100E] text-[#F8F4EE] placeholder-[#B9AD9D]/60 border border-[#3B3027] rounded focus:outline-none focus:border-[#DCC7A1]"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="email"
                    required
                    placeholder="Email Address *"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full p-3 text-xs bg-[#11100E] text-[#F8F4EE] placeholder-[#B9AD9D]/60 border border-[#3B3027] rounded focus:outline-none focus:border-[#DCC7A1]"
                  />
                  <input
                    type="tel"
                    placeholder="Phone"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full p-3 text-xs bg-[#11100E] text-[#F8F4EE] placeholder-[#B9AD9D]/60 border border-[#3B3027] rounded focus:outline-none focus:border-[#DCC7A1]"
                  />
                </div>
                <input
                  type="text"
                  required
                  placeholder="Project Subject *"
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  className="w-full p-3 text-xs bg-[#11100E] text-[#F8F4EE] placeholder-[#B9AD9D]/60 border border-[#3B3027] rounded focus:outline-none focus:border-[#DCC7A1]"
                />
                <textarea
                  required
                  rows={4}
                  placeholder="Project Message / Spatial Scope *"
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  className="w-full p-3 text-xs bg-[#11100E] text-[#F8F4EE] placeholder-[#B9AD9D]/60 border border-[#3B3027] rounded focus:outline-none focus:border-[#DCC7A1]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded hover:bg-[#E7D5B5] disabled:opacity-50 transition-colors"
                >
                  {submitting ? 'Transmitting...' : 'Send Message'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
