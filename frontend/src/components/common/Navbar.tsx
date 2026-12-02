import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { ShoppingBag, User as UserIcon, Menu, X, ChevronDown, Shield, CreditCard } from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, logout, isAdmin } = useAuth();
  const { itemCount } = useCart();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [productsDropdownOpen, setProductsDropdownOpen] = useState(false);
  const navigate = useNavigate();

  const categories = [
    { name: 'LED Mirrors', slug: 'led-mirrors' },
    { name: 'Full-Length Mirrors', slug: 'full-length-mirrors' },
    { name: 'Wall Mirrors', slug: 'wall-mirrors' },
    { name: 'Custom Mirrors', slug: 'custom-mirrors' },
    { name: 'CNC Partition Walls', slug: 'cnc-partition-walls' },
    { name: 'Custom Long Door Handles', slug: 'custom-long-door-handles' },
  ];

  return (
    <header className="sticky top-0 z-50 bg-[#11100E]/95 backdrop-blur-md border-b border-[#3B3027]">
      {/* Top Heritage Announcement Bar */}
      <div className="bg-[#1C1916] text-[#B9AD9D] text-[11px] tracking-widest uppercase py-2 px-4 text-center border-b border-[#3B3027]/60">
        <span>Ahmedabad, Gujarat • 15 Years of Experience • 500+ Projects • 100+ Clients</span>
      </div>

      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Brand Logo & Tagline */}
        <Link to="/" className="flex flex-col group">
          <span className="font-serif text-2xl sm:text-3xl tracking-wide uppercase font-medium text-[#F8F4EE] group-hover:text-[#E7D5B5] transition-colors">
            JyotiMirrors
          </span>
          <span className="text-[10px] uppercase tracking-[0.25em] text-[#DCC7A1] font-normal">
            Crafting Reflections of Luxury
          </span>
        </Link>

        {/* Desktop Navigation Links (in Ivory, hover Champagne) */}
        <div className="hidden lg:flex items-center gap-8 text-sm font-medium tracking-wide">
          <Link to="/" className="text-[#F8F4EE] hover:text-[#E7D5B5] transition-colors">
            Home
          </Link>

          {/* Categories Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setProductsDropdownOpen(true)}
            onMouseLeave={() => setProductsDropdownOpen(false)}
          >
            <Link
              to="/shop"
              onClick={() => setProductsDropdownOpen(false)}
              className="flex items-center gap-1.5 text-[#F8F4EE] hover:text-[#E7D5B5] transition-colors py-2"
            >
              <span>Collection</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#DCC7A1]" />
            </Link>

            {productsDropdownOpen && (
              <div className="absolute top-full left-0 w-64 bg-[#1C1916] border border-[#3B3027] shadow-2xl rounded-sm py-2 z-50 animate-fadeIn">
                <Link
                  to="/shop"
                  className="block px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#DCC7A1] hover:bg-[#11100E] border-b border-[#3B3027]"
                  onClick={() => setProductsDropdownOpen(false)}
                >
                  View All Products &rarr;
                </Link>
                {categories.map((c) => (
                  <Link
                    key={c.slug}
                    to={`/shop?category=${c.slug}`}
                    className="block px-4 py-2.5 text-xs text-[#B9AD9D] hover:text-[#F8F4EE] hover:bg-[#11100E] transition-colors"
                    onClick={() => setProductsDropdownOpen(false)}
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <Link to="/about" className="text-[#F8F4EE] hover:text-[#E7D5B5] transition-colors">
            Why Choose Us
          </Link>

          <Link to="/craftsmanship" className="text-[#F8F4EE] hover:text-[#E7D5B5] transition-colors">
            Craftsmanship
          </Link>

          <Link to="/projects" className="text-[#F8F4EE] hover:text-[#E7D5B5] transition-colors">
            Portfolio
          </Link>

          <Link to="/contact" className="text-[#F8F4EE] hover:text-[#E7D5B5] transition-colors">
            Contact
          </Link>

          {/* Premium Outlined "Get a Quote" Button */}
          <Link
            to="/custom-quote"
            className="px-5 py-2 text-xs uppercase tracking-widest font-semibold border border-[#DCC7A1] text-[#DCC7A1] hover:bg-[#DCC7A1] hover:text-[#11100E] transition-all duration-300 rounded-sm"
          >
            Get a Quote
          </Link>
        </div>

        {/* Actions (Admin, Account, Cart, Mobile Toggle) */}
        <div className="flex items-center gap-5">
          {isAdmin && (
            <>
              <Link
                to="/admin/dashboard"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium uppercase tracking-wider bg-[#1C1916] text-[#DCC7A1] border border-[#6F4E37] rounded"
                title="Admin Command Center"
              >
                <Shield className="w-3.5 h-3.5 text-[#DCC7A1]" />
                <span>Admin</span>
              </Link>
              <Link
                to="/admin/payments"
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium uppercase tracking-wider bg-blue-950/40 text-blue-300 border border-blue-800/40 hover:bg-blue-900/40 rounded transition-colors"
                title="YouPI-PG Payment Gateway Admin"
              >
                <CreditCard className="w-3.5 h-3.5 text-blue-400" />
                <span>PG Admin</span>
              </Link>
            </>
          )}

          {user ? (
            <Link
              to="/dashboard"
              className="flex items-center gap-1.5 text-[#F8F4EE] hover:text-[#E7D5B5] p-1 text-xs"
            >
              <UserIcon className="w-4 h-4 text-[#DCC7A1]" />
              <span className="hidden md:inline font-medium">{user.first_name || 'Account'}</span>
            </Link>
          ) : (
            <Link
              to="/login"
              className="text-xs uppercase tracking-wider text-[#B9AD9D] hover:text-[#E7D5B5] transition-colors"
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
              <span className="absolute -top-1 -right-1 bg-[#DCC7A1] text-[#11100E] text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
                {itemCount}
              </span>
            )}
          </Link>

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 text-[#F8F4EE] hover:text-[#E7D5B5]"
            aria-label="Toggle Navigation Menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#1C1916] border-b border-[#3B3027] px-6 py-6 space-y-4">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-medium text-[#F8F4EE]"
          >
            Home
          </Link>
          <Link
            to="/shop"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-medium text-[#F8F4EE]"
          >
            Collection
          </Link>
          <div className="pl-4 space-y-2 border-l border-[#3B3027]">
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
            className="block text-sm font-medium text-[#F8F4EE]"
          >
            Why Choose Us
          </Link>
          <Link
            to="/craftsmanship"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-medium text-[#F8F4EE]"
          >
            Craftsmanship
          </Link>
          <Link
            to="/projects"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-medium text-[#F8F4EE]"
          >
            Portfolio
          </Link>
          <Link
            to="/contact"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-sm font-medium text-[#F8F4EE]"
          >
            Contact
          </Link>
          <Link
            to="/custom-quote"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-center py-2.5 px-4 text-xs uppercase tracking-widest font-semibold border border-[#DCC7A1] text-[#DCC7A1] hover:bg-[#DCC7A1] hover:text-[#11100E] rounded-sm"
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
              className="block w-full text-left text-xs text-red-400 font-medium pt-2 border-t border-[#3B3027]"
            >
              Sign Out
            </button>
          )}
        </div>
      )}
    </header>
  );
};
