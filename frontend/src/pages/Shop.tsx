import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { Product, Category } from '../types';
import { ProductCard } from '../components/common/ProductCard';
import { Search } from 'lucide-react';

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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
        {/* Header */}
        <div className="border-b border-[#3B3027] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
              Architectural Catalogue
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE] mt-1 font-normal">
              Collection & Bespoke Solutions
            </h1>
          </div>
          <p className="text-xs text-[#B9AD9D] font-light">
            Showing {products.length} masterworks
          </p>
        </div>

        {/* Filter & Search Bar in Dark Surface (#1C1916) */}
        <div className="bg-[#1C1916] p-4 border border-[#3B3027] rounded-sm flex flex-col lg:flex-row gap-4 items-center justify-between">
          <div className="relative w-full lg:w-96">
            <Search className="w-4 h-4 text-[#B9AD9D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search mirrors, partitions, handles..."
              defaultValue={searchQuery}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  updateFilter('search', (e.target as HTMLInputElement).value);
                }
              }}
              className="w-full pl-9 pr-4 py-2.5 text-xs bg-[#11100E] text-[#F8F4EE] placeholder-[#B9AD9D]/60 border border-[#3B3027] rounded-sm focus:outline-none focus:border-[#DCC7A1]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
            {/* Purchase Mode Filter */}
            <select
              value={selectedMode}
              onChange={(e) => updateFilter('purchase_mode', e.target.value)}
              className="text-xs border border-[#3B3027] rounded-sm px-3 py-2 bg-[#11100E] text-[#F8F4EE] focus:outline-none focus:border-[#DCC7A1]"
            >
              <option value="">All Purchase Modes</option>
              <option value="buy_now">Direct Purchase (Buy Now)</option>
              <option value="request_quote">Bespoke Quote Only</option>
              <option value="hybrid">Standard or Custom</option>
            </select>

            {/* Ordering */}
            <select
              value={ordering}
              onChange={(e) => updateFilter('ordering', e.target.value)}
              className="text-xs border border-[#3B3027] rounded-sm px-3 py-2 bg-[#11100E] text-[#F8F4EE] focus:outline-none focus:border-[#DCC7A1]"
            >
              <option value="-created_at">Newest First</option>
              <option value="base_price">Price: Low to High</option>
              <option value="-base_price">Price: High to Low</option>
            </select>

            {(selectedCategory || selectedMode || searchQuery) && (
              <button
                onClick={() => setSearchParams({})}
                className="text-xs text-[#DCC7A1] hover:underline px-2 py-1"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {/* Categories Facet & Product Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Categories Sidebar */}
          <div className="space-y-4">
            <h3 className="text-xs uppercase tracking-widest text-[#DCC7A1] font-semibold border-b border-[#3B3027] pb-2">
              Collections
            </h3>
            <ul className="space-y-1.5 text-xs">
              <li>
                <button
                  onClick={() => updateFilter('category', '')}
                  className={`w-full text-left py-2 px-3 rounded-sm transition-colors ${
                    selectedCategory === ''
                      ? 'bg-[#1C1916] text-[#DCC7A1] border border-[#3B3027] font-semibold'
                      : 'text-[#B9AD9D] hover:bg-[#1C1916]/50'
                  }`}
                >
                  All Collections
                </button>
              </li>
              {categories.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => updateFilter('category', c.slug)}
                    className={`w-full text-left py-2 px-3 rounded-sm flex items-center justify-between transition-colors ${
                      selectedCategory === c.slug
                        ? 'bg-[#1C1916] text-[#DCC7A1] border border-[#3B3027] font-semibold'
                        : 'text-[#B9AD9D] hover:bg-[#1C1916]/50'
                    }`}
                  >
                    <span>{c.name}</span>
                    <span className="text-[10px] text-[#B9AD9D]/60">({c.product_count})</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Product Grid */}
          <div className="lg:col-span-3">
            {loading ? (
              <div className="h-64 flex items-center justify-center text-xs text-[#B9AD9D]">Loading collection...</div>
            ) : products.length === 0 ? (
              <div className="bg-[#1C1916] border border-[#3B3027] p-12 text-center rounded-sm space-y-3">
                <p className="text-base font-serif text-[#F8F4EE]">No architectural pieces found matching your criteria.</p>
                <button
                  onClick={() => setSearchParams({})}
                  className="text-xs font-semibold uppercase tracking-wider text-[#DCC7A1] hover:underline"
                >
                  Clear all filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
