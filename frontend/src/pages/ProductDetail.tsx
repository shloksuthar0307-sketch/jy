import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { Product, ProductVariant } from '../types';
import { useCart } from '../context/CartContext';
import { PurchaseModeBadge } from '../components/common/PurchaseModeBadge';
import { ShoppingBag, ArrowRight, ShieldCheck, Truck, Sparkles, Check } from 'lucide-react';

export const ProductDetail: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [added, setAdded] = useState(false);
  const [cartError, setCartError] = useState('');
  const { addToCart } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const res = await api.get(`/products/${slug}/`);
        setProduct(res.data);
        if (res.data.variants && res.data.variants.length > 0) {
          setSelectedVariant(res.data.variants[0]);
        }
      } catch (err) {
        console.error('Error fetching product', err);
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
  }, [slug]);

  if (loading) {
    return <div className="h-96 flex items-center justify-center text-xs text-[#B9AD9D]">Loading architectural piece...</div>;
  }

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="font-serif text-2xl text-[#F8F4EE]">Piece Not Found</h2>
        <Link to="/shop" className="text-xs uppercase tracking-wider text-[#DCC7A1] font-semibold underline">
          Return to Collection
        </Link>
      </div>
    );
  }

  const activePrice = selectedVariant?.final_price ?? product.base_price;
  const formattedPrice = activePrice
    ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
        Number(activePrice)
      )
    : null;

  const handleAddToCart = async () => {
    if (product.purchase_mode === 'request_quote') return;
    setCartError('');
    try {
      await addToCart(product.id, quantity, selectedVariant?.id);
      setAdded(true);
      setTimeout(() => setAdded(false), 2500);
    } catch (err: any) {
      setCartError(err.response?.data?.error || 'Could not add item to bag. Please ensure the backend server is running.');
    }
  };

  const handleBuyNow = async () => {
    if (product.purchase_mode === 'request_quote') return;
    setCartError('');
    try {
      await addToCart(product.id, quantity, selectedVariant?.id);
      navigate('/checkout');
    } catch (err: any) {
      setCartError(err.response?.data?.error || 'Could not initiate checkout. Please ensure the backend server is running.');
    }
  };

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Breadcrumb */}
        <nav className="text-xs text-[#B9AD9D] flex items-center gap-2">
          <Link to="/" className="hover:text-[#E7D5B5]">Home</Link>
          <span>/</span>
          <Link to="/shop" className="hover:text-[#E7D5B5]">Collection</Link>
          <span>/</span>
          <Link to={`/shop?category=${product.category?.slug}`} className="hover:text-[#E7D5B5]">{product.category?.name}</Link>
          <span>/</span>
          <span className="text-[#F8F4EE] font-medium">{product.title}</span>
        </nav>

        {/* Product Details Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
          {/* Gallery Column */}
          <div className="space-y-4">
            <div className="aspect-[4/5] bg-[#1C1916] rounded-sm overflow-hidden border border-[#3B3027]">
              <img
                src={product.primary_image || '/images/placeholder-mirror.svg'}
                alt={product.title}
                className="w-full h-full object-cover"
              />
            </div>
            {product.images && product.images.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {product.images.map((img) => (
                  <div key={img.id} className="aspect-square bg-[#1C1916] border border-[#3B3027] rounded-sm overflow-hidden">
                    <img src={img.url} alt={img.alt_text} className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Meta & Purchasing Actions */}
          <div className="space-y-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-widest text-[#B9AD9D] font-mono">{product.sku}</span>
                <PurchaseModeBadge mode={product.purchase_mode} />
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE] mt-2 font-normal leading-tight">
                {product.title}
              </h1>
              <p className="text-xs text-[#DCC7A1] mt-1 font-medium">{product.category?.name}</p>
            </div>

            {/* Price Banner */}
            <div className="py-4 border-y border-[#3B3027]">
              {formattedPrice ? (
                <div className="space-y-1">
                  <span className="text-3xl font-serif font-semibold text-[#F8F4EE]">{formattedPrice}</span>
                  <span className="text-xs text-[#B9AD9D] block">Includes 18% GST • Insured wooden crate transit across India</span>
                </div>
              ) : (
                <div className="space-y-1">
                  <span className="text-xl font-serif font-medium text-[#DCC7A1]">Price on Custom Specification</span>
                  <span className="text-xs text-[#B9AD9D] block">Turnkey architectural fabrication based on client room dimensions and drawings.</span>
                </div>
              )}
            </div>

            <p className="text-sm text-[#B9AD9D] leading-relaxed font-light">
              {product.description}
            </p>

            {/* Variants */}
            {product.variants && product.variants.length > 0 && (
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-wider font-semibold text-[#F8F4EE] block">
                  Select Dimension / Profile
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {product.variants.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => setSelectedVariant(v)}
                      className={`p-3 text-left border rounded-sm text-xs transition-all ${
                        selectedVariant?.id === v.id
                          ? 'border-[#DCC7A1] bg-[#1C1916] text-[#F8F4EE] font-semibold'
                          : 'border-[#3B3027] bg-[#11100E] text-[#B9AD9D] hover:border-[#6F4E37]'
                      }`}
                    >
                      <div>{v.variant_name}</div>
                      {v.final_price && (
                        <div className="text-[#DCC7A1] mt-0.5">
                          {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(v.final_price)}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Dynamic Buttons */}
            <div className="space-y-3 pt-4">
              {cartError && (
                <div className="p-3 bg-red-950/40 border border-red-800 rounded text-xs text-red-300">
                  {cartError}
                </div>
              )}
              {product.purchase_mode === 'buy_now' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center border border-[#3B3027] bg-[#1C1916] rounded-sm">
                      <button
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        className="px-3 py-2 text-xs text-[#B9AD9D] hover:text-[#F8F4EE]"
                      >
                        -
                      </button>
                      <span className="px-4 py-2 text-xs font-semibold text-[#F8F4EE]">{quantity}</span>
                      <button
                        onClick={() => setQuantity(quantity + 1)}
                        className="px-3 py-2 text-xs text-[#B9AD9D] hover:text-[#F8F4EE]"
                      >
                        +
                      </button>
                    </div>
                    <button
                      onClick={handleAddToCart}
                      className="flex-grow py-3 px-6 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold hover:bg-[#E7D5B5] transition-colors rounded-sm flex items-center justify-center gap-2"
                    >
                      {added ? <Check className="w-4 h-4 text-[#11100E]" /> : <ShoppingBag className="w-4 h-4" />}
                      <span>{added ? 'Added to Cart' : 'Add to Cart'}</span>
                    </button>
                  </div>
                  <button
                    onClick={handleBuyNow}
                    className="w-full py-3 px-6 bg-transparent text-[#DCC7A1] border border-[#DCC7A1] text-xs uppercase tracking-widest font-semibold hover:bg-[#DCC7A1] hover:text-[#11100E] transition-colors rounded-sm"
                  >
                    Buy Now Instantly
                  </button>
                </div>
              )}

              {product.purchase_mode === 'request_quote' && (
                <div className="space-y-2">
                  <Link
                    to={`/custom-quote?product=${product.id}&category=${product.category?.id}`}
                    className="w-full py-4 px-6 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold hover:bg-[#E7D5B5] transition-colors rounded-sm flex items-center justify-center gap-2"
                  >
                    <span>Request Custom Architectural Quote</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <p className="text-[11px] text-[#B9AD9D] text-center">
                    Includes CAD blueprint verification and Ahmedabad turnkey manufacturing.
                  </p>
                </div>
              )}

              {product.purchase_mode === 'hybrid' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center border border-[#3B3027] bg-[#1C1916] rounded-sm">
                      <button onClick={() => setQuantity(Math.max(1, quantity - 1))} className="px-3 py-2 text-xs text-[#B9AD9D]">-</button>
                      <span className="px-4 py-2 text-xs font-semibold text-[#F8F4EE]">{quantity}</span>
                      <button onClick={() => setQuantity(quantity + 1)} className="px-3 py-2 text-xs text-[#B9AD9D]">+</button>
                    </div>
                    <button
                      onClick={handleAddToCart}
                      className="flex-grow py-3 px-6 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold hover:bg-[#E7D5B5] transition-colors rounded-sm flex items-center justify-center gap-2"
                    >
                      {added ? <Check className="w-4 h-4 text-[#11100E]" /> : <ShoppingBag className="w-4 h-4" />}
                      <span>{added ? 'Added Standard Size' : 'Add Standard Size'}</span>
                    </button>
                  </div>

                  <div className="p-5 bg-[#1C1916] border border-[#3B3027] rounded-sm space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#DCC7A1] uppercase tracking-wider">
                      <Sparkles className="w-4 h-4" />
                      <span>Require Custom Sizing or Finishes?</span>
                    </div>
                    <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                      We engineer this piece to exact room dimensions, tinted mirror glass (bronze/grey), or bespoke PVD brass finishes.
                    </p>
                    <Link
                      to={`/custom-quote?product=${product.id}&category=${product.category?.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#DCC7A1] hover:text-[#E7D5B5] pt-1"
                    >
                      <span>Request Custom Quote</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Quality Guarantees */}
            <div className="grid grid-cols-2 gap-4 pt-6 border-t border-[#3B3027] text-xs text-[#B9AD9D]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#DCC7A1]" />
                <span>15 Years Experience</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#DCC7A1]" />
                <span>Reinforced Timber Crate Delivery</span>
              </div>
            </div>
          </div>
        </div>

        {/* Specifications */}
        {product.specifications && product.specifications.length > 0 && (
          <div className="border-t border-[#3B3027] pt-12 space-y-6">
            <h2 className="font-serif text-2xl text-[#F8F4EE]">Technical Specifications</h2>
            <div className="border border-[#3B3027] rounded-sm overflow-hidden bg-[#1C1916]">
              <table className="w-full text-left text-xs">
                <tbody className="divide-y divide-[#3B3027]">
                  {product.specifications.map((s, idx) => (
                    <tr key={s.id} className={idx % 2 === 0 ? 'bg-[#1C1916]' : 'bg-[#11100E]'}>
                      <td className="py-3.5 px-6 font-semibold text-[#DCC7A1] w-1/3">{s.key}</td>
                      <td className="py-3.5 px-6 text-[#B9AD9D]">{s.value} {s.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
