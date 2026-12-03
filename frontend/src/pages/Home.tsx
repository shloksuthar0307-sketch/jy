import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { Product, Category } from '../types';
import { ProductCard } from '../components/common/ProductCard';
import {
  TextAnimate,
  RevealSection,
  StaggerGrid,
  StaggerItem,
  MinimalCard,
  MinimalCardImage,
  TextureCard,
  LuxuryLinkButton,
} from '../components/cult';
import { ArrowRight, Sparkles, Award, ShieldCheck, Factory, CheckCircle2, ArrowUpRight, Compass } from 'lucide-react';

export const Home: React.FC = () => {
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // The 6 Approved Categories in JyotiMirrors Design Guidelines
  const sixCategories = [
    {
      name: 'LED Mirrors',
      slug: 'led-mirrors',
      description:
        'High-lumen illuminated smart mirrors featuring anti-fog demister pads, dual-tone CCT touch controls, and precision ambient edge glows.',
      image: '/images/category-led.svg',
    },
    {
      name: 'Full-Length Mirrors',
      slug: 'full-length-mirrors',
      description:
        'Monumental floor-standing and leaner mirrors encased in aerospace-grade aluminum or solid brass architectural profiles.',
      image: '/images/category-full-length.svg',
    },
    {
      name: 'Wall Mirrors',
      slug: 'wall-mirrors',
      description:
        'Sculptural vanity and statement wall mirrors featuring organic contours, pill geometries, and flawless silvered glass.',
      image: '/images/category-wall.svg',
    },
    {
      name: 'Custom Mirrors',
      slug: 'custom-mirrors',
      description:
        'Bespoke made-to-measure mirrors with customizable beveling, bronze/grey glass tints, and bespoke integrated backlighting.',
      image: '/images/category-custom.svg',
    },
    {
      name: 'CNC Partition Walls',
      slug: 'cnc-partition-walls',
      description:
        'Precision laser and waterjet cut screens for architectural spatial division in luxury residential foyers and commercial interiors.',
      image: '/images/category-cnc.svg',
    },
    {
      name: 'Custom Long Door Handles',
      slug: 'custom-long-door-handles',
      description:
        'Grand architectural pull handles machined from solid brass, grade 304 stainless steel, and fluted aluminum profiles up to 1800mm.',
      image: '/images/category-handles.svg',
    },
  ];

  const whyChooseUsItems = [
    {
      metric: '15',
      title: 'Years of Experience',
      subtitle: 'Decades of refined architectural mirror & metalwork mastery.',
      isNumeric: true,
    },
    {
      metric: '500+',
      title: 'Completed Projects',
      subtitle: 'Villas, penthouses & luxury hospitality suites across India.',
      isNumeric: true,
    },
    {
      metric: '100+',
      title: 'Clients',
      subtitle: 'Trusted by leading interior architects & private residences.',
      isNumeric: true,
    },
    {
      icon: Factory,
      title: 'Custom Manufacturing',
      subtitle: 'Engineered to exact dimensional CAD specifications.',
      isNumeric: false,
    },
    {
      icon: ShieldCheck,
      title: 'Premium Quality Materials',
      subtitle: '5mm copper-free float glass & PVD solid brass billets.',
      isNumeric: false,
    },
    {
      icon: Award,
      title: 'Skilled Craftsmanship',
      subtitle: 'Artisanal hand-buffed detailing & seamless joinery.',
      isNumeric: false,
    },
  ];

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [prodRes, catRes] = await Promise.all([
          api.get('/products/featured/'),
          api.get('/categories/'),
        ]);
        setFeaturedProducts(prodRes.data);
        setCategories(catRes.data);
      } catch (err) {
        console.error('Error fetching home data', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  return (
    <div className="bg-[#11100E] text-[#F8F4EE]">
      {/* 1. Cinematic Hero Section (#11100E) */}
      <section className="relative min-h-[90vh] flex items-center justify-center bg-[#11100E] overflow-hidden border-b border-[#3B3027]">
        <div className="absolute inset-0">
          <img
            src="/images/hero-mirror.svg"
            alt="JyotiMirrors Luxury Architectural Setting"
            className="w-full h-full object-cover object-center opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#11100E] via-[#11100E]/80 to-[#11100E]/55" />
        </div>

        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-8 py-24">
          <RevealSection delay={0.05}>
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 bg-[#1C1916]/90 backdrop-blur-md border border-[#3B3027] rounded-sm text-[11px] uppercase tracking-[0.26em] text-[#DCC7A1]">
              <Sparkles className="w-3.5 h-3.5 text-[#DCC7A1]" />
              <span>Crafting Reflections of Luxury</span>
            </div>
          </RevealSection>

          <TextAnimate
            as="h1"
            text="Architectural Precision, Masterfully Reflected."
            highlightWords={['Masterfully', 'Reflected.']}
            className="text-4xl sm:text-6xl lg:text-7xl tracking-tight leading-[1.12]"
            delay={0.12}
          />

          <RevealSection delay={0.3}>
            <p className="max-w-2xl mx-auto text-sm sm:text-base text-[#B9AD9D] font-light leading-relaxed">
              JyotiMirrors engineers statement illuminated mirrors, full-length architectural silhouettes, CNC partition walls, and bespoke long door handles. Crafted with 15 years of manufacturing mastery in Ahmedabad.
            </p>
          </RevealSection>

          <RevealSection delay={0.42}>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
              <LuxuryLinkButton to="/shop" variant="primary" size="lg" className="w-full sm:w-auto">
                <span>Explore Our Collection</span>
                <ArrowRight className="w-4 h-4" />
              </LuxuryLinkButton>
              <LuxuryLinkButton to="/custom-quote" variant="secondary" size="lg" className="w-full sm:w-auto">
                <span>Get a Quote</span>
              </LuxuryLinkButton>
            </div>
          </RevealSection>

          <RevealSection delay={0.55}>
            <div className="pt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-[11px] uppercase tracking-[0.22em] text-[#B9AD9D] border-t border-[#3B3027]/70 max-w-2xl mx-auto">
              <span>15 Years Experience</span>
              <span className="text-[#6F4E37]">•</span>
              <span>500+ Completed Projects</span>
              <span className="text-[#6F4E37]">•</span>
              <span>100+ Clients</span>
            </div>
          </RevealSection>
        </div>
      </section>

      {/* 2. The 6 Product Categories Section (#1C1916) */}
      <section className="bg-[#1C1916] border-b border-[#3B3027] py-24 bg-architectural-grain">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          <RevealSection>
            <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[#3B3027] pb-6 gap-4">
              <div className="space-y-2">
                <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium block">
                  Curated Portfolio
                </span>
                <TextAnimate
                  as="h2"
                  text="Six Architectural Collections"
                  highlightWords={['Architectural']}
                  className="text-3xl sm:text-4xl lg:text-5xl"
                />
              </div>
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-[#DCC7A1] hover:text-[#E7D5B5] transition-colors"
              >
                <span>View Full Catalogue</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </RevealSection>

          <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {sixCategories.map((cat, idx) => (
              <StaggerItem key={cat.slug}>
                <Link to={`/shop?category=${cat.slug}`} className="block h-full">
                  <MinimalCard hoverLift className="h-full flex flex-col justify-end relative aspect-[4/5] bg-[#11100E]">
                    <div className="absolute inset-0">
                      <MinimalCardImage
                        src={cat.image}
                        alt={cat.name}
                        aspectClassName="h-full w-full"
                        overlayClassName="from-[#11100E] via-[#11100E]/65 to-transparent opacity-90 group-hover:opacity-80"
                      />
                    </div>

                    <div className="relative z-10 p-8 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase tracking-[0.26em] text-[#DCC7A1] font-medium">
                          0{idx + 1} // Collection
                        </span>
                        <span className="w-8 h-px bg-[#6F4E37] group-hover:w-12 group-hover:bg-[#DCC7A1] transition-all duration-500" />
                      </div>
                      <h3 className="font-serif text-2xl sm:text-3xl font-normal text-[#F8F4EE] group-hover:text-[#E7D5B5] transition-colors">
                        {cat.name}
                      </h3>
                      <p className="text-xs text-[#B9AD9D] font-light line-clamp-2 leading-relaxed">
                        {cat.description}
                      </p>
                      <div className="pt-2 inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#DCC7A1] group-hover:text-[#E7D5B5]">
                        <span>Discover Collection</span>
                        <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </div>
                    </div>
                  </MinimalCard>
                </Link>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* 3. Why Choose Us Section (#11100E) */}
      <section className="bg-[#11100E] border-b border-[#3B3027] py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <RevealSection className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium block">
              Distinction &amp; Excellence
            </span>
            <TextAnimate
              as="h2"
              text="Why Choose JyotiMirrors"
              highlightWords={['JyotiMirrors']}
              className="text-3xl sm:text-4xl lg:text-5xl"
            />
            <p className="text-xs sm:text-sm text-[#B9AD9D] font-light leading-relaxed">
              We balance multi-axis CNC precision fabrication with artisanal hand craftsmanship to engineer interior surfaces and architectural hardware that endure.
            </p>
          </RevealSection>

          <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {whyChooseUsItems.map((item) => {
              const IconComp = item.icon;
              return (
                <StaggerItem key={item.title}>
                  <TextureCard
                    interactive
                    className="p-8 h-full flex flex-col justify-between space-y-6 bg-[#1C1916]"
                  >
                    <div className="flex items-start justify-between">
                      {item.isNumeric ? (
                        <span className="font-serif text-4xl sm:text-5xl font-normal text-[#DCC7A1] tracking-tight">
                          {item.metric}
                        </span>
                      ) : (
                        <div className="w-12 h-12 rounded-sm bg-[#11100E] border border-[#3B3027] flex items-center justify-center">
                          {IconComp && <IconComp className="w-5 h-5 text-[#DCC7A1]" />}
                        </div>
                      )}
                      <span className="w-8 h-px bg-[#6F4E37] mt-3" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-serif text-xl text-[#F8F4EE] font-normal">{item.title}</h3>
                      <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                        {item.subtitle}
                      </p>
                    </div>
                  </TextureCard>
                </StaggerItem>
              );
            })}
          </StaggerGrid>
        </div>
      </section>

      {/* 4. Signature Featured Masterworks (#1C1916) */}
      <section className="bg-[#1C1916] border-b border-[#3B3027] py-24 bg-architectural-grain">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          <RevealSection className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium block">
              Signature Editions
            </span>
            <TextAnimate
              as="h2"
              text="Featured Masterworks"
              highlightWords={['Masterworks']}
              className="text-3xl sm:text-4xl lg:text-5xl"
            />
            <p className="text-xs sm:text-sm text-[#B9AD9D] font-light leading-relaxed">
              Precision fabricated for direct acquisition or tailored to bespoke room dimensions.
            </p>
          </RevealSection>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[...Array(4)].map((_, i) => (
                <div
                  key={i}
                  className="aspect-[4/6] rounded-sm bg-[#11100E] border border-[#3B3027] animate-pulse"
                />
              ))}
            </div>
          ) : featuredProducts.length === 0 ? (
            <TextureCard className="p-12 text-center bg-[#11100E]">
              <p className="font-serif text-xl text-[#F8F4EE]">
                Signature pieces are currently curated in our full architectural catalogue.
              </p>
              <div className="mt-5">
                <LuxuryLinkButton to="/shop" variant="secondary" size="sm">
                  Browse Full Collection
                </LuxuryLinkButton>
              </div>
            </TextureCard>
          ) : (
            <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {featuredProducts.map((p) => (
                <StaggerItem key={p.id}>
                  <ProductCard product={p} />
                </StaggerItem>
              ))}
            </StaggerGrid>
          )}
        </div>
      </section>

      {/* 5. Craftsmanship & Materials Philosophy (#11100E) */}
      <section className="bg-[#11100E] border-b border-[#3B3027] py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <RevealSection className="space-y-6">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium block">
              Materials &amp; Integrity
            </span>
            <TextAnimate
              as="h2"
              text="Quiet Luxury Born From Uncompromising Standards"
              highlightWords={['Uncompromising', 'Standards']}
              className="text-3xl sm:text-4xl lg:text-5xl leading-tight"
            />
            <p className="text-sm text-[#B9AD9D] font-light leading-relaxed">
              Every mirror and screen produced at our Ahmedabad facility adheres to exacting European tolerances. We exclusively utilize 5mm copper-free float glass, precision-mitred solid brass extrusions, and vacuum PVD titanium coatings that resist coastal humidity without tarnishing.
            </p>

            <div className="space-y-3.5 pt-2 text-xs text-[#B9AD9D]">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                <span>Optically flawless 5mm distortion-free silvered mirror glass</span>
              </div>
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                <span>Aerospace aluminum &amp; solid brass billet architectural profiles</span>
              </div>
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                <span>Parametric fiber laser CNC cutting and hand-buffed PVD finishes</span>
              </div>
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-6">
              <LuxuryLinkButton to="/craftsmanship" variant="secondary" size="md">
                <span>Explore Craftsmanship</span>
                <ArrowRight className="w-4 h-4" />
              </LuxuryLinkButton>
              <Link
                to="/projects"
                className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.18em] text-[#B9AD9D] hover:text-[#E7D5B5] transition-colors"
              >
                <Compass className="w-4 h-4 text-[#DCC7A1]" />
                <span>View 500+ Projects</span>
              </Link>
            </div>
          </RevealSection>

          <RevealSection delay={0.15} className="grid grid-cols-2 gap-5">
            <TextureCard interactive className="aspect-[3/4]">
              <img
                src="/images/feature-factory.svg"
                alt="JyotiMirrors Brass Detailing"
                className="w-full h-full object-cover"
              />
            </TextureCard>
            <TextureCard interactive className="aspect-[3/4] mt-10">
              <img
                src="/images/feature-glass.svg"
                alt="JyotiMirrors Architectural Door Hardware"
                className="w-full h-full object-cover"
              />
            </TextureCard>
          </RevealSection>
        </div>
      </section>

      {/* 6. Bespoke Project Enquiry Banner (#11100E wrapping #1C1916 TextureCard) */}
      <section className="bg-[#11100E] py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <RevealSection>
            <TextureCard innerFrame className="p-8 sm:p-16">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-10">
                <div className="space-y-4 max-w-xl">
                  <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium block">
                    Bespoke Manufacturing Studio
                  </span>
                  <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#F8F4EE] leading-tight">
                    Commission Custom Mirrors &amp; Architectural Screens
                  </h2>
                  <p className="text-sm text-[#B9AD9D] font-light leading-relaxed">
                    Collaborate directly with our Ahmedabad engineering team for custom dimensions, CAD blueprints, PVD finishes, and turnkey site installation across India.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-4 shrink-0">
                  <LuxuryLinkButton to="/custom-quote" variant="primary" size="lg">
                    <span>Request Custom Quotation</span>
                    <ArrowRight className="w-4 h-4" />
                  </LuxuryLinkButton>
                  <LuxuryLinkButton to="/contact" variant="subtle" size="lg">
                    <span>Speak With Studio</span>
                  </LuxuryLinkButton>
                </div>
              </div>
            </TextureCard>
          </RevealSection>
        </div>
      </section>
    </div>
  );
};
