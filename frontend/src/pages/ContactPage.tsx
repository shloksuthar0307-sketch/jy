import React, { useState } from 'react';
import { api } from '../services/api';
import {
  TextureCard,
  TextAnimate,
  RevealSection,
  LuxuryButton,
  LuxuryInput,
  LuxuryTextarea,
} from '../components/cult';
import { MapPin, Mail, Phone, CheckCircle2, AlertCircle } from 'lucide-react';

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
        <RevealSection className="text-center space-y-3">
          <span className="text-[11px] uppercase tracking-[0.26em] text-[#DCC7A1] font-medium block">
            Concierge &amp; Inquiries
          </span>
          <TextAnimate
            as="h1"
            text="Contact JyotiMirrors"
            highlightWords={['JyotiMirrors']}
            className="text-3xl sm:text-5xl"
          />
          <p className="text-sm text-[#B9AD9D] font-light">Ahmedabad, Gujarat, India</p>
        </RevealSection>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
          {/* Info */}
          <RevealSection>
            <TextureCard innerFrame className="p-8 sm:p-10 space-y-6">
              <div>
                <h3 className="font-serif text-2xl sm:text-3xl text-[#DCC7A1]">Architectural Studio</h3>
                <div className="w-12 h-px bg-[#6F4E37] mt-3" />
              </div>
              <p className="text-xs sm:text-sm text-[#B9AD9D] leading-relaxed font-light">
                We welcome interior designers, architects, and private clients to discuss material finishes, custom dimensioning, and project timelines.
              </p>
              <div className="space-y-4 pt-4 border-t border-[#3B3027] text-xs text-[#B9AD9D]">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#DCC7A1] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    33/1,33/2 Sundarvan shoping centre Naroda kathvada road , Ahmedabad , India
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                  <span>jyotiengg123@gmail.com</span>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                  <span>+91 9173113939</span>
                </div>
              </div>
            </TextureCard>
          </RevealSection>

          {/* Form */}
          <RevealSection delay={0.08}>
            <TextureCard className="p-8 sm:p-10">
              {submitted ? (
                <div className="text-center py-12 space-y-4">
                  <CheckCircle2 className="w-12 h-12 text-[#DCC7A1] mx-auto" />
                  <h3 className="font-serif text-2xl text-[#F8F4EE]">Message Delivered</h3>
                  <p className="text-xs text-[#B9AD9D] font-light">
                    Our architectural concierge will respond within 4 business hours.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {errorMsg && (
                    <div className="p-3 bg-[#6F4E37]/25 text-[#F8F4EE] text-xs rounded-sm border border-[#6F4E37] flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}
                  <LuxuryInput
                    label="Your Name *"
                    type="text"
                    required
                    placeholder="Ar. Meera Patel"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <LuxuryInput
                      label="Email Address *"
                      type="email"
                      required
                      placeholder="name@studio.in"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />
                    <LuxuryInput
                      label="Phone"
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>
                  <LuxuryInput
                    label="Project Subject *"
                    type="text"
                    required
                    placeholder="Bespoke Vanity Mirror / Partition Enquiry"
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  />
                  <LuxuryTextarea
                    label="Project Message / Spatial Scope *"
                    required
                    rows={4}
                    placeholder="Share dimensions, site city, or timeline..."
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  />
                  <LuxuryButton
                    type="submit"
                    variant="primary"
                    size="lg"
                    disabled={submitting}
                    className="w-full"
                  >
                    {submitting ? 'Transmitting...' : 'Send Message'}
                  </LuxuryButton>
                </form>
              )}
            </TextureCard>
          </RevealSection>
        </div>
      </div>
    </div>
  );
};
