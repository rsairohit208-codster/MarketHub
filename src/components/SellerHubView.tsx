import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Plus, Trash2 } from 'lucide-react';
import {
  INDIAN_STATES,
  formatInr,
  formatTimestamp,
  fulfillmentStatusMeta,
  payoutStatusMeta,
  sellerStatusMeta,
} from '../lib/indianCommerce';
import {
  GSTIN_REGEX,
  MARKETPLACE_CATEGORIES,
  PAN_REGEX,
  PHONE_REGEX,
  PINCODE_REGEX,
  type FulfillmentStatus,
  type MarketplaceCategory,
  type OrderItem,
  type PayoutRecord,
  type Product,
  type Seller,
} from '../types/marketplace';

export interface SellerRegistrationInput {
  businessName: string;
  tagline: string;
  city: string;
  state: string;
  pincode: string;
  category: MarketplaceCategory;
  email: string;
  phone: string;
  gstin: string;
  pan: string;
  upiId: string;
  bankAccountLast4: string;
  businessAddress: string;
}

export interface ProductCreateInput {
  title: string;
  description: string;
  category: MarketplaceCategory;
  priceInr: number;
  mrpInr: number;
  gstRate: number;
  hsnCode: string;
  stock: number;
  sku: string;
  imageUrl: string;
  accentTone: string;
  status: 'active' | 'draft' | 'paused';
}

interface SellerHubViewProps {
  userEmail: string | null;
  mySeller: Seller | null;
  myProducts: Product[];
  myOrderItems: OrderItem[];
  myPayouts: PayoutRecord[];
  onSignIn: () => void;
  onRegisterSeller: (input: SellerRegistrationInput) => Promise<void>;
  onCreateProduct: (input: ProductCreateInput) => Promise<void>;
  onUpdateProductStock: (product: Product, nextStock: number) => Promise<void>;
  onToggleProductStatus: (product: Product) => Promise<void>;
  onDeleteProduct: (product: Product) => Promise<void>;
  onUpdateFulfillment: (
    item: OrderItem,
    nextStatus: FulfillmentStatus,
    courier: string,
    trackingId: string,
  ) => Promise<void>;
  onRequestPayout: (amountInr: number, destinationMasked: string) => Promise<void>;
}

const IMAGE_PRESETS = [
  { label: 'No photo (Typographic studio card)', url: '' },
  { label: 'Indigo Handloom Kurta', url: '/src/assets/images/prod_handloom_kurta_1798124642667.jpg' },
  { label: 'Brushed Brass Diya Lamp', url: '/src/assets/images/prod_brass_lamp_1798124642587.jpg' },
  { label: 'Stoneware Kulhad Tea Set', url: '/src/assets/images/prod_ceramic_teaset_1798124643891.jpg' },
  { label: 'Wireless Studio Headphones', url: '/src/assets/images/prod_wireless_audio_1798124643951.jpg' },
  { label: 'Full-Grain Leather Satchel', url: '/src/assets/images/prod_leather_bag_1798124642306.jpg' },
];

