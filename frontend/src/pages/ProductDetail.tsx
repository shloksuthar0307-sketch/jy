import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { Product, ProductVariant } from '../types';
import { useCart } from '../context/CartContext';
import { PurchaseModeBadge } from '../components/common/PurchaseModeBadge';
import {
  TextureCard,
  RevealSection,
  LuxuryButton,
  LuxuryLinkButton,
  LuxuryTabs,
} from '../components/cult';
import { ShoppingBag, ArrowRight, ShieldCheck, Truck, Sparkles, Check, Layers, Ruler } from 'lucide-react';

export const ProductDetail: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [activeImage, setActiveImage] = useState<string>('');
  const [detailTab, setDetailTab] = useState<'specs' | 'craft'>('specs');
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
        setActiveImage(res.data.primary_image || '/images/placeholder-mirror.svg');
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
    return (
      <div className="bg-[#11100E] min-h-screen py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div className="aspect-[4/5] bg-[#1C1916] border border-[#3B3027] rounded-sm animate-pulse" />
          <div className="space-y-6">
            <div className="h-10 w-3/4 bg-[#1C1916] rounded-sm animate-pulse" />
            <div className="h-24 w-full bg-[#1C1916] rounded-sm animate-pulse" />
            <div className="h-40 w-full bg-[#1C1916] rounded-sm animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="bg-[#11100E] min-h-[70vh] flex items-center justify-center px-4">
        <TextureCard className="p-12 text-center space-y-5 max-w-md w-full">
          <h2 className="font-serif text-3xl text-[#F8F4EE]">Piece Not Found</h2>
          <p className="text-xs text-[#B9AD9D] font-light">
            The requested architectural piece is unavailable or has moved within our catalogue.
          </p>
          <LuxuryLinkButton to="/shop" variant="primary" size="sm">
            Return to Collection
          </LuxuryLinkButton>
        </TextureCard>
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
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-12 sm:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
        {/* Breadcrumb */}
        <nav className="text-xs text-[#B9AD9D] flex flex-wrap items-center gap-2 tracking-wide">
          <Link to="/" className="hover:text-[#E7D5B5] transition-colors">Home</Link>
          <span className="text-[#6F4E37]">/</span>
          <Link to="/shop" className="hover:text-[#E7D5B5] transition-colors">Collection</Link>
          <span className="text-[#6F4E37]">/</span>
          <Link to={`/shop?category=${product.category?.slug}`} className="hover:text-[#E7D5B5] transition-colors">
            {product.category?.name}
          </Link>
          <span className="text-[#6F4E37]">/</span>
          <span className="text-[#F8F4EE] font-medium">{product.title}</span>
        </nav>

        {/* Split-Screen Luxury Gallery & Sticky Specification Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Gallery Column */}
          <RevealSection className="lg:col-span-7 space-y-4">
            <TextureCard className="aspect-[4/5] bg-[#1C1916]">
              <img
                src={activeImage || product.primary_image || '/images/placeholder-mirror.svg'}
                alt={product.title}
                className="w-full h-full object-cover transition-opacity duration-500"
              />
            </TextureCard>
            {product.images && product.images.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {product.images.map((img) => {
                  const isCurrent = (activeImage || product.primary_image) === img.url;
                  return (
                    <button
                      type="button"
                      key={img.id}
                      onClick={() => setActiveImage(img.url)}
                      className={`aspect-square bg-[#1C1916] border rounded-sm overflow-hidden transition-all duration-300 ${
                        isCurrent ? 'border-[#DCC7A1]' : 'border-[#3B3027] hover:border-[#6F4E37]'
                      }`}
                    >
                      <img src={img.url} alt={img.alt_text} className="w-full h-full object-cover" />
                    </button>
                  );
                })}
              </div>
            )}
          </RevealSection>

          {/* Sticky Architectural Specification & Purchase Panel */}
          <RevealSection delay={0.1} className="lg:col-span-5 lg:sticky lg:top-32">
            <TextureCard className="p-6 sm:p-8 space-y-6">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] uppercase tracking-[0.2em] text-[#B9AD9D] font-mono">
                    {product.sku}
                  </span>
                  <PurchaseModeBadge mode={product.purchase_mode} />
                </div>
                <h1 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE] font-normal leading-tight">
                  {product.title}
                </h1>
                <p className="text-xs uppercase tracking-[0.2em] text-[#DCC7A1] font-medium">
                  {product.category?.name}
                </p>
              </div>

              {/* Price Banner */}
              <div className="py-5 border-y border-[#3B3027]">
                {formattedPrice ? (
                  <div className="space-y-1">
                    <span className="text-3xl font-serif font-normal text-[#F8F4EE]">{formattedPrice}</span>
                    <span className="text-xs text-[#B9AD9D] font-light block">
                      Includes 18% GST • Insured reinforced timber crate transit across India
                    </span>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <span className="text-2xl font-serif font-normal text-[#DCC7A1]">
                      Price on Custom Specification
                    </span>
                    <span className="text-xs text-[#B9AD9D] font-light block">
                      Turnkey architectural fabrication based on room dimensions and drawings.
                    </span>
                  </div>
                )}
              </div>

              <p className="text-xs sm:text-sm text-[#B9AD9D] leading-relaxed font-light">
                {product.description}
              </p>

              {/* Variants */}
              {product.variants && product.variants.length > 0 && (
                <div className="space-y-2.5">
                  <label className="text-[11px] uppercase tracking-[0.18em] font-medium text-[#F8F4EE] block">
                    Select Dimension / Profile
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {product.variants.map((v) => (
                      <button
                        key={v.id}
                        onClick={() => setSelectedVariant(v)}
                        className={`p-3.5 text-left border rounded-sm text-xs transition-all duration-300 ${
                          selectedVariant?.id === v.id
                            ? 'border-[#DCC7A1] bg-[#11100E] text-[#F8F4EE] font-medium'
                            : 'border-[#3B3027] bg-[#11100E]/60 text-[#B9AD9D] hover:border-[#6F4E37]'
                        }`}
                      >
                        <div>{v.variant_name}</div>
                        {v.final_price && (
                          <div className="text-[#DCC7A1] mt-1 font-mono text-[11px]">
                            {new Intl.NumberFormat('en-IN', {
                              style: 'currency',
                              currency: 'INR',
                              maximumFractionDigits: 0,
                            }).format(v.final_price)}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Dynamic Purchase / Quote Actions */}
              <div className="space-y-3 pt-2">
                {cartError && (
                  <div className="p-3 bg-[#6F4E37]/25 border border-[#6F4E37] rounded-sm text-xs text-[#F8F4EE]">
                    {cartError}
                  </div>
                )}

                {product.purchase_mode === 'buy_now' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center border border-[#3B3027] bg-[#11100E] rounded-sm">
                        <button
                          onClick={() => setQuantity(Math.max(1, quantity - 1))}
                          className="px-3.5 py-2.5 text-xs text-[#B9AD9D] hover:text-[#F8F4EE]"
                        >
                          -
                        </button>
                        <span className="px-4 py-2.5 text-xs font-medium text-[#F8F4EE]">{quantity}</span>
                        <button
                          onClick={() => setQuantity(quantity + 1)}
                          className="px-3.5 py-2.5 text-xs text-[#B9AD9D] hover:text-[#F8F4EE]"
                        >
                          +
                        </button>
                      </div>
                      <LuxuryButton
                        variant="primary"
                        size="md"
                        onClick={handleAddToCart}
                        className="flex-grow"
                      >
                        {added ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                        <span>{added ? 'Added to Bag' : 'Add to Bag'}</span>
                      </LuxuryButton>
                    </div>
                    <LuxuryButton
                      variant="secondary"
                      size="md"
                      onClick={handleBuyNow}
                      className="w-full"
                    >
                      Buy Now Instantly
                    </LuxuryButton>
                  </div>
                )}

                {product.purchase_mode === 'request_quote' && (
                  <div className="space-y-3">
                    <LuxuryLinkButton
                      to={`/custom-quote?product=${product.id}&category=${product.category?.id}`}
                      variant="primary"
                      size="lg"
                      className="w-full"
                    >
                      <span>Request Custom Architectural Quote</span>
                      <ArrowRight className="w-4 h-4" />
                    </LuxuryLinkButton>
                    <p className="text-[11px] text-[#B9AD9D] text-center font-light">
                      Includes CAD blueprint verification and Ahmedabad turnkey manufacturing.
                    </p>
                  </div>
                )}

                {product.purchase_mode === 'hybrid' && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center border border-[#3B3027] bg-[#11100E] rounded-sm">
                        <button
                          onClick={() => setQuantity(Math.max(1, quantity - 1))}
                          className="px-3.5 py-2.5 text-xs text-[#B9AD9D] hover:text-[#F8F4EE]"
                        >
                          -
                        </button>
                        <span className="px-4 py-2.5 text-xs font-medium text-[#F8F4EE]">{quantity}</span>
                        <button
                          onClick={() => setQuantity(quantity + 1)}
                          className="px-3.5 py-2.5 text-xs text-[#B9AD9D] hover:text-[#F8F4EE]"
                        >
                          +
                        </button>
                      </div>
                      <LuxuryButton
                        variant="primary"
                        size="md"
                        onClick={handleAddToCart}
                        className="flex-grow"
                      >
                        {added ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                        <span>{added ? 'Added Standard Size' : 'Add Standard Size'}</span>
                      </LuxuryButton>
                    </div>

                    <div className="p-5 bg-[#11100E] border border-[#3B3027] rounded-sm space-y-2.5">
                      <div className="flex items-center gap-2 text-[11px] font-medium text-[#DCC7A1] uppercase tracking-[0.18em]">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Require Custom Sizing or Finishes?</span>
                      </div>
                      <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                        We engineer this piece to exact room dimensions, bronze or grey tinted glass, and bespoke PVD brass finishes.
                      </p>
                      <Link
                        to={`/custom-quote?product=${product.id}&category=${product.category?.id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.18em] text-[#DCC7A1] hover:text-[#E7D5B5] pt-1"
                      >
                        <span>Request Custom Quote</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* Quality Guarantees */}
              <div className="grid grid-cols-2 gap-4 pt-5 border-t border-[#3B3027] text-xs text-[#B9AD9D]">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                  <span>15 Years Experience</span>
                </div>
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                  <span>Timber Crate Transit</span>
                </div>
              </div>
            </TextureCard>
          </RevealSection>
        </div>

        {/* Specifications & Craftsmanship Tabs */}
        <RevealSection className="border-t border-[#3B3027] pt-12 space-y-6">
          <LuxuryTabs
            layoutId="product-detail-tabs"
            activeId={detailTab}
            onChange={(id) => setDetailTab(id as 'specs' | 'craft')}
            items={[
              {
                id: 'specs',
                label: 'Technical Specifications',
                count: product.specifications?.length || 0,
                icon: <Ruler className="w-4 h-4" />,
              },
              {
                id: 'craft',
                label: 'Materials & Transit Standards',
                icon: <Layers className="w-4 h-4" />,
              },
            ]}
          />

          {detailTab === 'specs' ? (
            product.specifications && product.specifications.length > 0 ? (
              <TextureCard className="overflow-hidden">
                <table className="w-full text-left text-xs">
                  <tbody className="divide-y divide-[#3B3027]">
                    {product.specifications.map((s, idx) => (
                      <tr key={s.id} className={idx % 2 === 0 ? 'bg-[#1C1916]' : 'bg-[#11100E]'}>
                        <td className="py-4 px-6 font-medium text-[#DCC7A1] w-1/3 uppercase tracking-wider text-[11px]">
                          {s.key}
                        </td>
                        <td className="py-4 px-6 text-[#F8F4EE] font-light">
                          {s.value} {s.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TextureCard>
            ) : (
              <TextureCard className="p-8 text-xs text-[#B9AD9D]">
                Full technical drawings and dimensional specifications are issued upon project quotation or order confirmation.
              </TextureCard>
            )
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <TextureCard className="p-6 space-y-2">
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#DCC7A1]">Optical Clarity</span>
                <h3 className="font-serif text-lg text-[#F8F4EE]">5mm Copper-Free Glass</h3>
                <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                  Zero green-edge distortion with multi-tier sealed silver backing built for humid spa and vanity zones.
                </p>
              </TextureCard>
              <TextureCard className="p-6 space-y-2">
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#DCC7A1]">Architectural Finishes</span>
                <h3 className="font-serif text-lg text-[#F8F4EE]">Vacuum PVD Metallurgy</h3>
                <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                  Solid brass and aerospace aluminum extrusions finished with molecular-bonded PVD titanium coatings.
                </p>
              </TextureCard>
              <TextureCard className="p-6 space-y-2">
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#DCC7A1]">Insured Logistics</span>
                <h3 className="font-serif text-lg text-[#F8F4EE]">Reinforced Timber Crating</h3>
                <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                  Custom-bolted ISPM-15 timber crates with EPE shock buffers and 48-hour transit replacement assurance.
                </p>
              </TextureCard>
            </div>
          )}
        </RevealSection>
      </div>
    </div>
  );
};
