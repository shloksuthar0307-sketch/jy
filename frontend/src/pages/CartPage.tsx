import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { TextureCard, TextAnimate, RevealSection, LuxuryButton, LuxuryLinkButton } from '../components/cult';
import { Trash2, ArrowRight, ShieldCheck, ShoppingBag } from 'lucide-react';

export const CartPage: React.FC = () => {
  const { cart, updateQuantity, removeItem, clearCart, loading } = useCart();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="bg-[#11100E] min-h-[70vh] flex items-center justify-center text-xs uppercase tracking-[0.2em] text-[#B9AD9D]">
        Loading your architectural bag...
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="bg-[#11100E] text-[#F8F4EE] min-h-[75vh] flex items-center justify-center px-4">
        <RevealSection className="max-w-md w-full">
          <TextureCard className="p-10 sm:p-12 text-center space-y-6">
            <div className="w-16 h-16 bg-[#11100E] border border-[#3B3027] rounded-full flex items-center justify-center mx-auto text-[#DCC7A1]">
              <ShoppingBag className="w-7 h-7" />
            </div>
            <div className="space-y-2">
              <h2 className="font-serif text-3xl text-[#F8F4EE]">Your Bag is Empty</h2>
              <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                Explore our curated collection of luxury mirrors, CNC partitions, and architectural hardware.
              </p>
            </div>
            <LuxuryLinkButton to="/shop" variant="primary" size="md">
              Explore Collection
            </LuxuryLinkButton>
          </TextureCard>
        </RevealSection>
      </div>
    );
  }

  const formatINR = (val: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <RevealSection className="border-b border-[#3B3027] pb-6 flex items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium block">
              Acquisition Summary
            </span>
            <TextAnimate as="h1" text="Shopping Bag" className="text-3xl sm:text-4xl" />
          </div>
          <button
            onClick={clearCart}
            className="text-xs uppercase tracking-[0.16em] text-[#B9AD9D] hover:text-[#E7D5B5] transition-colors"
          >
            Clear Bag
          </button>
        </RevealSection>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 items-start">
          {/* Items Column */}
          <RevealSection className="lg:col-span-2 divide-y divide-[#3B3027] border-t border-b border-[#3B3027]">
            {cart.items.map((item) => (
              <div key={item.id} className="py-6 flex flex-col sm:flex-row gap-6 sm:items-center">
                <div className="flex gap-5 items-center flex-grow">
                  <img
                    src={item.product.primary_image || '/images/placeholder-mirror.svg'}
                    alt={item.product.title}
                    className="w-24 h-28 object-cover rounded-sm bg-[#1C1916] border border-[#3B3027] shrink-0"
                  />
                  <div className="space-y-1.5">
                    <Link
                      to={`/shop/${item.product.slug}`}
                      className="font-serif text-lg text-[#F8F4EE] hover:text-[#E7D5B5] transition-colors block"
                    >
                      {item.product.title}
                    </Link>
                    {item.variant && (
                      <p className="text-xs text-[#DCC7A1] font-medium">
                        Variant: {item.variant.variant_name}
                      </p>
                    )}
                    <p className="text-[11px] text-[#B9AD9D] font-mono">
                      SKU: {item.variant?.sku || item.product.sku}
                    </p>
                    <div className="text-sm font-medium text-[#F8F4EE] pt-1">
                      {formatINR(Number(item.unit_price_snapshot))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-6">
                  {/* Quantity Controls */}
                  <div className="flex items-center border border-[#3B3027] bg-[#1C1916] rounded-sm">
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      className="px-3 py-1.5 text-xs text-[#B9AD9D] hover:text-[#F8F4EE]"
                    >
                      -
                    </button>
                    <span className="px-3.5 py-1.5 text-xs font-medium text-[#F8F4EE]">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      className="px-3 py-1.5 text-xs text-[#B9AD9D] hover:text-[#F8F4EE]"
                    >
                      +
                    </button>
                  </div>

                  <div className="text-right min-w-[90px]">
                    <div className="text-sm font-medium text-[#DCC7A1]">
                      {formatINR(item.total_price)}
                    </div>
                    <button
                      onClick={() => removeItem(item.id)}
                      className="text-xs text-[#B9AD9D] hover:text-[#E7D5B5] mt-2 p-1 transition-colors inline-flex items-center gap-1"
                      title="Remove item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="text-[10px] uppercase tracking-wider">Remove</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </RevealSection>

          {/* Summary Box */}
          <RevealSection delay={0.1}>
            <TextureCard className="p-6 sm:p-8 space-y-6">
              <h3 className="font-serif text-xl text-[#F8F4EE] border-b border-[#3B3027] pb-3">
                Order Summary
              </h3>
              <div className="space-y-3.5 text-xs">
                <div className="flex justify-between text-[#B9AD9D]">
                  <span>Subtotal</span>
                  <span className="font-medium text-[#F8F4EE]">{formatINR(cart.subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#B9AD9D]">
                  <span>GST (18%)</span>
                  <span className="font-medium text-[#F8F4EE]">{formatINR(cart.tax_amount)}</span>
                </div>
                <div className="flex justify-between text-[#B9AD9D]">
                  <span>Shipping &amp; Crating</span>
                  <span className="font-medium text-[#F8F4EE]">
                    {cart.shipping_amount === 0 ? 'Complimentary' : formatINR(cart.shipping_amount)}
                  </span>
                </div>
                <div className="border-t border-[#3B3027] pt-4 flex justify-between items-baseline">
                  <span className="font-serif text-base text-[#F8F4EE]">Total Payable</span>
                  <span className="font-serif text-2xl text-[#DCC7A1]">{formatINR(cart.total_amount)}</span>
                </div>
              </div>

              <LuxuryButton
                variant="primary"
                size="lg"
                onClick={() => navigate('/checkout')}
                className="w-full"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </LuxuryButton>

              <div className="text-[11px] text-[#B9AD9D] pt-3 border-t border-[#3B3027] font-light">
                <p className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                  <span>Complimentary insured timber crating on orders above ₹15,000</span>
                </p>
              </div>
            </TextureCard>
          </RevealSection>
        </div>
      </div>
    </div>
  );
};