export function SellerHubView({
  userEmail,
  mySeller,
  myProducts,
  myOrderItems,
  myPayouts,
  onSignIn,
  onRegisterSeller,
  onCreateProduct,
  onUpdateProductStock,
  onToggleProductStatus,
  onDeleteProduct,
  onUpdateFulfillment,
  onRequestPayout,
}: SellerHubViewProps) {
  const [tab, setTab] = useState<'overview' | 'listings' | 'orders' | 'payouts'>('overview');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [reg, setReg] = useState<SellerRegistrationInput>({
    businessName: '',
    tagline: '',
    city: 'Jaipur',
    state: 'Rajasthan',
    pincode: '302001',
    category: 'Apparel & Handloom',
    email: userEmail || '',
    phone: '',
    gstin: '',
    pan: '',
    upiId: '',
    bankAccountLast4: '',
    businessAddress: '',
  });

  const [newProd, setNewProd] = useState<ProductCreateInput>({
    title: '',
    description: '',
    category: mySeller?.category || 'Apparel & Handloom',
    priceInr: 1490,
    mrpInr: 1990,
    gstRate: 12,
    hsnCode: '620520',
    stock: 20,
    sku: '',
    imageUrl: '',
    accentTone: 'indigo',
    status: 'active',
  });

  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutDest, setPayoutDest] = useState('');
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, { courier: string; trackingId: string }>>({});

  const metrics = useMemo(() => {
    const validItems = myOrderItems.filter((i) => i.fulfillmentStatus !== 'cancelled' && i.fulfillmentStatus !== 'refunded');
    const grossSales = validItems.reduce((s, i) => s + i.subtotalInr, 0);
    const totalCommission = validItems.reduce((s, i) => s + i.commissionInr, 0);
    const netEarned = validItems.reduce((s, i) => s + i.sellerNetInr, 0);
    const withdrawnOrPending = myPayouts
      .filter((p) => p.status !== 'rejected')
      .reduce((s, p) => s + p.amountInr, 0);
    const availableBalance = Math.max(0, Math.round((netEarned - withdrawnOrPending) * 100) / 100);
    return { grossSales, totalCommission, netEarned, availableBalance, activeOrders: validItems.length };
  }, [myOrderItems, myPayouts]);

  const chartData = useMemo(() => {
    const byStatus: Record<string, number> = {};
    for (const item of myOrderItems) {
      byStatus[item.fulfillmentStatus] = (byStatus[item.fulfillmentStatus] || 0) + item.sellerNetInr;
    }
    return Object.entries(byStatus).map(([status, value]) => ({
      status: fulfillmentStatusMeta(status as FulfillmentStatus).label,
      earnings: Math.round(value),
    }));
  }, [myOrderItems]);

  if (!userEmail) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
          <h1 className="font-display text-2xl font-semibold text-slate-900">MarketHub Seller Hub</h1>
          <p className="text-sm text-slate-600">
            Sign in with Google to register your Indian business, manage GST-compliant listings, fulfill orders, and track commission-adjusted earnings.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 text-sm font-medium bg-blue-900 text-white rounded-lg hover:bg-blue-800 cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      </div>
    );
  }

  if (!mySeller) {
    const handleRegister = async (e: React.FormEvent) => {
      e.preventDefault();
      setFormError('');
      const gst = reg.gstin.trim().toUpperCase();
      const pan = reg.pan.trim().toUpperCase();
      if (reg.businessName.trim().length < 2) {
        setFormError('Enter your registered business name.');
        return;
      }
      if (!PINCODE_REGEX.test(reg.pincode.trim())) {
        setFormError('Enter a valid 6-digit Indian PIN code.');
        return;
      }
      if (!PHONE_REGEX.test(reg.phone.trim())) {
        setFormError('Enter a valid 10-digit Indian phone number.');
        return;
      }
      if (!GSTIN_REGEX.test(gst)) {
        setFormError('Enter a valid 15-character GSTIN (e.g., 27AAPFU0939F1ZV).');
        return;
      }
      if (!PAN_REGEX.test(pan)) {
        setFormError('Enter a valid 10-character PAN (e.g., AAPFU0939F).');
        return;
      }
      if (reg.businessAddress.trim().length < 5) {
        setFormError('Enter your complete business address.');
        return;
      }

      setSubmitting(true);
      try {
        await onRegisterSeller({
          ...reg,
          businessName: reg.businessName.trim(),
          tagline: reg.tagline.trim() || 'Independent Indian business on MarketHub.',
          email: (reg.email || userEmail).trim(),
          phone: reg.phone.trim(),
          gstin: gst,
          pan,
          city: reg.city.trim(),
          pincode: reg.pincode.trim(),
          upiId: reg.upiId.trim(),
          bankAccountLast4: reg.bankAccountLast4.replace(/\D/g, '').slice(-4),
          businessAddress: reg.businessAddress.trim(),
        });
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Registration failed.');
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="font-display text-3xl font-semibold text-slate-900">Register as a MarketHub Seller</h1>
          <p className="text-sm text-slate-600 mt-1">
            Submit your GSTIN, PAN, and payout details for administrator verification. Your private compliance records are stored separately from your public storefront.
          </p>
        </div>

        <form onSubmit={handleRegister} className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-xs font-medium text-slate-700 space-y-1">
              <span>Business Name</span>
              <input
                required
                value={reg.businessName}
                onChange={(e) => setReg({ ...reg, businessName: e.target.value })}
                placeholder="e.g., Sahyadri Roasters Pvt Ltd"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
              />
            </label>
            <label className="text-xs font-medium text-slate-700 space-y-1">
              <span>Primary Category</span>
              <select
                value={reg.category}
                onChange={(e) => setReg({ ...reg, category: e.target.value as MarketplaceCategory })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-900"
              >
                {MARKETPLACE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-xs font-medium text-slate-700 space-y-1">
            <span>Storefront Tagline</span>
            <input
              value={reg.tagline}
              onChange={(e) => setReg({ ...reg, tagline: e.target.value })}
              placeholder="Short description shown on your public seller profile"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="text-xs font-medium text-slate-700 space-y-1">
              <span>City</span>
              <input
                required
                value={reg.city}
                onChange={(e) => setReg({ ...reg, city: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
              />
            </label>
            <label className="text-xs font-medium text-slate-700 space-y-1">
              <span>State</span>
              <select
                value={reg.state}
                onChange={(e) => setReg({ ...reg, state: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-900"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-slate-700 space-y-1">
              <span>PIN Code</span>
              <input
                required
                maxLength={6}
                value={reg.pincode}
                onChange={(e) => setReg({ ...reg, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
              />
            </label>
          </div>

          <div className="border-t border-slate-100 pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="text-xs font-medium text-slate-700 space-y-1">
              <span>GSTIN (15 characters)</span>
              <input
                required
                maxLength={15}
                value={reg.gstin}
                onChange={(e) => setReg({ ...reg, gstin: e.target.value.toUpperCase().slice(0, 15) })}
                placeholder="27AAPFU0939F1ZV"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
              />
            </label>
            <label className="text-xs font-medium text-slate-700 space-y-1">
              <span>PAN (10 characters)</span>
              <input
                required
                maxLength={10}
                value={reg.pan}
                onChange={(e) => setReg({ ...reg, pan: e.target.value.toUpperCase().slice(0, 10) })}
                placeholder="AAPFU0939F"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
              />
            </label>
            <label className="text-xs font-medium text-slate-700 space-y-1">
              <span>Contact Mobile</span>
              <input
                required
                value={reg.phone}
                onChange={(e) => setReg({ ...reg, phone: e.target.value })}
                placeholder="+91 9876543210"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
              />
            </label>
            <label className="text-xs font-medium text-slate-700 space-y-1">
              <span>Payout UPI ID (optional)</span>
              <input
                value={reg.upiId}
                onChange={(e) => setReg({ ...reg, upiId: e.target.value })}
                placeholder="business@okhdfcbank"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <label className="sm:col-span-3 text-xs font-medium text-slate-700 space-y-1">
              <span>Registered Business Address</span>
              <input
                required
                value={reg.businessAddress}
                onChange={(e) => setReg({ ...reg, businessAddress: e.target.value })}
                placeholder="Street, Area, Landmark"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
              />
            </label>
            <label className="text-xs font-medium text-slate-700 space-y-1">
              <span>Bank Last 4</span>
              <input
                maxLength={4}
                value={reg.bankAccountLast4}
                onChange={(e) => setReg({ ...reg, bankAccountLast4: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                placeholder="4321"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
              />
            </label>
          </div>

          {formError && (
            <p className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg p-3">{formError}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 text-sm font-medium bg-blue-900 text-white rounded-lg hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Submitting Application…' : 'Submit Seller Application'}
          </button>
        </form>
      </div>
    );
  }

  const sMeta = sellerStatusMeta(mySeller.status);

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (newProd.title.trim().length < 3 || newProd.description.trim().length < 10) {
      setFormError('Enter a product title (3+ chars) and description (10+ chars).');
      return;
    }
    if (newProd.mrpInr < newProd.priceInr) {
      setFormError('MRP must be equal to or higher than selling price.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateProduct({
        ...newProd,
        title: newProd.title.trim(),
        description: newProd.description.trim(),
        hsnCode: newProd.hsnCode.trim() || '9999',
        sku: newProd.sku.trim() || `SKU-${Date.now().toString(36).toUpperCase().slice(-5)}`,
      });
      setNewProd({
        ...newProd,
        title: '',
        description: '',
        sku: '',
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create listing.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs text-slate-500">
            Seller Hub · {mySeller.city}, {mySeller.state} · Commission {mySeller.commissionRate}%
          </p>
          <div className="flex items-baseline gap-3 mt-1">
            <h1 className="font-display text-3xl font-semibold text-slate-900">{mySeller.businessName}</h1>
            <span className={`text-xs font-semibold ${sMeta.colorClass}`}>{sMeta.label}</span>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(['overview', 'listings', 'orders', 'payouts'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                tab === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {mySeller.status !== 'approved' && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-900">
          Your business status is <strong>{sMeta.label}</strong>. Once an administrator approves your GST verification in the Admin Console, you can publish active listings to the marketplace.
        </div>
      )}

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Gross Sales</p>
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">{formatInr(metrics.grossSales)}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Platform Commission</p>
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">{formatInr(metrics.totalCommission)}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Net Earnings</p>
              <p className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums mt-1">{formatInr(metrics.netEarned)}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Available for Payout</p>
              <p className="font-mono text-2xl font-semibold text-blue-900 tabular-nums mt-1">{formatInr(metrics.availableBalance)}</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 mb-4">Net Earnings by Fulfillment Stage (INR)</h2>
            {chartData.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">Earnings analytics populate automatically after your first customer order.</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip formatter={(val) => formatInr(Number(val))} />
                    <Bar dataKey="earnings" fill="#1E3A8A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'listings' && (
        <div className="space-y-6">
          {mySeller.status === 'approved' && (
            <form onSubmit={handleAddProduct} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4" />
                <span>Add New Product Listing</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  required
                  value={newProd.title}
                  onChange={(e) => setNewProd({ ...newProd, title: e.target.value })}
                  placeholder="Product title"
                  className="md:col-span-2 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
                />
                <select
                  value={newProd.category}
                  onChange={(e) => setNewProd({ ...newProd, category: e.target.value as MarketplaceCategory })}
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-900"
                >
                  {MARKETPLACE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <textarea
                required
                rows={2}
                value={newProd.description}
                onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
                placeholder="Product description, material, dimensions, care instructions…"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
              />
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <label className="text-xs text-slate-600 space-y-1">
                  <span>Price (₹)</span>
                  <input
                    type="number"
                    min={1}
                    value={newProd.priceInr}
                    onChange={(e) => setNewProd({ ...newProd, priceInr: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="text-xs text-slate-600 space-y-1">
                  <span>MRP (₹)</span>
                  <input
                    type="number"
                    min={1}
                    value={newProd.mrpInr}
                    onChange={(e) => setNewProd({ ...newProd, mrpInr: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="text-xs text-slate-600 space-y-1">
                  <span>GST %</span>
                  <select
                    value={newProd.gstRate}
                    onChange={(e) => setNewProd({ ...newProd, gstRate: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white"
                  >
                    {[0, 5, 12, 18, 28].map((r) => (
                      <option key={r} value={r}>{r}%</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-slate-600 space-y-1">
                  <span>HSN Code</span>
                  <input
                    value={newProd.hsnCode}
                    onChange={(e) => setNewProd({ ...newProd, hsnCode: e.target.value.replace(/\D/g, '').slice(0, 8) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="text-xs text-slate-600 space-y-1">
                  <span>Stock</span>
                  <input
                    type="number"
                    min={0}
                    value={newProd.stock}
                    onChange={(e) => setNewProd({ ...newProd, stock: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <select
                  value={newProd.imageUrl}
                  onChange={(e) => setNewProd({ ...newProd, imageUrl: e.target.value })}
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {IMAGE_PRESETS.map((p) => (
                    <option key={p.label} value={p.url}>{p.label}</option>
                  ))}
                </select>
                <input
                  value={newProd.sku}
                  onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })}
                  placeholder="SKU (optional)"
                  className="px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
              {formError && <p className="text-xs text-red-700">{formError}</p>}
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 text-sm font-medium bg-blue-900 text-white rounded-lg hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Publishing…' : 'Publish Listing'}
              </button>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-500">
                  <th className="py-3 px-4 font-medium">Product</th>
                  <th className="py-3 px-4 font-medium">SKU / HSN</th>
                  <th className="py-3 px-4 font-medium text-right">Price</th>
                  <th className="py-3 px-4 font-medium text-right">Stock</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myProducts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">No listings created yet.</td>
                  </tr>
                ) : (
                  myProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-medium text-slate-900">{p.title}</td>
                      <td className="py-3 px-4 font-mono text-slate-600">{p.sku} · {p.hsnCode}</td>
                      <td className="py-3 px-4 font-mono text-right tabular-nums">{formatInr(p.priceInr)}</td>
                      <td className="py-3 px-4 font-mono text-right tabular-nums">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onUpdateProductStock(p, Math.max(0, p.stock - 1))}
                            className="px-1.5 py-0.5 border border-slate-200 rounded hover:bg-slate-100 cursor-pointer"
                          >
                            -
                          </button>
                          <span>{p.stock}</span>
                          <button
                            type="button"
                            onClick={() => onUpdateProductStock(p, p.stock + 1)}
                            className="px-1.5 py-0.5 border border-slate-200 rounded hover:bg-slate-100 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 capitalize text-slate-700">{p.status}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => onToggleProductStatus(p)}
                          className="text-blue-900 hover:underline font-medium cursor-pointer"
                        >
                          {p.status === 'active' ? 'Pause' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProduct(p)}
                          className="text-red-700 hover:text-red-900 inline-flex items-center cursor-pointer"
                          aria-label={`Delete ${p.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-500">
                <th className="py-3 px-4 font-medium">Order / Buyer</th>
                <th className="py-3 px-4 font-medium">Item</th>
                <th className="py-3 px-4 font-medium text-right">Subtotal</th>
                <th className="py-3 px-4 font-medium text-right">Fee / Net</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Fulfillment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myOrderItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">No sub-orders received yet.</td>
                </tr>
              ) : (
                myOrderItems.map((item) => {
                  const meta = fulfillmentStatusMeta(item.fulfillmentStatus);
                  const draft = trackingDrafts[item.id] || {
                    courier: item.courier || 'BlueDart',
                    trackingId: item.trackingId || '',
                  };
                  const terminal = item.fulfillmentStatus === 'cancelled' || item.fulfillmentStatus === 'refunded';
                  return (
                    <tr key={item.id}>
                      <td className="py-3 px-4">
                        <p className="font-mono font-semibold text-slate-900">{item.orderNumber}</p>
                        <p className="text-slate-500">{item.buyerName} · {item.shippingCity}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{item.title}</p>
                        <p className="text-slate-500">Qty {item.quantity}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-right tabular-nums">{formatInr(item.subtotalInr, true)}</td>
                      <td className="py-3 px-4 font-mono text-right tabular-nums">
                        <span className="text-slate-500 block">-{formatInr(item.commissionInr, true)}</span>
                        <span className="font-semibold text-emerald-700">{formatInr(item.sellerNetInr, true)}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`font-semibold ${meta.colorClass}`}>{meta.label}</span>
                      </td>
                      <td className="py-3 px-4">
                        {terminal ? (
                          <span className="text-slate-400">Closed</span>
                        ) : (
                          <div className="flex flex-col gap-1.5 min-w-[180px]">
                            <input
                              value={draft.trackingId}
                              onChange={(e) =>
                                setTrackingDrafts({
                                  ...trackingDrafts,
                                  [item.id]: { ...draft, trackingId: e.target.value },
                                })
                              }
                              placeholder="AWB / Tracking ID"
                              className="px-2 py-1 text-xs font-mono border border-slate-200 rounded"
                            />
                            <div className="flex flex-wrap gap-1.5">
                              {(['packed', 'shipped', 'delivered'] as FulfillmentStatus[]).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => onUpdateFulfillment(item, st, draft.courier, draft.trackingId)}
                                  className="px-2 py-1 text-[11px] font-medium bg-slate-100 hover:bg-blue-900 hover:text-white rounded capitalize cursor-pointer"
                                >
                                  {st}
                                </button>
                              ))}
                              {item.fulfillmentStatus === 'return_requested' && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateFulfillment(item, 'refunded', draft.courier, draft.trackingId)}
                                  className="px-2 py-1 text-[11px] font-medium bg-emerald-700 text-white rounded cursor-pointer"
                                >
                                  Approve Refund
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'payouts' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-900">Request Settlement</h2>
            <p className="text-xs text-slate-600">
              Available balance: <span className="font-mono font-semibold text-slate-900 tabular-nums">{formatInr(metrics.availableBalance, true)}</span>
            </p>
            <input
              type="number"
              min={1}
              max={Math.max(1, metrics.availableBalance)}
              value={payoutAmount}
              onChange={(e) => setPayoutAmount(e.target.value)}
              placeholder="Amount in INR"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
            <input
              value={payoutDest}
              onChange={(e) => setPayoutDest(e.target.value)}
              placeholder="UPI ID or Bank ending in ****"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <button
              type="button"
              disabled={metrics.availableBalance <= 0 || Number(payoutAmount) <= 0 || Number(payoutAmount) > metrics.availableBalance || payoutDest.trim().length < 3}
              onClick={async () => {
                await onRequestPayout(Number(payoutAmount), payoutDest.trim());
                setPayoutAmount('');
                setPayoutDest('');
              }}
              className="w-full py-2.5 text-sm font-medium bg-blue-900 text-white rounded-lg hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
            >
              Submit Payout Request
            </button>
          </div>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-500">
                  <th className="py-3 px-4 font-medium">Requested</th>
                  <th className="py-3 px-4 font-medium">Destination</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">UTR / Ref</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myPayouts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">No payouts requested yet.</td>
                  </tr>
                ) : (
                  myPayouts.map((p) => {
                    const meta = payoutStatusMeta(p.status);
                    return (
                      <tr key={p.id}>
                        <td className="py-3 px-4 text-slate-600">{formatTimestamp(p.createdAt)}</td>
                        <td className="py-3 px-4 text-slate-900">{p.destinationMasked}</td>
                        <td className="py-3 px-4 font-mono text-right tabular-nums font-medium">{formatInr(p.amountInr, true)}</td>
                        <td className={`py-3 px-4 font-semibold ${meta.colorClass}`}>{meta.label}</td>
                        <td className="py-3 px-4 font-mono text-slate-600">{p.referenceId || '—'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
