import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { Trash2, ArrowRight, ShieldCheck, ShoppingBag } from 'lucide-react';

export const CartPage: React.FC = () => {
  const { cart, updateQuantity, removeItem, clearCart, loading } = useCart();
  const navigate = useNavigate();

  if (loading) {
    return <div className="h-96 flex items-center justify-center text-xs text-[#B9AD9D]">Loading your bag...</div>;
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="bg-[#11100E] text-[#F8F4EE] min-h-[70vh] flex items-center justify-center">
        <div className="max-w-md mx-auto px-4 py-20 text-center space-y-6">
          <div className="w-16 h-16 bg-[#1C1916] border border-[#3B3027] rounded-full flex items-center justify-center mx-auto text-[#DCC7A1]">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="font-serif text-3xl text-[#F8F4EE]">Your Bag is Empty</h2>
            <p className="text-xs text-[#B9AD9D] font-light">Explore our curated collection of luxury mirrors and architectural hardware.</p>
          </div>
          <Link
            to="/shop"
            className="inline-block px-8 py-3.5 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded-sm hover:bg-[#E7D5B5] transition-colors"
          >
            Explore Collection
          </Link>
        </div>
      </div>
    );
  }

  const formatINR = (val: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="border-b border-[#3B3027] pb-4 flex items-center justify-between">
          <h1 className="font-serif text-3xl text-[#F8F4EE]">Shopping Bag</h1>
          <button
            onClick={clearCart}
            className="text-xs text-[#B9AD9D] hover:text-red-400 transition-colors"
          >
            Clear Bag
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 items-start">
          {/* Items Column */}
          <div className="lg:col-span-2 divide-y divide-[#3B3027] border-t border-b border-[#3B3027]">
            {cart.items.map((item) => (
              <div key={item.id} className="py-6 flex gap-6 items-center">
                <img
                  src={item.product.primary_image || '/images/placeholder-mirror.svg'}
                  alt={item.product.title}
                  className="w-24 h-24 object-cover rounded-sm bg-[#1C1916] border border-[#3B3027] shrink-0"
                />
                <div className="flex-grow space-y-1">
                  <Link to={`/shop/${item.product.slug}`} className="font-serif text-base text-[#F8F4EE] hover:text-[#E7D5B5]">
                    {item.product.title}
                  </Link>
                  {item.variant && (
                    <p className="text-xs text-[#DCC7A1] font-medium">Variant: {item.variant.variant_name}</p>
                  )}
                  <p className="text-xs text-[#B9AD9D] font-mono">SKU: {item.variant?.sku || item.product.sku}</p>
                  <div className="text-sm font-semibold text-[#F8F4EE] pt-1">
                    {formatINR(Number(item.unit_price_snapshot))}
                  </div>
                </div>

                {/* Quantity Controls */}
                <div className="flex items-center border border-[#3B3027] bg-[#1C1916] rounded-sm">
                  <button
                    onClick={() => updateQuantity(item.id, item.quantity - 1)}
                    className="px-2.5 py-1 text-xs text-[#B9AD9D] hover:text-[#F8F4EE]"
                  >
                    -
                  </button>
                  <span className="px-3 py-1 text-xs font-semibold text-[#F8F4EE]">{item.quantity}</span>
                  <button
                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                    className="px-2.5 py-1 text-xs text-[#B9AD9D] hover:text-[#F8F4EE]"
                  >
                    +
                  </button>
                </div>

                <div className="text-right">
                  <div className="text-sm font-semibold text-[#F8F4EE]">
                    {formatINR(item.total_price)}
                  </div>
                  <button
                    onClick={() => removeItem(item.id)}
                    className="text-xs text-[#B9AD9D] hover:text-red-400 mt-2 p-1 transition-colors"
                    title="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Summary Box */}
          <div className="bg-[#1C1916] border border-[#3B3027] p-6 rounded-sm space-y-6 shadow-2xl">
            <h3 className="font-serif text-lg text-[#F8F4EE] border-b border-[#3B3027] pb-3">Order Summary</h3>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between text-[#B9AD9D]">
                <span>Subtotal</span>
                <span className="font-semibold text-[#F8F4EE]">{formatINR(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#B9AD9D]">
                <span>GST (18%)</span>
                <span className="font-semibold text-[#F8F4EE]">{formatINR(cart.tax_amount)}</span>
              </div>
              <div className="flex justify-between text-[#B9AD9D]">
                <span>Shipping & Crating</span>
                <span className="font-semibold text-[#F8F4EE]">
                  {cart.shipping_amount === 0 ? 'Complimentary' : formatINR(cart.shipping_amount)}
                </span>
              </div>
              <div className="border-t border-[#3B3027] pt-3 flex justify-between text-base font-semibold text-[#F8F4EE]">
                <span>Total Payable</span>
                <span className="text-[#DCC7A1]">{formatINR(cart.total_amount)}</span>
              </div>
            </div>

            <button
              onClick={() => navigate('/checkout')}
              className="w-full py-4 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold hover:bg-[#E7D5B5] transition-colors rounded-sm flex items-center justify-center gap-2"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="text-[11px] text-[#B9AD9D] pt-2 border-t border-[#3B3027]">
              <p className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#DCC7A1]" />
                <span>Complimentary insured shipping on orders above ₹15,000</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
