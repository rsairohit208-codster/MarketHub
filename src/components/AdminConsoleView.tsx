import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Check, Sparkles, X } from 'lucide-react';
import { formatInr, formatTimestamp, fulfillmentStatusMeta, payoutStatusMeta, sellerStatusMeta } from '../lib/indianCommerce';
import type {
  OrderItem,
  OrderRecord,
  PayoutRecord,
  PayoutStatus,
  PlatformSettings,
  Product,
  Seller,
  SellerStatus,
} from '../types/marketplace';

interface AdminConsoleViewProps {
  userEmail: string | null;
  isAdmin: boolean;
  sellers: Seller[];
  products: Product[];
  orders: OrderRecord[];
  orderItems: OrderItem[];
  payouts: PayoutRecord[];
  settings: PlatformSettings;
  isSeeded: boolean;
  seeding: boolean;
  onSignIn: () => void;
  onSeedCatalog: () => Promise<void>;
  onUpdateSellerStatus: (seller: Seller, status: SellerStatus, gstVerified: boolean, commissionRate?: number) => Promise<void>;
  onUpdatePayoutStatus: (payout: PayoutRecord, status: PayoutStatus, referenceId: string) => Promise<void>;
  onSaveSettings: (next: Omit<PlatformSettings, 'updatedAt'>) => Promise<void>;
  onDeleteProduct: (product: Product) => Promise<void>;
}

