import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { Product, Category } from '../types';
import { ProductCard } from '../components/common/ProductCard';
import { ArrowRight, Sparkles, Award, ShieldCheck, Factory, CheckCircle2, ArrowUpRight } from 'lucide-react';

export const Home: React.FC = () => {
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // The 6 Approved Categories in JyotiMirrors Design Guidelines
  const sixCategories = [
    {
      name: "LED Mirrors",
      slug: "led-mirrors",
      description: "High-lumen illuminated smart mirrors featuring anti-fog demister pads, dual-tone CCT touch controls, and precision ambient edge glows.",
      image: "/images/category-led.svg",
    },
    {
      name: "Full-Length Mirrors",
      slug: "full-length-mirrors",
      description: "Monumental floor-standing and leaner mirrors encased in aerospace-grade aluminum or solid brass architectural profiles.",
      image: "/images/category-full-length.svg",
    },
    {
      name: "Wall Mirrors",
      slug: "wall-mirrors",
      description: "Sculptural vanity and statement wall mirrors featuring organic contours, pill geometries, and flawless silvered glass.",
      image: "/images/category-wall.svg",
    },
    {
      name: "Custom Mirrors",
      slug: "custom-mirrors",
      description: "Bespoke made-to-measure mirrors with customizable beveling, bronze/grey glass tints, and bespoke integrated backlighting.",
      image: "/images/category-custom.svg",
    },
    {
      name: "CNC Partition Walls",
      slug: "cnc-partition-walls",
      description: "Precision laser and waterjet cut screens for architectural spatial division in luxury residential foyers and commercial interiors.",
      image: "/images/category-cnc.svg",
    },
    {
      name: "Custom Long Door Handles",
      slug: "custom-long-door-handles",
      description: "Grand architectural pull handles machined from solid brass, grade 304 stainless steel, and fluted aluminum profiles up to 1800mm.",
      image: "/images/category-handles.svg",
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
    <div className="bg-[#11100E] text-[#F8F4EE] space-y-28 pb-28">
      {/* 1. Cinematic Hero Section */}
      <section className="relative min-h-[90vh] flex items-center justify-center bg-[#11100E] overflow-hidden border-b border-[#3B3027]">
        {/* Architectural Background Photography */}
        <div className="absolute inset-0">
          <img
            src="/images/hero-mirror.svg"
            alt="JyotiMirrors Luxury Architectural Setting"
            className="w-full h-full object-cover object-center"
          />
          {/* Dark Overlay for Text Readability */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#11100E] via-[#11100E]/80 to-[#11100E]/50" />
        </div>

        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-8 py-20">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-[#1C1916]/80 backdrop-blur-md border border-[#3B3027] rounded-sm text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1]">
            <Sparkles className="w-3.5 h-3.5 text-[#DCC7A1]" />
            <span>Crafting Reflections of Luxury</span>
          </div>

          <h1 className="font-serif text-4xl sm:text-6xl lg:text-7xl font-normal tracking-tight text-[#F8F4EE] leading-[1.15]">
            Architectural Precision, <br />
            <span className="italic font-light text-[#DCC7A1]">Masterfully Reflected.</span>
          </h1>

          <p className="max-w-2xl mx-auto text-sm sm:text-base text-[#B9AD9D] font-light leading-relaxed">
            JyotiMirrors engineers statement illuminated mirrors, bespoke full-length architectural pieces, and precision CNC partitions. Built with 15 years of industry experience in Ahmedabad.
          </p>

          {/* Buttons: Primary (#DCC7A1 with dark text) & Secondary (Transparent with champagne border) */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Link
              to="/shop"
              className="w-full sm:w-auto px-8 py-4 bg-[#DCC7A1] text-[#11100E] font-semibold text-xs uppercase tracking-widest hover:bg-[#E7D5B5] transition-all duration-300 rounded-sm shadow-xl"
            >
              Explore Our Collection
            </Link>
            <Link
              to="/custom-quote"
              className="w-full sm:w-auto px-8 py-4 bg-transparent text-[#DCC7A1] border border-[#DCC7A1] font-semibold text-xs uppercase tracking-widest hover:bg-[#DCC7A1] hover:text-[#11100E] transition-all duration-300 rounded-sm"
            >
              Get a Quote
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Why Choose Us Section (Alternate Background: #1C1916) */}
      <section className="bg-[#1C1916] border-y border-[#3B3027] py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
              Distinction & Excellence
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#F8F4EE]">
              Why Choose JyotiMirrors
            </h2>
            <p className="text-xs sm:text-sm text-[#B9AD9D] font-light leading-relaxed">
              We balance state-of-the-art CNC precision fabrication with skilled hand craftsmanship to create architectural pieces that endure.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6 text-center">
            <div className="bg-[#11100E] border border-[#3B3027] p-6 rounded-sm space-y-2 hover:border-[#DCC7A1] transition-colors">
              <span className="font-serif text-3xl font-semibold text-[#DCC7A1] block">15</span>
              <h3 className="text-xs uppercase tracking-wider text-[#F8F4EE] font-semibold">Years Experience</h3>
              <p className="text-[11px] text-[#B9AD9D] font-light">Industry expertise in luxury interiors</p>
            </div>

            <div className="bg-[#11100E] border border-[#3B3027] p-6 rounded-sm space-y-2 hover:border-[#DCC7A1] transition-colors">
              <span className="font-serif text-3xl font-semibold text-[#DCC7A1] block">500+</span>
              <h3 className="text-xs uppercase tracking-wider text-[#F8F4EE] font-semibold">Completed Projects</h3>
              <p className="text-[11px] text-[#B9AD9D] font-light">Villas, penthouses & luxury hospitality</p>
            </div>

            <div className="bg-[#11100E] border border-[#3B3027] p-6 rounded-sm space-y-2 hover:border-[#DCC7A1] transition-colors">
              <span className="font-serif text-3xl font-semibold text-[#DCC7A1] block">100+</span>
              <h3 className="text-xs uppercase tracking-wider text-[#F8F4EE] font-semibold">Clients</h3>
              <p className="text-[11px] text-[#B9AD9D] font-light">Architects, designers & private buyers</p>
            </div>

            <div className="bg-[#11100E] border border-[#3B3027] p-6 rounded-sm space-y-2 hover:border-[#DCC7A1] transition-colors">
              <Factory className="w-6 h-6 text-[#DCC7A1] mx-auto mt-1" />
              <h3 className="text-xs uppercase tracking-wider text-[#F8F4EE] font-semibold">Custom Manufacturing</h3>
              <p className="text-[11px] text-[#B9AD9D] font-light">Engineered to exact dimensional specs</p>
            </div>

            <div className="bg-[#11100E] border border-[#3B3027] p-6 rounded-sm space-y-2 hover:border-[#DCC7A1] transition-colors">
              <ShieldCheck className="w-6 h-6 text-[#DCC7A1] mx-auto mt-1" />
              <h3 className="text-xs uppercase tracking-wider text-[#F8F4EE] font-semibold">Premium Materials</h3>
              <p className="text-[11px] text-[#B9AD9D] font-light">5mm copper-free glass & solid brass</p>
            </div>

            <div className="bg-[#11100E] border border-[#3B3027] p-6 rounded-sm space-y-2 hover:border-[#DCC7A1] transition-colors">
              <Award className="w-6 h-6 text-[#DCC7A1] mx-auto mt-1" />
              <h3 className="text-xs uppercase tracking-wider text-[#F8F4EE] font-semibold">Skilled Craftsmanship</h3>
              <p className="text-[11px] text-[#B9AD9D] font-light">Artisanal hand-finishing & detailing</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. The 6 Product Categories Section (Background: #11100E) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[#3B3027] pb-6 gap-4">
          <div>
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
              Curated Portfolio
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#F8F4EE] mt-1">
              Six Architectural Collections
            </h2>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#DCC7A1] hover:text-[#E7D5B5] transition-colors"
          >
            <span>View Full Portfolio</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {sixCategories.map((cat, idx) => (
            <Link
              key={cat.slug}
              to={`/shop?category=${cat.slug}`}
              className="group relative overflow-hidden rounded-sm bg-[#1C1916] border border-[#3B3027] aspect-[4/5] flex flex-col justify-end p-8 transition-all duration-500 hover:border-[#DCC7A1]"
            >
              <img
                src={cat.image}
                alt={cat.name}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 opacity-80 group-hover:opacity-100"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#11100E] via-[#11100E]/60 to-transparent opacity-90 group-hover:opacity-80 transition-opacity" />

              <div className="relative z-10 space-y-2">
                <span className="text-[10px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
                  0{idx + 1} // Collection
                </span>
                <h3 className="font-serif text-2xl text-[#F8F4EE] group-hover:text-[#E7D5B5] transition-colors">
                  {cat.name}
                </h3>
                <p className="text-xs text-[#B9AD9D] font-light line-clamp-2 leading-relaxed">
                  {cat.description}
                </p>
                <div className="pt-2 inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[#DCC7A1]">
                  <span>Discover</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Signature Featured Pieces (Alternate Background: #1C1916) */}
      <section className="bg-[#1C1916] border-y border-[#3B3027] py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
              Signature Editions
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#F8F4EE]">
              Featured Masterworks
            </h2>
            <p className="text-xs sm:text-sm text-[#B9AD9D] font-light leading-relaxed">
              Precision fabricated for instant acquisition or tailored bespoke sizing.
            </p>
          </div>

          {loading ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#B9AD9D]">Loading signature collection...</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {featuredProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Craftsmanship & Materials Philosophy (Background: #11100E) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
        <div className="space-y-6">
          <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
            Materials & Integrity
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#F8F4EE] leading-tight">
            Quiet Luxury Born From <br />
            <span className="italic font-light text-[#DCC7A1]">Uncompromising Standards</span>
          </h2>
          <p className="text-sm text-[#B9AD9D] font-light leading-relaxed">
            Every mirror and screen produced at our Ahmedabad facility adheres to exacting European tolerances. We exclusively utilize 5mm copper-free float glass, precision-mitred solid brass extrusions, and medical-grade PVD titanium coatings that withstand coastal humidity without tarnishing.
          </p>

          <div className="space-y-3 pt-2 text-xs text-[#B9AD9D]">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-4 h-4 text-[#DCC7A1]" />
              <span>Optically flawless 5mm distortion-free silvered mirror glass</span>
            </div>
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-4 h-4 text-[#DCC7A1]" />
              <span>Aerospace aluminum & solid brass billet architectural profiles</span>
            </div>
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-4 h-4 text-[#DCC7A1]" />
              <span>Parametric fiber laser CNC cutting and hand-buffed finishes</span>
            </div>
          </div>

          <div className="pt-4">
            <Link
              to="/about"
              className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#DCC7A1] hover:text-[#E7D5B5] transition-colors"
            >
              <span>Learn More About Our Facility</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="aspect-[3/4] bg-[#1C1916] border border-[#3B3027] rounded-sm overflow-hidden">
            <img
              src="/images/feature-factory.svg"
              alt="JyotiMirrors Brass Detailing"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="aspect-[3/4] bg-[#1C1916] border border-[#3B3027] rounded-sm overflow-hidden mt-8">
            <img
              src="/images/feature-glass.svg"
              alt="JyotiMirrors Architectural Door Hardware"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 6. Bespoke Project Enquiry Banner (Alternate Background: #1C1916) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-[#1C1916] border border-[#3B3027] p-10 sm:p-16 rounded-sm flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="space-y-4 max-w-xl">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
              Bespoke Manufacturing
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-normal text-[#F8F4EE] leading-tight">
              Bespoke Mirrors & Architectural Screens
            </h2>
            <p className="text-sm text-[#B9AD9D] font-light leading-relaxed">
              Collaborate directly with our engineering team for custom dimensions, CAD blueprints, and site installation throughout India.
            </p>
          </div>
          <div>
            <Link
              to="/custom-quote"
              className="inline-block px-8 py-4 bg-[#DCC7A1] text-[#11100E] font-semibold text-xs uppercase tracking-widest hover:bg-[#E7D5B5] transition-all duration-300 rounded-sm shadow-xl"
            >
              Request Custom Quotation
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
