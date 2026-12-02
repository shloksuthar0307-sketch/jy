import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, ArrowRight, Home, Sparkles } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-[80vh] flex items-center justify-center py-16 px-4">
      <div className="max-w-md w-full text-center space-y-6 bg-[#1C1916] border border-[#3B3027] p-8 sm:p-12 rounded-sm">
        <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold flex items-center justify-center gap-2">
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
          <Link
            to="/"
            className="w-full sm:w-auto px-6 py-2.5 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded-sm hover:bg-[#E7D5B5] transition-colors inline-flex items-center justify-center gap-2"
          >
            <Home className="w-3.5 h-3.5" /> Back Home
          </Link>
          <Link
            to="/shop"
            className="w-full sm:w-auto px-6 py-2.5 border border-[#3B3027] text-[#F8F4EE] text-xs uppercase tracking-widest font-semibold rounded-sm hover:border-[#DCC7A1] hover:text-[#DCC7A1] transition-colors inline-flex items-center justify-center gap-2"
          >
            Explore Shop <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="pt-4 border-t border-[#3B3027]/60 text-xs text-[#B9AD9D]">
          <span>Need custom architectural manufacturing? </span>
          <Link to="/custom-quote" className="text-[#DCC7A1] font-medium hover:underline">
            Request a Quote
          </Link>
        </div>
      </div>
    </div>
  );
};
