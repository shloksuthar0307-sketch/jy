import React from 'react';
import { Award, ShieldCheck, Factory, Sparkles, CheckCircle2 } from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
            Brand Heritage
          </span>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#F8F4EE] font-normal">
            15 Years of Crafting <br />
            <span className="italic font-light text-[#DCC7A1]">Reflections of Luxury</span>
          </h1>
          <p className="text-sm text-[#B9AD9D] font-light leading-relaxed">
            Headquartered in Ahmedabad, Gujarat, India, JyotiMirrors creates statement architectural mirrors, custom partition screens, and precision metal entrance pulls for India's most discerning residential and commercial spaces.
          </p>
        </div>

        {/* 6 Key Strengths Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm space-y-3">
            <Award className="w-8 h-8 text-[#DCC7A1]" />
            <h3 className="font-serif text-xl text-[#F8F4EE]">15 Years of Experience</h3>
            <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
              Decades of refined engineering combining automated CNC machining with hand-applied finishing techniques.
            </p>
          </div>
          <div className="bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm space-y-3">
            <ShieldCheck className="w-8 h-8 text-[#DCC7A1]" />
            <h3 className="font-serif text-xl text-[#F8F4EE]">500+ Completed Projects</h3>
            <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
              Architectural installations in premier villas, hotel lobbies, and penthouses nationwide.
            </p>
          </div>
          <div className="bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm space-y-3">
            <Factory className="w-8 h-8 text-[#DCC7A1]" />
            <h3 className="font-serif text-xl text-[#F8F4EE]">100+ Commercial Clients</h3>
            <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
              Trusted by leading interior architects, developers, and luxury homeowners across India.
            </p>
          </div>
        </div>

        {/* Quality Detail Section */}
        <div className="bg-[#1C1916] border border-[#3B3027] p-10 sm:p-14 rounded-sm grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-4">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
              The JyotiMirrors Standard
            </span>
            <h2 className="font-serif text-3xl text-[#F8F4EE]">
              Materials That Defy Time
            </h2>
            <p className="text-xs sm:text-sm text-[#B9AD9D] font-light leading-relaxed">
              Our mirrors utilize 5mm copper-free float glass with zero optical distortion. Metal extrusions are cut from solid brass and aerospace aluminum billet, treated with PVD coatings to preserve color depth forever.
            </p>
            <div className="space-y-2.5 pt-2 text-xs text-[#B9AD9D]">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#DCC7A1]" />
                <span>Custom Manufacturing according to client CAD blueprints</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#DCC7A1]" />
                <span>Reinforced timber crate packaging with shock dampening</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#DCC7A1]" />
                <span>Turnkey installation teams for large-scale architectural projects</span>
              </div>
            </div>
          </div>

          <div className="aspect-[4/3] rounded-sm overflow-hidden border border-[#3B3027]">
            <img
              src="/images/about-workshop.svg"
              alt="JyotiMirrors Luxury Interior"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
