import React from 'react';
import { Link } from 'react-router-dom';
import { Product } from '../../types';
import { PurchaseModeBadge } from './PurchaseModeBadge';
import { MinimalCard, MinimalCardImage } from '../cult';
import { ArrowUpRight } from 'lucide-react';

export const ProductCard: React.FC<{ product: Product }> = ({ product }) => {
  const formattedPrice = product.base_price
    ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
        Number(product.base_price)
      )
    : null;

  return (
    <MinimalCard className="flex flex-col h-full bg-architectural-grain">
      <div className="relative">
        <Link to={`/shop/${product.slug}`} className="block focus:outline-none">
          <MinimalCardImage
            src={product.primary_image || '/images/placeholder-mirror.svg'}
            alt={product.title}
            aspectClassName="aspect-[4/5]"
            overlayClassName="from-[#1C1916] via-transparent to-transparent opacity-65 group-hover:opacity-35"
            loading="lazy"
          />
        </Link>
        <div className="absolute top-3.5 left-3.5 z-10">
          <PurchaseModeBadge mode={product.purchase_mode} />
        </div>
      </div>

      <div className="p-5 sm:p-6 flex flex-col flex-grow justify-between bg-[#1C1916]">
        <div>
          <span className="text-[10px] uppercase tracking-[0.22em] text-[#DCC7A1] font-medium block">
            {product.category?.name}
          </span>
          <h3 className="mt-1.5 text-lg sm:text-xl font-serif font-normal text-[#F8F4EE] group-hover:text-[#E7D5B5] transition-colors line-clamp-1">
            <Link to={`/shop/${product.slug}`} className="focus:outline-none">
              {product.title}
            </Link>
          </h3>
          <p className="mt-2 text-xs text-[#B9AD9D] line-clamp-2 leading-relaxed font-light">
            {product.short_description}
          </p>
        </div>

        <div className="mt-5 pt-4 border-t border-[#3B3027] flex items-center justify-between gap-2">
          <div>
            {formattedPrice ? (
              <span className="text-sm sm:text-base font-medium text-[#F8F4EE]">
                {formattedPrice}
                {product.purchase_mode === 'hybrid' && (
                  <span className="text-[10px] text-[#B9AD9D] font-normal block">Base Dimension</span>
                )}
              </span>
            ) : (
              <span className="text-[11px] font-medium text-[#DCC7A1] tracking-[0.16em] uppercase">
                Quote on Request
              </span>
            )}
          </div>

          <Link
            to={`/shop/${product.slug}`}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#DCC7A1] group-hover:text-[#E7D5B5] transition-colors"
          >
            <span>{product.purchase_mode === 'request_quote' ? 'Enquire' : 'View'}</span>
            <ArrowUpRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>
      </div>
    </MinimalCard>
  );
};
