import { useMemo } from 'react';
import { CheckCircle2, MapPin } from 'lucide-react';
import type { Product, Seller } from '../types/marketplace';

interface SellersDirectoryViewProps {
  sellers: Seller[];
  products: Product[];
  onOpenSellerRegister: () => void;
  onBrowseShop: () => void;
}

export function SellersDirectoryView({
  sellers,
  products,
  onOpenSellerRegister,
  onBrowseShop,
}: SellersDirectoryViewProps) {
  const approvedSellers = useMemo(() => sellers.filter((s) => s.status === 'approved'), [sellers]);
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      if (p.status === 'active') {
        map.set(p.sellerId, (map.get(p.sellerId) || 0) + 1);
      }
    }
    return map;
  }, [products]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-3xl font-semibold text-slate-900">Verified Indian Sellers</h1>
          <p className="text-sm text-slate-600 mt-1">
            Independent workshops, studios, and small businesses verified through administrator review.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSellerRegister}
          className="px-5 py-2.5 text-sm font-medium bg-blue-900 text-white rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Register Your Business
        </button>
      </div>

      {approvedSellers.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <h2 className="font-display text-xl font-semibold text-slate-900">No verified sellers published yet</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Apply in Seller Hub to list your business on MarketHub, or initialize the starter catalog from the Admin Console.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {approvedSellers.map((seller) => (
            <article key={seller.id} className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">{seller.category}</p>
                    <h2 className="font-display text-xl font-semibold text-slate-900 mt-0.5">{seller.businessName}</h2>
                  </div>
                  {seller.gstVerified && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>GST Verified</span>
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{seller.tagline}</p>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{seller.city}, {seller.state}</span>
                </span>
                <button
                  type="button"
                  onClick={onBrowseShop}
                  className="font-medium text-blue-900 hover:underline tabular-nums cursor-pointer"
                >
                  {counts.get(seller.id) || 0} active listings
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
