import React from 'react';
import {
  TextureCard,
  TextAnimate,
  RevealSection,
  StaggerGrid,
  StaggerItem,
  LuxuryLinkButton,
} from '../components/cult';
import { Award, ShieldCheck, Factory, CheckCircle2, ArrowRight } from 'lucide-react';

export const AboutPage: React.FC = () => {
  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen">
      {/* Header Section (#11100E) */}
      <section className="py-20 border-b border-[#3B3027]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <RevealSection className="text-center max-w-3xl mx-auto space-y-4">
            <span className="text-[11px] uppercase tracking-[0.26em] text-[#DCC7A1] font-medium block">
              Brand Heritage
            </span>
            <TextAnimate
              as="h1"
              text="15 Years of Crafting Reflections of Luxury"
              highlightWords={['Reflections', 'Luxury']}
              className="text-4xl sm:text-5xl lg:text-6xl leading-tight"
            />
            <p className="text-sm text-[#B9AD9D] font-light leading-relaxed">
              Headquartered in Ahmedabad, Gujarat, India, JyotiMirrors creates statement architectural mirrors, custom partition screens, and precision metal entrance pulls for India&apos;s most discerning residential and commercial spaces.
            </p>
          </RevealSection>

          {/* 3 Key Strengths Grid */}
          <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <StaggerItem>
              <TextureCard interactive className="p-8 h-full space-y-4">
                <div className="flex items-center justify-between">
                  <Award className="w-7 h-7 text-[#DCC7A1]" />
                  <span className="font-serif text-3xl text-[#DCC7A1]">15</span>
                </div>
                <h3 className="font-serif text-2xl text-[#F8F4EE]">Years of Experience</h3>
                <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                  Decades of refined engineering combining automated CNC machining with hand-applied finishing techniques.
                </p>
              </TextureCard>
            </StaggerItem>
            <StaggerItem>
              <TextureCard interactive className="p-8 h-full space-y-4">
                <div className="flex items-center justify-between">
                  <ShieldCheck className="w-7 h-7 text-[#DCC7A1]" />
                  <span className="font-serif text-3xl text-[#DCC7A1]">500+</span>
                </div>
                <h3 className="font-serif text-2xl text-[#F8F4EE]">Completed Projects</h3>
                <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                  Architectural installations in premier villas, hotel lobbies, and penthouses nationwide.
                </p>
              </TextureCard>
            </StaggerItem>
            <StaggerItem>
              <TextureCard interactive className="p-8 h-full space-y-4">
                <div className="flex items-center justify-between">
                  <Factory className="w-7 h-7 text-[#DCC7A1]" />
                  <span className="font-serif text-3xl text-[#DCC7A1]">100+</span>
                </div>
                <h3 className="font-serif text-2xl text-[#F8F4EE]">Commercial Clients</h3>
                <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                  Trusted by leading interior architects, developers, and luxury homeowners across India.
                </p>
              </TextureCard>
            </StaggerItem>
          </StaggerGrid>
        </div>
      </section>

      {/* Quality Detail Section (#1C1916) */}
      <section className="bg-[#1C1916] py-20 border-b border-[#3B3027] bg-architectural-grain">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <RevealSection>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 items-center">
              <div className="space-y-6">
                <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium block">
                  The JyotiMirrors Standard
                </span>
                <h2 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE]">
                  Materials That Defy Time
                </h2>
                <div className="w-16 h-px bg-[#6F4E37]" />
                <p className="text-xs sm:text-sm text-[#B9AD9D] font-light leading-relaxed">
                  Our mirrors utilize 5mm copper-free float glass with zero optical distortion. Metal extrusions are cut from solid brass and aerospace aluminum billet, treated with PVD coatings to preserve color depth for decades.
                </p>
                <div className="space-y-3 pt-2 text-xs text-[#B9AD9D]">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                    <span>Custom Manufacturing according to client CAD blueprints</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                    <span>Reinforced timber crate packaging with shock dampening</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                    <span>Turnkey installation teams for large-scale architectural projects</span>
                  </div>
                </div>
                <div className="pt-4">
                  <LuxuryLinkButton to="/custom-quote" variant="primary" size="md">
                    <span>Discuss Your Project</span>
                    <ArrowRight className="w-4 h-4" />
                  </LuxuryLinkButton>
                </div>
              </div>

              <TextureCard className="aspect-[4/3] bg-[#11100E]">
                <img
                  src="/images/about-workshop.svg"
                  alt="JyotiMirrors Luxury Interior"
                  className="w-full h-full object-cover"
                />
              </TextureCard>
            </div>
          </RevealSection>
        </div>
      </section>
    </div>
  );
};
