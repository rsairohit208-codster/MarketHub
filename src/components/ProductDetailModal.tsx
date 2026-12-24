import { useState } from 'react';
import { Heart, MapPin, Minus, Plus, X } from 'lucide-react';
import { discountPercent, formatInr } from '../lib/indianCommerce';
import { PINCODE_REGEX, type Product } from '../types/marketplace';
import { ProductVisual } from './ProductVisual';

interface ProductDetailModalProps {
  product: Product | null;
  isSaved: boolean;
  onClose: () => void;
  onAddToBag: (product: Product, quantity: number) => void;
  onBuyNow: (product: Product, quantity: number) => void;
  onToggleWishlist: (product: Product) => void;
}

interface PinResult {
  serviceable: boolean;
  pincode: string;
  region: string;
  cityHint: string | null;
  etaDays: string;
  codAvailable: boolean;
}

export function ProductDetailModal({
  product,
  isSaved,
  onClose,
  onAddToBag,
  onBuyNow,
  onToggleWishlist,
}: ProductDetailModalProps) {
  const [qty, setQty] = useState(1);
  const [pin, setPin] = useState('');
  const [pinLoading, setPinLoading] = useState(false);
  const [pinError, setPinError] = useState('');
  const [pinResult, setPinResult] = useState<PinResult | null>(null);

  if (!product) return null;

  const off = discountPercent(product.priceInr, product.mrpInr);
  const gstAmount = Math.round(((product.priceInr * product.gstRate) / 100) * 100) / 100;

  const checkPin = async () => {
    setPinError('');
    setPinResult(null);
    const cleaned = pin.trim();
    if (!PINCODE_REGEX.test(cleaned)) {
      setPinError('Enter a valid 6-digit Indian PIN code.');
      return;
    }
    setPinLoading(true);
    try {
      const res = await fetch(`/api/pincode/${encodeURIComponent(cleaned)}`);
      const data = await res.json();
      if (!res.ok) {
        setPinError(data.error || 'Could not check PIN code.');
      } else {
        setPinResult(data as PinResult);
      }
    } catch {
      setPinError('Unable to reach delivery service right now.');
    } finally {
      setPinLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={product.title}>
      <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] overflow-y-auto grid grid-cols-1 md:grid-cols-12">
        <div className="md:col-span-6 bg-slate-100 min-h-[280px] relative">
          <ProductVisual
            src={product.imageUrl}
            alt={product.title}
            category={product.category}
            accentTone={product.accentTone}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="md:hidden absolute top-3 right-3 w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center"
          >
            <X className="w-4 h-4 text-slate-700" />
          </button>
        </div>

        <div className="md:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">
                  {product.sellerName} · {product.sellerState} · {product.category}
                </p>
                <h2 className="font-display text-2xl font-semibold text-slate-900 mt-1 leading-snug">
                  {product.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close product details"
                className="hidden md:flex w-8 h-8 rounded-lg border border-slate-200 items-center justify-center hover:bg-slate-50 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4 text-slate-600" />
              </button>
            </div>

            <div className="border-y border-slate-100 py-3">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  {formatInr(product.priceInr)}
                </span>
                {off > 0 && (
                  <>
                    <span className="font-mono text-sm text-slate-400 line-through tabular-nums">
                      {formatInr(product.mrpInr)}
                    </span>
                    <span className="text-xs font-medium text-emerald-700">{off}% off</span>
                  </>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                + {product.gstRate}% GST ({formatInr(gstAmount, true)}) · HSN {product.hsnCode} · SKU {product.sku}
              </p>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">{product.description}</p>

            {/* PIN code serviceability */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                <MapPin className="w-3.5 h-3.5 text-slate-500" />
                <span>Check Indian PIN code delivery & COD</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="e.g. 560001"
                  className="flex-1 px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
                />
                <button
                  type="button"
                  disabled={pinLoading}
                  onClick={checkPin}
                  className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-blue-900 disabled:opacity-60 cursor-pointer"
                >
                  {pinLoading ? 'Checking…' : 'Check'}
                </button>
              </div>
              {pinError && <p className="text-xs text-red-700">{pinError}</p>}
              {pinResult && (
                <p className="text-xs text-slate-700">
                  {pinResult.cityHint ? `${pinResult.cityHint} · ` : ''}
                  {pinResult.region} · Est. {pinResult.etaDays} ·{' '}
                  <span className={pinResult.codAvailable ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                    {pinResult.codAvailable ? 'COD available' : 'Prepaid only'}
                  </span>
                </p>
              )}
            </div>
          </div>

          {/* Purchase actions */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>Quantity</span>
              <span className="tabular-nums">{product.stock} available</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-slate-300 rounded-lg">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-2.5 hover:bg-slate-50 cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-mono tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                  className="p-2.5 hover:bg-slate-50 cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() => {
                  onAddToBag(product, qty);
                  onClose();
                }}
                className="flex-1 py-2.5 px-4 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 cursor-pointer"
              >
                Add to Bag
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(product)}
                aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
                className="p-2.5 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <Heart className={`w-4 h-4 ${isSaved ? 'fill-red-600 text-red-600' : 'text-slate-600'}`} />
              </button>
            </div>

            <button
              type="button"
              disabled={product.stock <= 0}
              onClick={() => {
                onBuyNow(product, qty);
                onClose();
              }}
              className="w-full py-2.5 text-sm font-medium bg-blue-900 text-white rounded-lg hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-500 cursor-pointer"
            >
              Buy Now with GST Invoice
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
