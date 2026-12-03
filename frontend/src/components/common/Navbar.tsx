import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { api } from '../../services/api';
import { Category } from '../../types';
import { ShoppingBag, User as UserIcon, Menu, X, ChevronDown, Shield, CreditCard, ArrowUpRight, LogOut } from 'lucide-react';
import { ARCHITECTURAL_EASE } from '../cult';

const FALLBACK_CATEGORIES: Array<{ name: string; slug: string }> = [
  { name: 'LED Mirrors', slug: 'led-mirrors' },
  { name: 'Full-Length Mirrors', slug: 'full-length-mirrors' },
  { name: 'Wall Mirrors', slug: 'wall-mirrors' },
  { name: 'Custom Mirrors', slug: 'custom-mirrors' },
  { name: 'CNC Partition Walls', slug: 'cnc-partition-walls' },
  { name: 'Custom Long Door Handles', slug: 'custom-long-door-handles' },
];

export const Navbar: React.FC = () => {
  const { user, logout, isAdmin } = useAuth();
  const { itemCount } = useCart();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [productsDropdownOpen, setProductsDropdownOpen] = useState(false);
  const [categories, setCategories] = useState<Array<{ name: string; slug: string }>>(FALLBACK_CATEGORIES);
  const dropdownContainerRef = useRef<HTMLDivElement>(null);
  const dropdownTriggerRef = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let active = true;
    api
      .get('/categories/')
      .then((res) => {
        if (!active) return;
        const list: Category[] = Array.isArray(res.data) ? res.data : res.data?.results || [];
        if (list.length > 0) {
          setCategories(list.map((c) => ({ name: c.name, slug: c.slug })));
        }
      })
      .catch(() => {
        // Keep FALLBACK_CATEGORIES on network error
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!productsDropdownOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProductsDropdownOpen(false);
        dropdownTriggerRef.current?.focus();
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownContainerRef.current && !dropdownContainerRef.current.contains(e.target as Node)) {
        setProductsDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [productsDropdownOpen]);

  const isActivePath = (path: string) => location.pathname === path;

  return (
    <header className="sticky top-0 z-50 bg-[#11100E]/92 backdrop-blur-md border-b border-[#3B3027]">
      {/* Top Heritage Announcement Bar */}
      <div className="bg-[#1C1916] text-[#B9AD9D] text-[10px] sm:text-[11px] tracking-[0.24em] uppercase py-2 px-4 text-center border-b border-[#3B3027]">
        <span>Ahmedabad, Gujarat • 15 Years of Experience • 500+ Completed Projects • 100+ Clients</span>
      </div>

      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        {/* Brand Logo & Tagline */}
        <Link to="/" className="flex flex-col group shrink-0">
          <span className="font-serif text-2xl sm:text-3xl tracking-[0.08em] uppercase font-normal text-[#F8F4EE] group-hover:text-[#E7D5B5] transition-colors duration-300">
            JyotiMirrors
          </span>
          <span className="text-[9px] sm:text-[10px] uppercase tracking-[0.28em] text-[#DCC7A1] font-normal">
            Crafting Reflections of Luxury
          </span>
        </Link>

        {/* Desktop Navigation Links */}
        <div className="hidden lg:flex items-center gap-7 text-xs font-medium tracking-[0.12em] uppercase">
          <Link
            to="/"
            className={`relative py-1 transition-colors duration-300 ${
              isActivePath('/') ? 'text-[#DCC7A1]' : 'text-[#F8F4EE] hover:text-[#E7D5B5]'
            }`}
          >
            Home
          </Link>

          {/* Categories Dropdown */}
          <div
            ref={dropdownContainerRef}
            className="relative"
            onMouseEnter={() => setProductsDropdownOpen(true)}
            onMouseLeave={() => setProductsDropdownOpen(false)}
          >
            <button
              ref={dropdownTriggerRef}
              type="button"
              aria-expanded={productsDropdownOpen}
              aria-haspopup="menu"
              onClick={() => setProductsDropdownOpen((prev) => !prev)}
              className={`flex items-center gap-1.5 py-2 uppercase tracking-[0.12em] transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DCC7A1] rounded-sm ${
                isActivePath('/shop') ? 'text-[#DCC7A1]' : 'text-[#F8F4EE] hover:text-[#E7D5B5]'
              }`}
            >
              <span>Collection</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#DCC7A1] transition-transform duration-300 ${
                  productsDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {productsDropdownOpen && (
                <motion.div
                  role="menu"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.25, ease: ARCHITECTURAL_EASE }}
                  className="absolute top-full left-0 w-72 bg-[#1C1916] border border-[#3B3027] rounded-sm py-2 z-50 bg-architectural-grain"
                >
                  <Link
                    to="/shop"
                    role="menuitem"
                    className="flex items-center justify-between px-5 py-3 text-[11px] font-medium uppercase tracking-[0.18em] text-[#DCC7A1] hover:text-[#E7D5B5] hover:bg-[#11100E] border-b border-[#3B3027] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DCC7A1]"
                    onClick={() => setProductsDropdownOpen(false)}
                  >
                    <span>View All Masterworks</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                  <div className="py-1">
                    {categories.map((c, idx) => (
                      <Link
                        key={c.slug}
                        to={`/shop?category=${c.slug}`}
                        role="menuitem"
                        className="flex items-center justify-between px-5 py-2.5 text-xs normal-case tracking-wide text-[#B9AD9D] hover:text-[#F8F4EE] hover:bg-[#11100E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DCC7A1]"
                        onClick={() => setProductsDropdownOpen(false)}
                      >
                        <span>{c.name}</span>
                        <span className="text-[10px] font-mono text-[#6F4E37]">0{idx + 1}</span>
                      </Link>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <Link
            to="/about"
            className={`relative py-1 transition-colors duration-300 ${
              isActivePath('/about') ? 'text-[#DCC7A1]' : 'text-[#F8F4EE] hover:text-[#E7D5B5]'
            }`}
          >
            Why Choose Us
          </Link>

          <Link
            to="/craftsmanship"
            className={`relative py-1 transition-colors duration-300 ${
              isActivePath('/craftsmanship') ? 'text-[#DCC7A1]' : 'text-[#F8F4EE] hover:text-[#E7D5B5]'
            }`}
          >
            Craftsmanship
          </Link>

          <Link
            to="/projects"
            className={`relative py-1 transition-colors duration-300 ${
              isActivePath('/projects') ? 'text-[#DCC7A1]' : 'text-[#F8F4EE] hover:text-[#E7D5B5]'
            }`}
          >
            Portfolio
          </Link>

          <Link
            to="/contact"
            className={`relative py-1 transition-colors duration-300 ${
              isActivePath('/contact') ? 'text-[#DCC7A1]' : 'text-[#F8F4EE] hover:text-[#E7D5B5]'
            }`}
          >
            Contact
          </Link>

          {/* Outlined "Get a Quote" Button */}
          <Link
            to="/custom-quote"
            className="px-5 py-2.5 text-[11px] uppercase tracking-[0.2em] font-medium border border-[#DCC7A1] text-[#DCC7A1] hover:bg-[#DCC7A1]/10 hover:text-[#E7D5B5] hover:border-[#E7D5B5] transition-all duration-300 rounded-sm"
          >
            Get a Quote
          </Link>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3 sm:gap-4">
          {isAdmin && (
            <>
              <Link
                to="/admin/dashboard"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] bg-[#1C1916] text-[#DCC7A1] border border-[#6F4E37] hover:border-[#E7D5B5] hover:text-[#E7D5B5] rounded-sm transition-colors"
                title="Admin Command Center"
              >
                <Shield className="w-3.5 h-3.5 text-[#DCC7A1]" />
                <span>Admin</span>
              </Link>
              <Link
                to="/admin/payments"
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] bg-[#1C1916] text-[#F8F4EE] border border-[#3B3027] hover:border-[#DCC7A1] hover:text-[#E7D5B5] rounded-sm transition-colors"
                title="YouPI-PG Payment Gateway Admin"
              >
                <CreditCard className="w-3.5 h-3.5 text-[#DCC7A1]" />
                <span>PG Admin</span>
              </Link>
            </>
          )}

          {user ? (
            <div className="flex items-center gap-2">
              <Link
                to="/dashboard"
                className="flex items-center gap-1.5 text-[#F8F4EE] hover:text-[#E7D5B5] p-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DCC7A1] rounded-sm"
              >
                <UserIcon className="w-4 h-4 text-[#DCC7A1]" />
                <span className="hidden md:inline font-medium tracking-wide">{user.first_name || 'Account'}</span>
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate('/');
                }}
                className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1 text-[11px] uppercase tracking-[0.14em] text-[#B9AD9D] hover:text-[#E7D5B5] border border-[#3B3027] hover:border-[#6F4E37] rounded-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DCC7A1]"
              >
                <LogOut className="w-3 h-3" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="text-[11px] uppercase tracking-[0.16em] text-[#B9AD9D] hover:text-[#E7D5B5] transition-colors"
            >
              Sign In
            </Link>
          )}

          <Link
            to="/cart"
            className="relative p-2 text-[#F8F4EE] hover:text-[#E7D5B5] transition-colors"
            aria-label="View Shopping Cart"
          >
            <ShoppingBag className="w-5 h-5" />
            {itemCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 bg-[#DCC7A1] text-[#11100E] text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-semibold">
                {itemCount}
              </span>
            )}
          </Link>

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 text-[#F8F4EE] hover:text-[#E7D5B5] transition-colors"
            aria-label="Toggle Navigation Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </nav>

      {/* Editorial Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: ARCHITECTURAL_EASE }}
            className="lg:hidden overflow-hidden bg-[#1C1916] border-b border-[#3B3027]"
          >
            <div className="px-6 py-6 space-y-4">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-xs uppercase tracking-[0.18em] font-medium text-[#F8F4EE] hover:text-[#E7D5B5]"
              >
                Home
              </Link>
              <Link
                to="/shop"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-xs uppercase tracking-[0.18em] font-medium text-[#F8F4EE] hover:text-[#E7D5B5]"
              >
                Collection
              </Link>
              <div className="pl-4 space-y-2.5 border-l border-[#6F4E37]">
                {categories.map((c) => (
                  <Link
                    key={c.slug}
                    to={`/shop?category=${c.slug}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block text-xs text-[#B9AD9D] hover:text-[#E7D5B5]"
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
              <Link
                to="/about"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-xs uppercase tracking-[0.18em] font-medium text-[#F8F4EE] hover:text-[#E7D5B5]"
              >
                Why Choose Us
              </Link>
              <Link
                to="/craftsmanship"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-xs uppercase tracking-[0.18em] font-medium text-[#F8F4EE] hover:text-[#E7D5B5]"
              >
                Craftsmanship
              </Link>
              <Link
                to="/projects"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-xs uppercase tracking-[0.18em] font-medium text-[#F8F4EE] hover:text-[#E7D5B5]"
              >
                Portfolio
              </Link>
              <Link
                to="/contact"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-xs uppercase tracking-[0.18em] font-medium text-[#F8F4EE] hover:text-[#E7D5B5]"
              >
                Contact
              </Link>
              {isAdmin && (
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <Link
                    to="/admin/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-center py-2 text-[11px] uppercase tracking-wider border border-[#6F4E37] text-[#DCC7A1] rounded-sm"
                  >
                    Admin
                  </Link>
                  <Link
                    to="/admin/payments"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-center py-2 text-[11px] uppercase tracking-wider border border-[#3B3027] text-[#F8F4EE] rounded-sm"
                  >
                    PG Admin
                  </Link>
                </div>
              )}
              <Link
                to="/custom-quote"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-center py-3 px-4 text-xs uppercase tracking-[0.2em] font-medium border border-[#DCC7A1] text-[#DCC7A1] hover:bg-[#DCC7A1] hover:text-[#11100E] rounded-sm transition-colors"
              >
                Get a Quote
              </Link>
              {user && (
                <button
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                    navigate('/');
                  }}
                  className="block w-full text-left text-xs uppercase tracking-wider text-[#B9AD9D] hover:text-[#E7D5B5] font-medium pt-3 border-t border-[#3B3027]"
                >
                  Sign Out
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
