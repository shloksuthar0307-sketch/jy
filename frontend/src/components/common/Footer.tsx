import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Mail, Phone, Award, ShieldCheck } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#1C1916] text-[#F8F4EE] pt-16 pb-10 border-t border-[#3B3027] bg-architectural-grain">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-[#3B3027]">
          {/* Brand & Corporate Ethos */}
          <div className="lg:col-span-2 space-y-4">
            <div>
              <span className="font-serif text-2xl sm:text-3xl uppercase tracking-[0.08em] font-normal block text-[#F8F4EE]">
                JyotiMirrors
              </span>
              <div className="w-12 h-px bg-[#6F4E37] mt-2" />
            </div>
            <p className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1]">
              Crafting Reflections of Luxury
            </p>
            <p className="text-xs text-[#B9AD9D] leading-relaxed max-w-sm font-light">
              Established architectural manufacturer based in Ahmedabad, Gujarat. Specializing in luxury LED mirrors, full-length leaner mirrors, CNC partition walls, and bespoke long door handles.
            </p>
            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-[#DCC7A1]">
              <span className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[#6F4E37]" /> 15 Years of Experience
              </span>
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#6F4E37]" /> 500+ Completed Projects
              </span>
            </div>
          </div>

          {/* Product Categories (The 6 Specified) */}
          <div>
            <h4 className="text-[11px] uppercase tracking-[0.2em] text-[#DCC7A1] font-medium mb-4">
              Collection
            </h4>
            <ul className="space-y-2.5 text-xs text-[#B9AD9D]">
              <li><Link to="/shop?category=led-mirrors" className="hover:text-[#E7D5B5] transition-colors">LED Mirrors</Link></li>
              <li><Link to="/shop?category=full-length-mirrors" className="hover:text-[#E7D5B5] transition-colors">Full-Length Mirrors</Link></li>
              <li><Link to="/shop?category=wall-mirrors" className="hover:text-[#E7D5B5] transition-colors">Wall Mirrors</Link></li>
              <li><Link to="/shop?category=custom-mirrors" className="hover:text-[#E7D5B5] transition-colors">Custom Mirrors</Link></li>
              <li><Link to="/shop?category=cnc-partition-walls" className="hover:text-[#E7D5B5] transition-colors">CNC Partition Walls</Link></li>
              <li><Link to="/shop?category=custom-long-door-handles" className="hover:text-[#E7D5B5] transition-colors">Custom Long Door Handles</Link></li>
            </ul>
          </div>

          {/* Navigation & Policies */}
          <div>
            <h4 className="text-[11px] uppercase tracking-[0.2em] text-[#DCC7A1] font-medium mb-4">
              Atelier & Policies
            </h4>
            <ul className="space-y-2.5 text-xs text-[#B9AD9D]">
              <li><Link to="/custom-quote" className="hover:text-[#E7D5B5] transition-colors">Get a Custom Quote</Link></li>
              <li><Link to="/projects" className="hover:text-[#E7D5B5] transition-colors">Architectural Portfolio</Link></li>
              <li><Link to="/craftsmanship" className="hover:text-[#E7D5B5] transition-colors">Craftsmanship & Factory</Link></li>
              <li><Link to="/track-order" className="hover:text-[#E7D5B5] transition-colors">Track Your Order</Link></li>
              <li><Link to="/about" className="hover:text-[#E7D5B5] transition-colors">Why Choose Us</Link></li>
              <li><Link to="/faqs" className="hover:text-[#E7D5B5] transition-colors">Frequently Asked Questions</Link></li>
              <li><Link to="/shipping-policy" className="hover:text-[#E7D5B5] transition-colors">Shipping & Crating</Link></li>
              <li><Link to="/return-policy" className="hover:text-[#E7D5B5] transition-colors">Inspection & Warranty</Link></li>
              <li><Link to="/privacy-policy" className="hover:text-[#E7D5B5] transition-colors">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-[#E7D5B5] transition-colors">Terms of Service</Link></li>
            </ul>
          </div>

          {/* Contact Details */}
          <div>
            <h4 className="text-[11px] uppercase tracking-[0.2em] text-[#DCC7A1] font-medium mb-4">
              Headquarters
            </h4>
            <ul className="space-y-3.5 text-xs text-[#B9AD9D]">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#DCC7A1] shrink-0 mt-0.5" />
                <span className="leading-relaxed">33/1,33/2 Sundarvan shoping centre Naroda kathvada road , Ahmedabad , India</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                <span>jyotiengg123@gmail.com</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                <span>+91 9173113939</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Credits */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-[#B9AD9D] gap-4">
          <p>© {new Date().getFullYear()} JyotiMirrors. All rights reserved.</p>
          <p className="text-[11px] text-[#B9AD9D]/80 tracking-[0.18em] uppercase">
            Dark Luxury • Architectural Precision • Crafting Reflections of Luxury
          </p>
        </div>
      </div>
    </footer>
  );
};
