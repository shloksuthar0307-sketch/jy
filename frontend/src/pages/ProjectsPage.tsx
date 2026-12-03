import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TextureCard,
  MinimalCard,
  MinimalCardImage,
  TextAnimate,
  RevealSection,
  LuxuryTabs,
  LuxuryLinkButton,
} from '../components/cult';
import { MapPin, ArrowRight, Sparkles } from 'lucide-react';

interface Project {
  id: string;
  title: string;
  category: 'residential' | 'commercial' | 'partitions' | 'mirrors' | 'handles';
  categoryLabel: string;
  location: string;
  scope: string;
  materials: string;
  image: string;
  year: string;
}

export const ProjectsPage: React.FC = () => {
  const [activeFilter, setActiveFilter] = useState<string>('all');

  const projects: Project[] = [
    {
      id: 'villa-serena',
      title: 'Villa Serena Master Suite & Foyers',
      category: 'residential',
      categoryLabel: 'Residential Luxury',
      location: 'Ahmedabad, Gujarat',
      scope: 'Full-length backlit bronze mirrors, custom walk-in dressing screens',
      materials: '5mm Ultra-Clear Copper-Free Glass, PVD Rose Gold Brass Framing',
      image: '/images/project-1.svg',
      year: '2025',
    },
    {
      id: 'the-oberon-lobby',
      title: 'The Oberon Grand Atrium Screen',
      category: 'partitions',
      categoryLabel: 'CNC Partitions',
      location: 'Mumbai, Maharashtra',
      scope: '14-foot floor-to-ceiling geometric acoustic partition wall',
      materials: 'Waterjet-Cut Aerospace Aluminum, Matte Champagne Powder Coating',
      image: '/images/project-2.svg',
      year: '2024',
    },
    {
      id: 'azure-penthouse',
      title: 'Azure Penthouse Panoramic Vanity Suite',
      category: 'mirrors',
      categoryLabel: 'Statement Mirrors',
      location: 'Bengaluru, Karnataka',
      scope: 'Dual CCT touch-switch smart vanity mirrors with defogger pads',
      materials: 'Optic Float Glass, Integrated 3000K-6000K LED, Brushed Brass',
      image: '/images/project-3.svg',
      year: '2025',
    },
    {
      id: 'equinox-headquarters',
      title: 'Equinox Capital Boardroom Portal',
      category: 'handles',
      categoryLabel: 'Custom Handles',
      location: 'Ahmedabad, Gujarat',
      scope: '1800mm monumental knurled pull handles for pivot glass entrance',
      materials: 'Solid Architectural Brass, Hand-Polished Antique Patina',
      image: '/images/project-4.svg',
      year: '2024',
    },
    {
      id: 'heritage-residence',
      title: 'Heritage Courtyard Solarium Dividers',
      category: 'commercial',
      categoryLabel: 'Commercial & Hospitality',
      location: 'Udaipur, Rajasthan',
      scope: 'Perforated jaali screens and arched vanity installations',
      materials: 'Marine-Grade 316 Stainless Steel, PVD Antique Gold',
      image: '/images/project-5.svg',
      year: '2024',
    },
    {
      id: 'celestial-retreat',
      title: 'Celestial Wellness Spa & Lounge',
      category: 'mirrors',
      categoryLabel: 'Statement Mirrors',
      location: 'Goa, India',
      scope: 'Organic curvilinear backlit wall mirrors with moisture-resistant backing',
      materials: 'Silvered Float Mirror, Waterproof IP67 Ambient LED Halo',
      image: '/images/project-6.svg',
      year: '2025',
    },
  ];

  const filteredProjects =
    activeFilter === 'all' ? projects : projects.filter((p) => p.category === activeFilter);

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Header Hero */}
        <RevealSection className="text-center max-w-3xl mx-auto space-y-4">
          <span className="text-[11px] uppercase tracking-[0.26em] text-[#DCC7A1] font-medium flex items-center justify-center gap-2">
            <Sparkles className="w-3.5 h-3.5" /> Architectural Portfolio
          </span>
          <TextAnimate
            as="h1"
            text="500+ Completed Masterpieces Across India"
            highlightWords={['Masterpieces']}
            className="text-4xl sm:text-5xl lg:text-6xl leading-tight"
          />
          <p className="text-sm text-[#B9AD9D] font-light leading-relaxed">
            With 15 years of industry experience based in Ahmedabad, Gujarat, JyotiMirrors collaborates with leading interior architects, developers, and homeowners to engineer bespoke architectural solutions.
          </p>
        </RevealSection>

        {/* Milestone Statistics Bar */}
        <RevealSection delay={0.08}>
          <TextureCard className="grid grid-cols-1 md:grid-cols-3 gap-6 p-8 text-center">
            <div className="space-y-1 border-b md:border-b-0 md:border-r border-[#3B3027] pb-4 md:pb-0">
              <span className="font-serif text-3xl sm:text-4xl text-[#DCC7A1] font-normal">15 Years</span>
              <p className="text-xs text-[#B9AD9D] uppercase tracking-[0.2em]">Industry Experience</p>
            </div>
            <div className="space-y-1 border-b md:border-b-0 md:border-r border-[#3B3027] pb-4 md:pb-0">
              <span className="font-serif text-3xl sm:text-4xl text-[#DCC7A1] font-normal">500+</span>
              <p className="text-xs text-[#B9AD9D] uppercase tracking-[0.2em]">Completed Projects</p>
            </div>
            <div className="space-y-1">
              <span className="font-serif text-3xl sm:text-4xl text-[#DCC7A1] font-normal">100+</span>
              <p className="text-xs text-[#B9AD9D] uppercase tracking-[0.2em]">Prestigious Clients</p>
            </div>
          </TextureCard>
        </RevealSection>

        {/* Category Filters */}
        <RevealSection className="flex justify-center">
          <LuxuryTabs
            variant="pill"
            layoutId="projects-filter-tabs"
            activeId={activeFilter}
            onChange={setActiveFilter}
            items={[
              { id: 'all', label: 'All Projects' },
              { id: 'residential', label: 'Residential' },
              { id: 'commercial', label: 'Commercial' },
              { id: 'partitions', label: 'CNC Partitions' },
              { id: 'mirrors', label: 'Mirrors' },
              { id: 'handles', label: 'Handles' },
            ]}
          />
        </RevealSection>

        {/* Projects Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredProjects.map((project) => (
            <MinimalCard key={project.id} hoverLift className="flex flex-col">
              <div className="relative">
                <MinimalCardImage
                  src={project.image}
                  alt={project.title}
                  aspectClassName="aspect-[4/3]"
                />
                <div className="absolute top-3.5 left-3.5 bg-[#11100E]/90 backdrop-blur-sm px-2.5 py-1 text-[10px] uppercase tracking-[0.2em] text-[#DCC7A1] border border-[#3B3027] rounded-sm">
                  {project.categoryLabel}
                </div>
                <div className="absolute top-3.5 right-3.5 bg-[#11100E]/90 backdrop-blur-sm px-2.5 py-1 text-[10px] text-[#B9AD9D] border border-[#3B3027] rounded-sm font-mono">
                  {project.year}
                </div>
              </div>

              <div className="p-6 flex-grow flex flex-col justify-between space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs text-[#DCC7A1]">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{project.location}</span>
                  </div>
                  <h3 className="font-serif text-xl text-[#F8F4EE] group-hover:text-[#E7D5B5] transition-colors">
                    {project.title}
                  </h3>
                  <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                    {project.scope}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#3B3027] space-y-3">
                  <div className="text-[11px] text-[#B9AD9D] font-light">
                    <span className="text-[#DCC7A1] font-medium">Materials: </span>
                    {project.materials}
                  </div>

                  <Link
                    to={`/custom-quote?project=${encodeURIComponent(project.title)}`}
                    className="inline-flex items-center gap-1.5 text-[11px] text-[#DCC7A1] hover:text-[#E7D5B5] font-medium tracking-[0.18em] uppercase transition-colors"
                  >
                    <span>Inquire About Similar Scope</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </MinimalCard>
          ))}
        </div>

        {/* Custom Project CTA Banner */}
        <RevealSection>
          <TextureCard innerFrame className="p-10 sm:p-14 text-center space-y-6">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium block">
              Bespoke Architecture
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE] max-w-2xl mx-auto">
              Have a Specific Architectural Vision for Your Space?
            </h2>
            <p className="text-xs sm:text-sm text-[#B9AD9D] font-light max-w-xl mx-auto leading-relaxed">
              Submit your structural drawings, 3D renders, or dimensional parameters. Our specialized engineering estimators in Ahmedabad will prepare an itemized technical quotation within 4 hours.
            </p>
            <div className="pt-2">
              <LuxuryLinkButton to="/custom-quote" variant="primary" size="lg">
                Request Custom Architectural Quote
              </LuxuryLinkButton>
            </div>
          </TextureCard>
        </RevealSection>
      </div>
    </div>
  );
};
