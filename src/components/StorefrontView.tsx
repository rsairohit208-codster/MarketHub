import { useMemo, useState } from 'react';
import { ArrowRight, Heart, LogIn, LogOut, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import { HERO_BANNER_IMAGE } from '../data/seedCatalog';
import { discountPercent, formatInr } from '../lib/indianCommerce';
import { MARKETPLACE_CATEGORIES, type AppRoute, type MarketplaceCategory, type Product, type WishlistItem } from '../types/marketplace';
import { ProductVisual } from './ProductVisual';

interface StorefrontViewProps {
  products: Product[];
  loading: boolean;
  wishlist: WishlistItem[];
  userEmail: string | null;
  userName: string | null;
  isAdmin: boolean;
  isSeeded: boolean;
  seeding: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSeedCatalog: () => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onToggleWishlist: (product: Product) => void;
  onNavigate: (route: AppRoute) => void;
}

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating';

export function StorefrontView({
  products,
  loading,
  wishlist,
  userEmail,
  userName,
  isAdmin,
  isSeeded,
  seeding,
  onSignIn,
  onSignOut,
  onSeedCatalog,
  onSelectProduct,
  onQuickAdd,
  onToggleWishlist,
  onNavigate,
}: StorefrontViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | MarketplaceCategory>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [showWishlistOnly, setShowWishlistOnly] = useState(false);

  const wishlistIds = useMemo(() => new Set(wishlist.map((w) => w.productId)), [wishlist]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = products.filter((p) => p.status === 'active');

    if (showWishlistOnly) {
      list = list.filter((p) => wishlistIds.has(p.id));
    }
    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.category === selectedCategory);
    }
    if (q) {
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.sellerName.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.sellerState.toLowerCase().includes(q),
      );
    }

    const sorted = [...list];
    if (sortBy === 'price-asc') sorted.sort((a, b) => a.priceInr - b.priceInr);
    if (sortBy === 'price-desc') sorted.sort((a, b) => b.priceInr - a.priceInr);
    if (sortBy === 'rating') sorted.sort((a, b) => b.rating - a.rating);
    return sorted;
  }, [products, searchQuery, selectedCategory, sortBy, showWishlistOnly, wishlistIds]);

  const scrollToCatalog = () => {
    document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="space-y-16">
      {/* Section 1: Hero Split (items-stretch for balanced columns) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 mb-4">
                Verified Indian Sellers · INR Pricing · GST-Ready
              </p>
              <h1
                className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 leading-[1.08] mb-5"
                style={{ textWrap: 'balance' }}
              >
                Independent Indian commerce, unified in one place.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-md mb-8">
                Discover small-batch apparel, brassware, stoneware, audio hardware, and everyday goods shipped directly from verified businesses across India.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={scrollToCatalog}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium bg-blue-900 text-white rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
              >
                <span>Browse Catalog</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('seller-hub')}
                className="text-sm font-medium text-slate-700 hover:text-blue-900 underline underline-offset-4 transition-colors cursor-pointer"
              >
                Sell on MarketHub
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 min-h-[280px] sm:min-h-[380px] bg-slate-100">
            <img
              src={HERO_BANNER_IMAGE}
              alt="Curated contemporary Indian handloom textile, brushed brass lamp, stoneware teacup, and leather journal"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Full-width 4-column marketplace guarantees strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border-x border-b border-slate-200 rounded-b-xl bg-white divide-y lg:divide-y-0 lg:divide-x divide-slate-200 mt-[-1px]">
          <div className="p-5">
            <p className="text-sm font-semibold text-slate-900">GST Tax Invoices</p>
            <p className="text-xs text-slate-500 mt-1">Auto CGST/SGST or IGST with HSN codes</p>
          </div>
          <div className="p-5">
            <p className="text-sm font-semibold text-slate-900">Flexible Indian Payments</p>
            <p className="text-xs text-slate-500 mt-1">UPI, cards, net banking, and COD</p>
          </div>
          <div className="p-5">
            <p className="text-sm font-semibold text-slate-900">PIN-Code Delivery Check</p>
            <p className="text-xs text-slate-500 mt-1">Zone-based ETA across India</p>
          </div>
          <div className="p-5">
            <p className="text-sm font-semibold text-slate-900">Transparent Commission</p>
            <p className="text-xs text-slate-500 mt-1">10% flat fee on eligible seller orders</p>
          </div>
        </div>
      </section>

      {/* Section 2: Catalog Browser & Controls */}
      <section id="catalog-section" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900">
              Marketplace Catalog
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {loading
                ? 'Loading listings from Firestore…'
                : `${filteredProducts.length} active listing${filteredProducts.length === 1 ? '' : 's'} · prices shown before GST`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {userEmail ? (
              <div className="flex items-center gap-3 text-sm">
                <span className="text-slate-600 truncate max-w-[200px]">
                  {userName || userEmail}
                  {isAdmin ? ' · Admin' : ''}
                </span>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign in with Google</span>
              </button>
            )}
          </div>
        </div>

        {/* Search, Filter Tabs, Sort, Wishlist */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products, sellers, or state…"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
            {MARKETPLACE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowWishlistOnly((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                showWishlistOnly
                  ? 'bg-blue-50 border-blue-900 text-blue-900'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${showWishlistOnly ? 'fill-blue-900 text-blue-900' : ''}`} />
              <span className="tabular-nums">Saved ({wishlist.length})</span>
            </button>

            <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-700">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort products"
                className="bg-transparent focus:outline-none text-xs font-medium cursor-pointer"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Highest Rated</option>
              </select>
            </label>
          </div>
        </div>

        {/* Loading skeleton */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-slate-200" />
                <div className="p-5 space-y-3">
                  <div className="h-3 bg-slate-200 rounded w-1/3" />
                  <div className="h-5 bg-slate-200 rounded w-3/4" />
                  <div className="h-4 bg-slate-200 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
            <h3 className="font-display text-xl font-semibold text-slate-900">
              {products.length === 0
                ? 'The catalog is ready for its first listings'
                : showWishlistOnly
                  ? 'No saved products match your filter'
                  : 'No listings match your search'}
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {products.length === 0
                ? isAdmin
                  ? 'Initialize the starter catalog with verified Indian sellers and products in one click, or register sellers directly in Admin.'
                  : 'Sign in as the marketplace administrator to initialize the starter catalog, or register your business in Seller Hub.'
                : 'Try clearing the search query or switching back to all categories.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {products.length === 0 && isAdmin && !isSeeded && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={onSeedCatalog}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-blue-900 text-white rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{seeding ? 'Initializing Catalog…' : 'Initialize Demo Catalog'}</span>
                </button>
              )}
              {products.length === 0 && !userEmail && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-5 py-2.5 text-sm font-medium bg-blue-900 text-white rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
                >
                  Sign in with Google
                </button>
              )}
              {(searchQuery || selectedCategory !== 'all' || showWishlistOnly) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('all');
                    setShowWishlistOnly(false);
                  }}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => {
              const saved = wishlistIds.has(product.id);
              const off = discountPercent(product.priceInr, product.mrpInr);
              return (
                <article
                  key={product.id}
                  className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-sm"
                >
                  <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="w-full h-full block cursor-pointer text-left"
                      aria-label={`View details for ${product.title}`}
                    >
                      <ProductVisual
                        src={product.imageUrl}
                        alt={product.title}
                        category={product.category}
                        accentTone={product.accentTone}
                        className="transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(product)}
                      aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
                      className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 border border-slate-200 flex items-center justify-center hover:bg-white transition-colors cursor-pointer"
                    >
                      <Heart
                        className={`w-4 h-4 ${saved ? 'fill-red-600 text-red-600' : 'text-slate-600'}`}
                        strokeWidth={1.8}
                      />
                    </button>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500 truncate">
                        {product.sellerName} · {product.sellerState} · GST {product.gstRate}%
                      </p>
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="text-left mt-1.5 cursor-pointer"
                      >
                        <h3 className="font-display text-base font-semibold text-slate-900 leading-snug group-hover:text-blue-900 transition-colors line-clamp-2">
                          {product.title}
                        </h3>
                      </button>
                    </div>

                    <div className="flex items-end justify-between gap-3 pt-2 border-t border-slate-100">
                      <div>
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                            {formatInr(product.priceInr)}
                          </span>
                          {off > 0 && (
                            <span className="font-mono text-xs text-slate-400 line-through tabular-nums">
                              {formatInr(product.mrpInr)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                          {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                          {off > 0 ? ` · ${off}% off MRP` : ''}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={product.stock <= 0}
                        onClick={() => onQuickAdd(product)}
                        className="px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-blue-900 disabled:bg-slate-200 disabled:text-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Add to Bag
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: How MarketHub works for Indian businesses */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
        <div className="border-t border-slate-200 pt-12 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <p className="font-mono text-xs text-slate-500 mb-2">01. For Customers</p>
            <h3 className="font-display text-lg font-semibold text-slate-900 mb-2">
              One checkout, multiple makers
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Add items from different Indian states in a single bag, see automatic CGST/SGST or IGST tax splits, pay via UPI/card/net banking or COD, and print GST invoices anytime.
            </p>
          </div>
          <div>
            <p className="font-mono text-xs text-slate-500 mb-2">02. For Sellers</p>
            <h3 className="font-display text-lg font-semibold text-slate-900 mb-2">
              Direct store without overhead
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Submit your GSTIN and PAN once, publish listings with HSN codes and live stock, ship sub-orders with courier tracking, and request payouts net of the marketplace commission.
            </p>
          </div>
          <div>
            <p className="font-mono text-xs text-slate-500 mb-2">03. For Administrators</p>
            <h3 className="font-display text-lg font-semibold text-slate-900 mb-2">
              Centralized compliance & payouts
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Review seller applications, configure commission percentages and free shipping thresholds, oversee returns and refunds, and settle verified seller payouts cleanly.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
