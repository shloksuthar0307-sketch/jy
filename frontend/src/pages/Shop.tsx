import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { Product, Category } from '../types';
import { ProductCard } from '../components/common/ProductCard';
import {
  TextAnimate,
  RevealSection,
  StaggerGrid,
  StaggerItem,
  TextureCard,
  LuxuryButton,
  luxuryInputClassName,
} from '../components/cult';
import { Search, SlidersHorizontal, X } from 'lucide-react';

export const Shop: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const selectedCategory = searchParams.get('category') || '';
  const selectedMode = searchParams.get('purchase_mode') || '';
  const searchQuery = searchParams.get('search') || '';
  const ordering = searchParams.get('ordering') || '-created_at';

  useEffect(() => {
    const fetchCatalog = async () => {
      setLoading(true);
      try {
        const params: Record<string, string> = {};
        if (selectedCategory) params.category = selectedCategory;
        if (selectedMode) params.purchase_mode = selectedMode;
        if (searchQuery) params.search = searchQuery;
        if (ordering) params.ordering = ordering;

        const [prodRes, catRes] = await Promise.all([
          api.get('/products/', { params }),
          api.get('/categories/'),
        ]);
        setProducts(prodRes.data.results || prodRes.data);
        setCategories(catRes.data);
      } catch (err) {
        console.error('Failed to load catalog', err);
      } finally {
        setLoading(false);
      }
    };
    fetchCatalog();
  }, [selectedCategory, selectedMode, searchQuery, ordering]);

  const updateFilter = (key: string, value: string) => {
    const newParams = new URLSearchParams(searchParams);
    if (value) {
      newParams.set(key, value);
    } else {
      newParams.delete(key);
    }
    setSearchParams(newParams);
  };

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
        {/* Header */}
        <RevealSection className="border-b border-[#3B3027] pb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <span className="text-[11px] uppercase tracking-[0.26em] text-[#DCC7A1] font-medium block">
              Architectural Catalogue
            </span>
            <TextAnimate
              as="h1"
              text="Collection & Bespoke Solutions"
              highlightWords={['Bespoke']}
              className="text-3xl sm:text-5xl"
            />
          </div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#B9AD9D] font-light">
            Showing <span className="text-[#DCC7A1] font-medium">{products.length}</span> masterworks
          </p>
        </RevealSection>

        {/* Filter & Search Bar */}
        <RevealSection delay={0.05}>
          <TextureCard className="p-4 sm:p-5 flex flex-col lg:flex-row gap-4 items-center justify-between">
            <div className="relative w-full lg:w-96">
              <Search className="w-4 h-4 text-[#B9AD9D] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search mirrors, partitions, handles..."
                defaultValue={searchQuery}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    updateFilter('search', (e.target as HTMLInputElement).value);
                  }
                }}
                className={`${luxuryInputClassName} pl-10`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
              <div className="hidden sm:flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-[#B9AD9D] mr-1">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#DCC7A1]" />
                <span>Filter:</span>
              </div>

              <select
                value={selectedMode}
                onChange={(e) => updateFilter('purchase_mode', e.target.value)}
                className={`${luxuryInputClassName} w-auto min-w-[190px]`}
              >
                <option value="">All Purchase Modes</option>
                <option value="buy_now">Direct Purchase (Buy Now)</option>
                <option value="request_quote">Bespoke Quote Only</option>
                <option value="hybrid">Standard or Custom</option>
              </select>

              <select
                value={ordering}
                onChange={(e) => updateFilter('ordering', e.target.value)}
                className={`${luxuryInputClassName} w-auto min-w-[165px]`}
              >
                <option value="-created_at">Newest First</option>
                <option value="base_price">Price: Low to High</option>
                <option value="-base_price">Price: High to Low</option>
              </select>

              {(selectedCategory || selectedMode || searchQuery) && (
                <button
                  onClick={() => setSearchParams({})}
                  className="inline-flex items-center gap-1 text-xs text-[#DCC7A1] hover:text-[#E7D5B5] px-3 py-2 border border-[#3B3027] rounded-sm transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </TextureCard>
        </RevealSection>

        {/* Categories Facet & Product Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-10">
          {/* Categories Sidebar */}
          <aside className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#3B3027] pb-3">
              <h3 className="text-[11px] uppercase tracking-[0.22em] text-[#DCC7A1] font-medium">
                Collections
              </h3>
              <span className="text-[10px] font-mono text-[#6F4E37]">{categories.length}</span>
            </div>
            <ul className="space-y-1.5 text-xs">
              <li>
                <button
                  onClick={() => updateFilter('category', '')}
                  className={`w-full text-left py-2.5 px-3.5 rounded-sm transition-all duration-300 ${
                    selectedCategory === ''
                      ? 'bg-[#1C1916] text-[#DCC7A1] border border-[#DCC7A1]/60 font-medium'
                      : 'text-[#B9AD9D] border border-transparent hover:bg-[#1C1916]/60 hover:text-[#F8F4EE]'
                  }`}
                >
                  All Collections
                </button>
              </li>
              {categories.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => updateFilter('category', c.slug)}
                    className={`w-full text-left py-2.5 px-3.5 rounded-sm flex items-center justify-between transition-all duration-300 ${
                      selectedCategory === c.slug
                        ? 'bg-[#1C1916] text-[#DCC7A1] border border-[#DCC7A1]/60 font-medium'
                        : 'text-[#B9AD9D] border border-transparent hover:bg-[#1C1916]/60 hover:text-[#F8F4EE]'
                    }`}
                  >
                    <span>{c.name}</span>
                    <span className="text-[10px] font-mono text-[#B9AD9D]/70">({c.product_count})</span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-3">
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {[...Array(6)].map((_, idx) => (
                  <div
                    key={idx}
                    className="aspect-[4/6] rounded-sm bg-[#1C1916] border border-[#3B3027] animate-pulse"
                  />
                ))}
              </div>
            ) : products.length === 0 ? (
              <TextureCard className="p-14 text-center space-y-5">
                <p className="text-xl font-serif text-[#F8F4EE]">
                  No architectural pieces found matching your criteria.
                </p>
                <p className="text-xs text-[#B9AD9D] font-light max-w-md mx-auto">
                  Adjust your collection or purchase mode filters, or commission a bespoke piece tailored to your room specifications.
                </p>
                <LuxuryButton variant="secondary" size="sm" onClick={() => setSearchParams({})}>
                  Clear All Filters
                </LuxuryButton>
              </TextureCard>
            ) : (
              <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {products.map((p) => (
                  <StaggerItem key={p.id}>
                    <ProductCard product={p} />
                  </StaggerItem>
                ))}
              </StaggerGrid>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
