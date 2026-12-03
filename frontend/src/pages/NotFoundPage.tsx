import React from 'react';
import { Link } from 'react-router-dom';
import { TextureCard, RevealSection, LuxuryLinkButton } from '../components/cult';
import { ArrowRight, Home, Sparkles } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-[80vh] flex items-center justify-center py-16 px-4">
      <RevealSection className="max-w-md w-full">
        <TextureCard innerFrame className="text-center space-y-6 p-8 sm:p-12">
          <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium flex items-center justify-center gap-2">
            <Sparkles className="w-3.5 h-3.5" /> 404 • Reflection Lost
          </span>

          <h1 className="font-serif text-5xl sm:text-6xl text-[#F8F4EE] font-normal">
            Page Not <br />
            <span className="italic font-light text-[#DCC7A1]">Found</span>
          </h1>

          <p className="text-xs sm:text-sm text-[#B9AD9D] font-light leading-relaxed">
            The architectural space or collection piece you are searching for does not exist or may have been relocated in our catalog.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <LuxuryLinkButton to="/" variant="primary" size="sm" className="w-full sm:w-auto">
              <Home className="w-3.5 h-3.5" /> Back Home
            </LuxuryLinkButton>
            <LuxuryLinkButton to="/shop" variant="secondary" size="sm" className="w-full sm:w-auto">
              Explore Shop <ArrowRight className="w-3.5 h-3.5" />
            </LuxuryLinkButton>
          </div>

          <div className="pt-4 border-t border-[#3B3027] text-xs text-[#B9AD9D]">
            <span>Need custom architectural manufacturing? </span>
            <Link to="/custom-quote" className="text-[#DCC7A1] font-medium hover:underline">
              Request a Quote
            </Link>
          </div>
        </TextureCard>
      </RevealSection>
    </div>
  );
};
