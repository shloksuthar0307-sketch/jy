import React from 'react';
import {
  TextureCard,
  TextAnimate,
  RevealSection,
  StaggerGrid,
  StaggerItem,
  ExpandableShowcase,
  LuxuryLinkButton,
} from '../components/cult';
import {
  Sparkles,
  Award,
  ShieldCheck,
  Cpu,
  Layers,
  Eye,
  CheckCircle2,
  Wrench,
  PackageCheck,
} from 'lucide-react';

export const CraftsmanshipPage: React.FC = () => {
  const pillars = [
    {
      icon: <Eye className="w-5 h-5 text-[#DCC7A1]" />,
      title: '5mm Copper-Free Float Glass',
      tagline: 'Zero Optical Distortion & Anti-Oxidation',
      desc: 'We utilize high-purity optical float glass treated with silvered reflection layers and sealed multi-tier backing. Resists humidity and black-edge oxidation even in intensive steam bathroom environments.',
    },
    {
      icon: <Cpu className="w-5 h-5 text-[#DCC7A1]" />,
      title: 'CNC Laser & Waterjet Cutting',
      tagline: 'Tolerances Engineered to ±0.1mm',
      desc: 'Aerospace-grade 6061 aluminum and solid architectural brass billets are cut on multi-axis CNC laser and waterjet tables, enabling intricate geometric jaali partitions and flawless mirror contours.',
    },
    {
      icon: <Layers className="w-5 h-5 text-[#DCC7A1]" />,
      title: 'PVD Vacuum Deposition',
      tagline: 'Atomic-Bonded Eternal Architectural Finishes',
      desc: 'Physical Vapor Deposition (PVD) bonds titanium and zirconium alloys at molecular depth. Our Brushed Brass, Satin Rose Gold, and Matte Charcoal finishes never tarnish, peel, or corrode.',
    },
    {
      icon: <Wrench className="w-5 h-5 text-[#DCC7A1]" />,
      title: 'Integrated Smart Electronics',
      tagline: 'Dual CCT Dimming & Demister Heating',
      desc: 'Low-voltage touch switch sensors control dual-tone color temperature (3000K warm to 6000K daylight) and integrated anti-fog heating pads with high-efficiency 50,000-hour LED longevity.',
    },
    {
      icon: <PackageCheck className="w-5 h-5 text-[#DCC7A1]" />,
      title: 'Reinforced Timber Crating',
      tagline: 'Drop-Tested Fragile Logistics',
      desc: 'Every piece is nestled in shock-absorbent closed-cell foam and bolted inside ISPM-15 heat-treated plywood crates, guaranteeing 100% transit safety across all Indian states and export transit.',
    },
  ];

  const workflowSteps = [
    {
      id: 'stage-01',
      eyebrow: 'Stage 01',
      title: 'CAD & Architectural Intake',
      subtitle: 'Blueprints, DWG/DXF & Dimensional Parameters',
      content:
        'Submit your architectural blueprints, floorplans, or DWG/DXF files through our bespoke quotation studio for immediate engineering review.',
    },
    {
      id: 'stage-02',
      eyebrow: 'Stage 02',
      title: 'Structural Feasibility & 3D Drafting',
      subtitle: 'Load Bearing & Conduit Integration',
      content:
        'Our Ahmedabad engineering team evaluates wall anchoring, electrical conduit routing, and extrusion thicknesses before cutting begins.',
    },
    {
      id: 'stage-03',
      eyebrow: 'Stage 03',
      title: 'CNC Profiling & Waterjet Milling',
      subtitle: 'Multi-Axis Laser Precision',
      content:
        'Precision laser cutting of architectural framing, decorative fretwork, solid brass pulls, and geometric wall partition screens to ±0.1mm tolerances.',
    },
    {
      id: 'stage-04',
      eyebrow: 'Stage 04',
      title: 'Hand-Polishing & PVD Coating',
      subtitle: 'Artisanal Surface Metallurgy',
      content:
        'Master artisans hand-buff weld seams and apply vacuum PVD titanium or matte architectural powder coats.',
    },
    {
      id: 'stage-05',
      eyebrow: 'Stage 05',
      title: 'Optical QC & Cleanroom Assembly',
      subtitle: 'Lumen Calibration & Edge Sealing',
      content:
        'Defect-free mirror mounting, defogger wiring, and illumination testing under laboratory lumen meters.',
    },
    {
      id: 'stage-06',
      eyebrow: 'Stage 06',
      title: 'Heavy-Duty Crating & Site Dispatch',
      subtitle: 'Insured Pan-India Logistics',
      content:
        'Secure palletization inside custom ISPM-15 timber crates with shock-watch sensors and door-step freight delivery.',
    },
  ];

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen">
      {/* Hero & Heritage Badges (#11100E) */}
      <section className="py-20 border-b border-[#3B3027]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <RevealSection className="text-center max-w-3xl mx-auto space-y-4">
            <span className="text-[11px] uppercase tracking-[0.26em] text-[#DCC7A1] font-medium flex items-center justify-center gap-2">
              <Sparkles className="w-3.5 h-3.5" /> Ahmedabad Manufacturing Facility
            </span>
            <TextAnimate
              as="h1"
              text="Where Precision Engineering Meets Master Craftsmanship"
              highlightWords={['Master', 'Craftsmanship']}
              className="text-4xl sm:text-5xl lg:text-6xl leading-tight"
            />
            <p className="text-sm text-[#B9AD9D] font-light leading-relaxed">
              With 15 years of industry experience, JyotiMirrors bridges computer-guided industrial precision and the irreplaceable intuition of master Indian artisans.
            </p>
          </RevealSection>

          <RevealSection delay={0.08}>
            <TextureCard className="grid grid-cols-1 md:grid-cols-3 gap-6 p-8">
              <div className="flex items-center justify-center gap-3.5">
                <Award className="w-6 h-6 text-[#DCC7A1] shrink-0" />
                <div>
                  <span className="font-serif text-2xl text-[#F8F4EE] block">15 Years Experience</span>
                  <span className="text-[11px] text-[#B9AD9D]">Refined Manufacturing Mastery</span>
                </div>
              </div>
              <div className="flex items-center justify-center gap-3.5 border-y md:border-y-0 md:border-x border-[#3B3027] py-4 md:py-0">
                <ShieldCheck className="w-6 h-6 text-[#DCC7A1] shrink-0" />
                <div>
                  <span className="font-serif text-2xl text-[#F8F4EE] block">500+ Projects</span>
                  <span className="text-[11px] text-[#B9AD9D]">Delivered Across India</span>
                </div>
              </div>
              <div className="flex items-center justify-center gap-3.5">
                <Cpu className="w-6 h-6 text-[#DCC7A1] shrink-0" />
                <div>
                  <span className="font-serif text-2xl text-[#F8F4EE] block">100+ Commercial Clients</span>
                  <span className="text-[11px] text-[#B9AD9D]">Trusted by Top Specifiers</span>
                </div>
              </div>
            </TextureCard>
          </RevealSection>
        </div>
      </section>

      {/* Philosophy (#1C1916) */}
      <section className="bg-[#1C1916] py-20 border-b border-[#3B3027] bg-architectural-grain">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-14 items-center">
          <RevealSection className="space-y-6">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium block">
              The Philosophy
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE]">
              Every Space Deserves a Unique Architectural Statement
            </h2>
            <div className="w-16 h-px bg-[#6F4E37]" />
            <p className="text-xs sm:text-sm text-[#B9AD9D] font-light leading-relaxed">
              We reject mass-produced compromises. Whether engineering a 14-foot laser-cut metal foyer partition wall or crafting an organic-contoured ambient LED vanity mirror, our facility in Ahmedabad designs custom pieces tailored to exact architectural parameters.
            </p>
            <div className="space-y-3 pt-2 text-xs text-[#B9AD9D]">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                <span>Zero green edge distortion with high-purity low-iron float glass</span>
              </div>
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                <span>Architectural-grade solid brass and marine 316 stainless options</span>
              </div>
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                <span>Custom CAD blueprint execution with ±0.1mm dimensional fidelity</span>
              </div>
            </div>
          </RevealSection>

          <RevealSection delay={0.1}>
            <TextureCard className="aspect-[4/3] relative bg-[#11100E]">
              <img
                src="/images/craftsmanship.svg"
                alt="JyotiMirrors Precision Engineering"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#11100E] via-transparent to-transparent opacity-60" />
            </TextureCard>
          </RevealSection>
        </div>
      </section>

      {/* 5 Pillars (#11100E) */}
      <section className="bg-[#11100E] py-20 border-b border-[#3B3027]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <RevealSection className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium block">
              Technical Excellence
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE]">
              The 5 Pillars of Our Craft
            </h2>
          </RevealSection>

          <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {pillars.map((pillar, idx) => (
              <StaggerItem key={idx}>
                <TextureCard interactive className="p-8 h-full space-y-4">
                  <div className="w-12 h-12 bg-[#11100E] border border-[#3B3027] rounded-sm flex items-center justify-center">
                    {pillar.icon}
                  </div>
                  <div>
                    <h3 className="font-serif text-xl text-[#F8F4EE]">{pillar.title}</h3>
                    <span className="text-[10px] uppercase tracking-[0.18em] text-[#DCC7A1] block mt-1">
                      {pillar.tagline}
                    </span>
                  </div>
                  <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">{pillar.desc}</p>
                </TextureCard>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* Expandable Engineering Lifecycle (#1C1916) */}
      <section className="bg-[#1C1916] py-20 border-b border-[#3B3027] bg-architectural-grain">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <RevealSection className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium block">
              Custom Engineering Lifecycle
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE]">
              From Blueprint to Site Delivery
            </h2>
          </RevealSection>

          <RevealSection delay={0.08}>
            <ExpandableShowcase items={workflowSteps} defaultOpenId="stage-01" />
          </RevealSection>
        </div>
      </section>

      {/* CTA Banner (#11100E) */}
      <section className="bg-[#11100E] py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <RevealSection>
            <TextureCard innerFrame className="p-10 sm:p-14 text-center space-y-6">
              <h2 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE]">
                Ready to Build a Custom Architectural Piece?
              </h2>
              <p className="text-xs sm:text-sm text-[#B9AD9D] font-light max-w-xl mx-auto leading-relaxed">
                Our specialized engineering estimators in Ahmedabad are ready to review your project specifications and floor plans.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                <LuxuryLinkButton to="/custom-quote" variant="primary" size="lg">
                  Request Custom Quote
                </LuxuryLinkButton>
                <LuxuryLinkButton to="/shop" variant="secondary" size="lg">
                  Explore Collection
                </LuxuryLinkButton>
              </div>
            </TextureCard>
          </RevealSection>
        </div>
      </section>
    </div>
  );
};
