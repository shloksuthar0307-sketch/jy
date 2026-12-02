import React from 'react';
import { Link } from 'react-router-dom';
import { Product } from '../../types';
import { PurchaseModeBadge } from './PurchaseModeBadge';
import { ArrowUpRight } from 'lucide-react';

export const ProductCard: React.FC<{ product: Product }> = ({ product }) => {
  const formattedPrice = product.base_price
    ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
        Number(product.base_price)
      )
    : null;

  return (
    <div className="group relative bg-[#1C1916] border border-[#3B3027] rounded-sm overflow-hidden flex flex-col transition-all duration-500 hover:border-[#DCC7A1] hover:shadow-2xl">
      {/* 4:5 Aspect Ratio Image Canvas */}
      <div className="relative aspect-[4/5] bg-[#11100E] overflow-hidden">
        <img
          src={product.primary_image || '/images/placeholder-mirror.svg'}
          alt={product.title}
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 opacity-90 group-hover:opacity-100"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1C1916] via-transparent to-transparent opacity-60 group-hover:opacity-30 transition-opacity" />
        <div className="absolute top-3 left-3">
          <PurchaseModeBadge mode={product.purchase_mode} />
        </div>
      </div>

      {/* Meta Content */}
      <div className="p-5 flex flex-col flex-grow justify-between bg-[#1C1916]">
        <div>
          <span className="text-[10px] uppercase tracking-[0.2em] text-[#DCC7A1] font-medium">
            {product.category?.name}
          </span>
          <h3 className="mt-1.5 text-lg font-serif font-normal text-[#F8F4EE] group-hover:text-[#E7D5B5] transition-colors line-clamp-1">
            <Link to={`/shop/${product.slug}`} className="focus:outline-none">
              {product.title}
            </Link>
          </h3>
          <p className="mt-1.5 text-xs text-[#B9AD9D] line-clamp-2 leading-relaxed font-light">
            {product.short_description}
          </p>
        </div>

        <div className="mt-5 pt-3.5 border-t border-[#3B3027] flex items-center justify-between">
          <div>
            {formattedPrice ? (
              <span className="text-sm sm:text-base font-semibold text-[#F8F4EE]">
                {formattedPrice}
                {product.purchase_mode === 'hybrid' && (
                  <span className="text-[10px] text-[#B9AD9D] font-normal block">Base Dimension</span>
                )}
              </span>
            ) : (
              <span className="text-xs font-medium text-[#DCC7A1] tracking-wider uppercase">
                Quote on Request
              </span>
            )}
          </div>

          <Link
            to={`/shop/${product.slug}`}
            className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-[#DCC7A1] group-hover:text-[#E7D5B5] transition-colors"
          >
            <span>{product.purchase_mode === 'request_quote' ? 'Enquire' : 'View'}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
