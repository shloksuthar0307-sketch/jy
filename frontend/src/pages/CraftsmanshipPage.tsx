import React from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles, Award, ShieldCheck, Cpu, Layers, Eye,
  CheckCircle2, ArrowRight, Wrench, PackageCheck
} from 'lucide-react';

export const CraftsmanshipPage: React.FC = () => {
  const pillars = [
    {
      icon: <Eye className="w-6 h-6 text-[#DCC7A1]" />,
      title: '5mm Copper-Free Float Glass',
      tagline: 'Zero Optical Distortion & Anti-Oxidation',
      desc: 'We utilize high-purity optical float glass treated with silvered reflection layers and sealed multi-tier backing. Resists humidity and black-edge oxidation even in intensive steam bathroom environments.'
    },
    {
      icon: <Cpu className="w-6 h-6 text-[#DCC7A1]" />,
      title: 'CNC Laser & Waterjet Cutting',
      tagline: 'Tolerances Engineered to ±0.1mm',
      desc: 'Aerospace-grade 6061 aluminum and solid architectural brass billets are cut on multi-axis CNC laser and waterjet tables, enabling intricate geometric jaali partitions and flawless mirror contours.'
    },
    {
      icon: <Layers className="w-6 h-6 text-[#DCC7A1]" />,
      title: 'PVD Vacuum Deposition',
      tagline: 'Atomic-Bonded Eternal Architectural Finishes',
      desc: 'Physical Vapor Deposition (PVD) bonds titanium and zirconium alloys at molecular depth. Our Brushed Brass, Satin Rose Gold, and Matte Black finishes never tarnish, peel, or corrode.'
    },
    {
      icon: <Wrench className="w-6 h-6 text-[#DCC7A1]" />,
      title: 'Integrated Smart Electronics',
      tagline: 'Dual CCT Dimming & Demister Heating',
      desc: 'Low-voltage touch switch sensors control dual-tone color temperature (3000K warm to 6000K daylight) and integrated anti-fog heating pads with high-efficiency 50,000-hour LED longevity.'
    },
    {
      icon: <PackageCheck className="w-6 h-6 text-[#DCC7A1]" />,
      title: 'Reinforced Timber Crating',
      tagline: 'Drop-Tested Fragile Logistics',
      desc: 'Every piece is nestled in shock-absorbent closed-cell foam and bolted inside ISPM-15 heat-treated plywood crates, guaranteeing 100% transit safety across all Indian states and export transit.'
    }
  ];

  const workflowSteps = [
    {
      step: '01',
      title: 'CAD & Architectural Intake',
      desc: 'Submit your architectural blueprints, floorplans, or DWG/DXF files through our online configurator.'
    },
    {
      step: '02',
      title: 'Structural Feasibility & 3D Drafting',
      desc: 'Our Ahmedabad engineering team evaluates load bearings, wall anchors, and electronic conduits.'
    },
    {
      step: '03',
      title: 'CNC Profiling & Waterjet Milling',
      desc: 'Precision laser cutting of framing, decorative fretwork, and geometric wall partition screens.'
    },
    {
      step: '04',
      title: 'Hand-Polishing & PVD Coating',
      desc: 'Master artisans polish weld seams and apply vacuum PVD or architectural powder coats.'
    },
    {
      step: '05',
      title: 'Optical QC & Cleanroom Assembly',
      desc: 'Defect-free mirror mounting, defogger wiring, and illumination testing under laboratory lumen meters.'
    },
    {
      step: '06',
      title: 'Heavy-Duty Crating & Site Dispatch',
      desc: 'Secure palletization with shock-watch sensors and door-step freight delivery.'
    }
  ];

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-24">
        
        {/* Hero Section */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold flex items-center justify-center gap-2">
            <Sparkles className="w-3.5 h-3.5" /> Ahmedabad Manufacturing Facility
          </span>
          <h1 className="font-serif text-4xl sm:text-5xl text-[#F8F4EE] font-normal tracking-wide">
            Where Precision Engineering Meets <br />
            <span className="italic font-light text-[#DCC7A1]">Master Craftsmanship</span>
          </h1>
          <p className="text-sm text-[#B9AD9D] font-light leading-relaxed">
            With 15 years of industry experience, JyotiMirrors bridges the divide between computer-guided industrial precision and the irreplaceable intuition of master Indian artisans.
          </p>
        </div>

        {/* Heritage Trust Badges */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm text-center">
          <div className="flex items-center justify-center gap-3">
            <Award className="w-6 h-6 text-[#DCC7A1]" />
            <div className="text-left">
              <span className="font-serif text-xl text-[#F8F4EE] block">15 Years Experience</span>
              <span className="text-[11px] text-[#B9AD9D]">Refined Manufacturing Mastery</span>
            </div>
          </div>
          <div className="flex items-center justify-center gap-3 border-y md:border-y-0 md:border-x border-[#3B3027] py-4 md:py-0">
            <ShieldCheck className="w-6 h-6 text-[#DCC7A1]" />
            <div className="text-left">
              <span className="font-serif text-xl text-[#F8F4EE] block">500+ Projects</span>
              <span className="text-[11px] text-[#B9AD9D]">Delivered Across India</span>
            </div>
          </div>
          <div className="flex items-center justify-center gap-3">
            <Cpu className="w-6 h-6 text-[#DCC7A1]" />
            <div className="text-left">
              <span className="font-serif text-xl text-[#F8F4EE] block">100+ Commercial Clients</span>
              <span className="text-[11px] text-[#B9AD9D]">Trusted by Top Specifiers</span>
            </div>
          </div>
        </div>

        {/* Visual Storytelling Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
              The Philosophy
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE]">
              Every Space Deserves a Unique Touch
            </h2>
            <p className="text-xs sm:text-sm text-[#B9AD9D] font-light leading-relaxed">
              We reject mass-produced disposable compromises. Whether engineering a 14-foot laser-cut metal foyer partition wall or crafting an organic-contoured ambient LED vanity mirror, our facility in Ahmedabad designs custom pieces tailored to specific architectural parameters.
            </p>
            <div className="space-y-3 pt-2 text-xs text-[#B9AD9D]">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                <span>Zero green edge distortion with high-purity low-iron float glass</span>
              </div>
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                <span>Architectural-grade brass and marine 316 stainless options</span>
              </div>
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                <span>Custom CAD blueprint execution with ±0.1mm dimensional fidelity</span>
              </div>
            </div>
          </div>

          <div className="aspect-[4/3] rounded-sm overflow-hidden border border-[#3B3027] relative">
            <img
              src="/images/craftsmanship.svg"
              alt="JyotiMirrors Precision Engineering"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#11100E] via-transparent to-transparent opacity-60" />
          </div>
        </div>

        {/* 5 Pillars of Manufacturing Grid */}
        <div className="space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
              Technical Excellence
            </span>
            <h2 className="font-serif text-3xl text-[#F8F4EE]">
              The 5 Pillars of Our Craft
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {pillars.map((pillar, idx) => (
              <div
                key={idx}
                className="bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm space-y-4 hover:border-[#DCC7A1] transition-colors"
              >
                <div className="w-12 h-12 bg-[#11100E] border border-[#3B3027] rounded-sm flex items-center justify-center">
                  {pillar.icon}
                </div>
                <div>
                  <h3 className="font-serif text-lg text-[#F8F4EE]">{pillar.title}</h3>
                  <span className="text-[10px] uppercase tracking-wider text-[#DCC7A1] block mt-0.5">
                    {pillar.tagline}
                  </span>
                </div>
                <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                  {pillar.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Workflow: From Blueprint to Site */}
        <div className="space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
              Custom Engineering Lifecycle
            </span>
            <h2 className="font-serif text-3xl text-[#F8F4EE]">
              From Blueprint to Site Delivery
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {workflowSteps.map((wf, idx) => (
              <div
                key={idx}
                className="bg-[#1C1916] border border-[#3B3027] p-6 rounded-sm space-y-3 relative overflow-hidden"
              >
                <span className="font-serif text-4xl text-[#3B3027] font-semibold absolute top-4 right-4">
                  {wf.step}
                </span>
                <span className="text-xs font-semibold uppercase tracking-wider text-[#DCC7A1] block">
                  Stage {wf.step}
                </span>
                <h4 className="font-serif text-base text-[#F8F4EE]">{wf.title}</h4>
                <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                  {wf.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* CTA Banner */}
        <div className="bg-[#1C1916] border border-[#3B3027] p-10 sm:p-14 rounded-sm text-center space-y-6">
          <h2 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE]">
            Ready to Build a Custom Architectural Piece?
          </h2>
          <p className="text-xs sm:text-sm text-[#B9AD9D] font-light max-w-xl mx-auto leading-relaxed">
            Our specialized engineering estimators in Ahmedabad are ready to review your project specifications and floor plans.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              to="/custom-quote"
              className="px-8 py-3.5 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded-sm hover:bg-[#E7D5B5] transition-colors"
            >
              Request Custom Quote
            </Link>
            <Link
              to="/shop"
              className="px-8 py-3.5 border border-[#3B3027] text-[#F8F4EE] text-xs uppercase tracking-widest font-semibold rounded-sm hover:border-[#DCC7A1] hover:text-[#DCC7A1] transition-colors"
            >
              Explore Collection
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
};