export function AdminConsoleView({
  userEmail,
  isAdmin,
  sellers,
  products,
  orders,
  orderItems,
  payouts,
  settings,
  isSeeded,
  seeding,
  onSignIn,
  onSeedCatalog,
  onUpdateSellerStatus,
  onUpdatePayoutStatus,
  onSaveSettings,
  onDeleteProduct,
}: AdminConsoleViewProps) {
  const [tab, setTab] = useState<'overview' | 'sellers' | 'orders' | 'payouts' | 'settings'>('overview');
  const [commissionDraft, setCommissionDraft] = useState(String(settings.defaultCommissionRate));
  const [freeShipDraft, setFreeShipDraft] = useState(String(settings.freeShippingThresholdInr));
  const [flatShipDraft, setFlatShipDraft] = useState(String(settings.flatShippingInr));
  const [supportDraft, setSupportDraft] = useState(settings.supportEmail);
  const [savedBanner, setSavedBanner] = useState('');
  const [utrDrafts, setUtrDrafts] = useState<Record<string, string>>({});

  const stats = useMemo(() => {
    const gmv = orders.filter((o) => o.orderStatus !== 'cancelled').reduce((s, o) => s + o.totalInr, 0);
    const commission = orders.filter((o) => o.orderStatus !== 'cancelled').reduce((s, o) => s + o.platformCommissionInr, 0);
    const gstCollected = orders.filter((o) => o.orderStatus !== 'cancelled').reduce((s, o) => s + o.gstTotalInr, 0);
    const pendingSellers = sellers.filter((s) => s.status === 'pending').length;
    const pendingPayouts = payouts.filter((p) => p.status === 'requested').length;
    return { gmv, commission, gstCollected, pendingSellers, pendingPayouts };
  }, [orders, sellers, payouts]);

  const sellerRevenueData = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of orderItems) {
      if (item.fulfillmentStatus !== 'cancelled' && item.fulfillmentStatus !== 'refunded') {
        map.set(item.sellerName, (map.get(item.sellerName) || 0) + item.subtotalInr);
      }
    }
    return Array.from(map.entries()).map(([name, revenue]) => ({
      name: name.length > 16 ? `${name.slice(0, 15)}…` : name,
      revenue: Math.round(revenue),
    }));
  }, [orderItems]);

  if (!userEmail) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
          <h1 className="font-display text-2xl font-semibold text-slate-900">Marketplace Administration</h1>
          <p className="text-sm text-slate-600">Sign in with your administrator Google account to manage sellers, commissions, orders, and payouts.</p>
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

  if (!isAdmin) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <h1 className="font-display text-2xl font-semibold text-slate-900">Administrator Access Required</h1>
          <p className="text-sm text-slate-600">
            Your account ({userEmail}) does not hold administrator privileges. To manage your own store, open Seller Hub.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs text-slate-500">MarketHub Administration · {userEmail}</p>
          <h1 className="font-display text-3xl font-semibold text-slate-900 mt-1">Platform Operations</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isSeeded && (
            <button
              type="button"
              disabled={seeding}
              onClick={onSeedCatalog}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-blue-900 text-white rounded-lg hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{seeding ? 'Initializing…' : 'Initialize Demo Catalog'}</span>
            </button>
          )}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(['overview', 'sellers', 'orders', 'payouts', 'settings'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Gross Merchandise Value</p>
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">{formatInr(stats.gmv)}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Commission Earned</p>
              <p className="font-mono text-2xl font-semibold text-blue-900 tabular-nums mt-1">{formatInr(stats.commission)}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">GST Processed</p>
              <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">{formatInr(stats.gstCollected)}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Pending Approvals</p>
              <p className="font-mono text-2xl font-semibold text-amber-700 tabular-nums mt-1">
                {stats.pendingSellers} sellers · {stats.pendingPayouts} payouts
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-lg font-semibold text-slate-900 mb-4">Seller Sales Breakdown (INR)</h2>
              {sellerRevenueData.length === 0 ? (
                <p className="text-sm text-slate-500 py-10 text-center">No completed transactions yet.</p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={sellerRevenueData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                      <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                      <Tooltip formatter={(val) => formatInr(Number(val))} />
                      <Bar dataKey="revenue" fill="#1E3A8A" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h2 className="font-display text-lg font-semibold text-slate-900">Catalog Oversight</h2>
              <p className="text-xs text-slate-500">{products.length} total product listings</p>
              <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {products.map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{p.title}</p>
                      <p className="text-slate-500 truncate">{p.sellerName} · {formatInr(p.priceInr)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteProduct(p)}
                      className="text-red-700 hover:underline shrink-0 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'sellers' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-500">
                <th className="py-3 px-4 font-medium">Business</th>
                <th className="py-3 px-4 font-medium">Location</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium text-right">Fee %</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Verification Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sellers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">No sellers registered yet.</td>
                </tr>
              ) : (
                sellers.map((s) => {
                  const meta = sellerStatusMeta(s.status);
                  return (
                    <tr key={s.id}>
                      <td className="py-3 px-4 font-semibold text-slate-900">{s.businessName}</td>
                      <td className="py-3 px-4 text-slate-600">{s.city}, {s.state}</td>
                      <td className="py-3 px-4 text-slate-600">{s.category}</td>
                      <td className="py-3 px-4 font-mono text-right tabular-nums">{s.commissionRate}%</td>
                      <td className={`py-3 px-4 font-semibold ${meta.colorClass}`}>{meta.label}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => onUpdateSellerStatus(s, 'approved', true)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-700 text-white rounded font-medium hover:bg-emerald-800 cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateSellerStatus(s, 'suspended', false)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 text-red-700 border border-red-200 rounded font-medium hover:bg-red-100 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                          <span>Suspend</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'orders' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-500">
                <th className="py-3 px-4 font-medium">Order</th>
                <th className="py-3 px-4 font-medium">Seller</th>
                <th className="py-3 px-4 font-medium">Buyer</th>
                <th className="py-3 px-4 font-medium text-right">Taxable</th>
                <th className="py-3 px-4 font-medium text-right">Commission</th>
                <th className="py-3 px-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orderItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">No marketplace orders yet.</td>
                </tr>
              ) : (
                orderItems.map((it) => {
                  const meta = fulfillmentStatusMeta(it.fulfillmentStatus);
                  return (
                    <tr key={it.id}>
                      <td className="py-3 px-4">
                        <p className="font-mono font-semibold text-slate-900">{it.orderNumber}</p>
                        <p className="text-slate-500">{formatTimestamp(it.createdAt)}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{it.sellerName}</td>
                      <td className="py-3 px-4 text-slate-700">{it.buyerName} · {it.shippingState}</td>
                      <td className="py-3 px-4 font-mono text-right tabular-nums">{formatInr(it.subtotalInr, true)}</td>
                      <td className="py-3 px-4 font-mono text-right tabular-nums text-blue-900 font-medium">{formatInr(it.commissionInr, true)}</td>
                      <td className={`py-3 px-4 font-semibold ${meta.colorClass}`}>{meta.label}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'payouts' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-left text-slate-500">
                <th className="py-3 px-4 font-medium">Seller</th>
                <th className="py-3 px-4 font-medium">Destination</th>
                <th className="py-3 px-4 font-medium text-right">Amount</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Settlement Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payouts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">No payout requests submitted yet.</td>
                </tr>
              ) : (
                payouts.map((p) => {
                  const meta = payoutStatusMeta(p.status);
                  return (
                    <tr key={p.id}>
                      <td className="py-3 px-4 font-semibold text-slate-900">{p.sellerName}</td>
                      <td className="py-3 px-4 text-slate-600">{p.destinationMasked}</td>
                      <td className="py-3 px-4 font-mono text-right tabular-nums font-medium">{formatInr(p.amountInr, true)}</td>
                      <td className={`py-3 px-4 font-semibold ${meta.colorClass}`}>{meta.label}</td>
                      <td className="py-3 px-4">
                        {p.status === 'paid' ? (
                          <span className="font-mono text-slate-600">{p.referenceId}</span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <input
                              value={utrDrafts[p.id] || ''}
                              onChange={(e) => setUtrDrafts({ ...utrDrafts, [p.id]: e.target.value })}
                              placeholder="UTR reference"
                              className="px-2 py-1 text-xs font-mono border border-slate-200 rounded w-32"
                            />
                            <button
                              type="button"
                              onClick={() => onUpdatePayoutStatus(p, 'paid', (utrDrafts[p.id] || `UTR${Date.now().toString().slice(-6)}`).trim())}
                              className="px-2.5 py-1 bg-emerald-700 text-white rounded font-medium cursor-pointer"
                            >
                              Mark Paid
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdatePayoutStatus(p, 'rejected', '')}
                              className="px-2.5 py-1 bg-red-50 text-red-700 border border-red-200 rounded font-medium cursor-pointer"
                            >
                              Reject
                            </button>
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

      {tab === 'settings' && (
        <div className="max-w-xl bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-900">Marketplace Commission & Shipping Rules</h2>
          <label className="block text-xs font-medium text-slate-700 space-y-1">
            <span>Default Commission Rate (%)</span>
            <input
              type="number"
              min={0}
              max={40}
              step={0.5}
              value={commissionDraft}
              onChange={(e) => setCommissionDraft(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
            />
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label className="block text-xs font-medium text-slate-700 space-y-1">
              <span>Free Shipping Threshold (₹)</span>
              <input
                type="number"
                min={0}
                value={freeShipDraft}
                onChange={(e) => setFreeShipDraft(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700 space-y-1">
              <span>Flat Shipping Fee (₹)</span>
              <input
                type="number"
                min={0}
                value={flatShipDraft}
                onChange={(e) => setFlatShipDraft(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </label>
          </div>
          <label className="block text-xs font-medium text-slate-700 space-y-1">
            <span>Support Email</span>
            <input
              type="email"
              value={supportDraft}
              onChange={(e) => setSupportDraft(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </label>
          {savedBanner && <p className="text-xs text-emerald-700 font-medium">{savedBanner}</p>}
          <button
            type="button"
            onClick={async () => {
              setSavedBanner('');
              await onSaveSettings({
                defaultCommissionRate: Number(commissionDraft),
                freeShippingThresholdInr: Number(freeShipDraft),
                flatShippingInr: Number(flatShipDraft),
                supportEmail: supportDraft.trim() || 'support@markethub.in',
              });
              setSavedBanner('Platform settings saved to Firestore.');
            }}
            className="px-5 py-2.5 text-sm font-medium bg-blue-900 text-white rounded-lg hover:bg-blue-800 cursor-pointer"
          >
            Save Settings
          </button>
        </div>
      )}
    </div>
  );
}
