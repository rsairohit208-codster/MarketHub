import { useMemo, useState } from 'react';
import { FileText, Printer, RotateCcw, X } from 'lucide-react';
import { formatInr, formatTimestamp, fulfillmentStatusMeta, paymentMethodLabel } from '../lib/indianCommerce';
import type { FulfillmentStatus, OrderItem, OrderRecord } from '../types/marketplace';
import { ProductVisual } from './ProductVisual';

interface OrdersViewProps {
  userEmail: string | null;
  orders: OrderRecord[];
  orderItems: OrderItem[];
  onSignIn: () => void;
  onCancelItem: (item: OrderItem) => Promise<void>;
  onRequestReturn: (item: OrderItem, reason: string) => Promise<void>;
}

const TIMELINE_STEPS: FulfillmentStatus[] = ['placed', 'packed', 'shipped', 'delivered'];

export function OrdersView({
  userEmail,
  orders,
  orderItems,
  onSignIn,
  onCancelItem,
  onRequestReturn,
}: OrdersViewProps) {
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);
  const [returningItem, setReturningItem] = useState<OrderItem | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const itemsByOrder = useMemo(() => {
    const map = new Map<string, OrderItem[]>();
    for (const item of orderItems) {
      const list = map.get(item.orderId) || [];
      list.push(item);
      map.set(item.orderId, list);
    }
    return map;
  }, [orderItems]);

  if (!userEmail) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
          <h1 className="font-display text-2xl font-semibold text-slate-900">Your Orders & GST Invoices</h1>
          <p className="text-sm text-slate-600">Sign in with Google to track deliveries, request returns, and print GST tax invoices.</p>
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

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-slate-900">Orders & Delivery Tracking</h1>
        <p className="text-sm text-slate-600 mt-1">Track each seller shipment independently, download GST invoices, or initiate eligible returns.</p>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="font-display text-lg font-semibold text-slate-900">No orders placed yet</p>
          <p className="text-sm text-slate-500 mt-1">When you place an order, delivery milestones and tax invoices appear here.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const lines = itemsByOrder.get(order.id) || [];
            return (
              <section key={order.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
                    <div>
                      <span className="text-slate-500 block">Order Number</span>
                      <span className="font-mono font-semibold text-slate-900">{order.orderNumber}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Placed</span>
                      <span className="text-slate-900">{formatTimestamp(order.createdAt)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Payment</span>
                      <span className="text-slate-900">
                        {paymentMethodLabel(order.paymentMethod)} · {order.paymentStatus.replace('_', ' ')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Ship To</span>
                      <span className="text-slate-900">
                        {order.shippingCity}, {order.shippingState} {order.shippingPincode}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Total (incl. GST)</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">{formatInr(order.totalInr, true)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInvoiceOrder(order)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>GST Invoice</span>
                  </button>
                </div>

                <div className="divide-y divide-slate-100">
                  {lines.map((item) => {
                    const meta = fulfillmentStatusMeta(item.fulfillmentStatus);
                    const stepIdx = TIMELINE_STEPS.indexOf(item.fulfillmentStatus);
                    const canCancel = item.fulfillmentStatus === 'placed' || item.fulfillmentStatus === 'packed';
                    const canReturn = item.fulfillmentStatus === 'delivered';

                    return (
                      <div key={item.id} className="p-6 space-y-4">
                        <div className="flex flex-col sm:flex-row gap-4 justify-between">
                          <div className="flex gap-4">
                            <div className="w-16 h-16 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                              <ProductVisual src={item.imageUrl} alt={item.title} category="Item" />
                            </div>
                            <div>
                              <p className="text-xs text-slate-500">Sold by {item.sellerName} · HSN {item.hsnCode}</p>
                              <h3 className="text-sm font-semibold text-slate-900 mt-0.5">{item.title}</h3>
                              <p className="font-mono text-xs text-slate-600 tabular-nums mt-1">
                                Qty {item.quantity} × {formatInr(item.unitPriceInr, true)} + GST ({item.gstRate}%)
                              </p>
                              {(item.courier || item.trackingId) && (
                                <p className="text-xs text-slate-600 mt-1">
                                  Courier: {item.courier || 'Standard'} · Tracking: <span className="font-mono">{item.trackingId || 'Pending'}</span>
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col items-start sm:items-end justify-between gap-2">
                            <span className={`text-xs font-semibold ${meta.colorClass}`}>{meta.label}</span>
                            <div className="flex items-center gap-2">
                              {canCancel && (
                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={async () => {
                                    setBusyId(item.id);
                                    try {
                                      await onCancelItem(item);
                                    } finally {
                                      setBusyId(null);
                                    }
                                  }}
                                  className="px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 cursor-pointer"
                                >
                                  Cancel Item
                                </button>
                              )}
                              {canReturn && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReturningItem(item);
                                    setReturnReason('');
                                  }}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Request Return</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {stepIdx >= 0 && (
                          <div className="grid grid-cols-4 gap-2 pt-2">
                            {TIMELINE_STEPS.map((st, idx) => {
                              const done = idx <= stepIdx;
                              return (
                                <div key={st} className="space-y-1">
                                  <div className={`h-1.5 rounded-full ${done ? 'bg-blue-900' : 'bg-slate-200'}`} />
                                  <p className={`text-[11px] capitalize ${done ? 'text-slate-900 font-medium' : 'text-slate-400'}`}>
                                    {st}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {item.returnReason && (
                          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                            Return reason: {item.returnReason}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Return Modal */}
      {returningItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-900">Request Return & Refund</h3>
              <button type="button" onClick={() => setReturningItem(null)} className="p-1 cursor-pointer">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <p className="text-xs text-slate-600">{returningItem.title}</p>
            <textarea
              rows={3}
              value={returnReason}
              onChange={(e) => setReturnReason(e.target.value)}
              placeholder="Describe the issue (minimum 5 characters)…"
              className="w-full p-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturningItem(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                disabled={returnReason.trim().length < 5 || busyId === returningItem.id}
                onClick={async () => {
                  setBusyId(returningItem.id);
                  try {
                    await onRequestReturn(returningItem, returnReason.trim());
                    setReturningItem(null);
                  } finally {
                    setBusyId(null);
                  }
                }}
                className="px-4 py-2 text-xs font-medium bg-blue-900 text-white rounded-lg hover:bg-blue-800 disabled:opacity-50 cursor-pointer"
              >
                Submit Return Request
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable GST Tax Invoice Modal */}
      {invoiceOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl border border-slate-200 max-w-3xl w-full p-8 space-y-6 print-only-sheet">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-slate-900">MarketHub</h2>
                <p className="text-xs text-slate-500 mt-0.5">Tax Invoice · Indian Multi-Vendor Marketplace</p>
              </div>
              <div className="text-right text-xs">
                <p className="font-mono font-semibold text-slate-900">Invoice #{invoiceOrder.orderNumber}</p>
                <p className="text-slate-500">{formatTimestamp(invoiceOrder.createdAt)}</p>
                <p className="text-slate-500 mt-1">Ref: {invoiceOrder.paymentRef}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6 text-xs">
              <div>
                <p className="font-semibold text-slate-900 mb-1">Billed To</p>
                <p className="text-slate-700">{invoiceOrder.buyerName}</p>
                <p className="text-slate-600">{invoiceOrder.shippingCity}, {invoiceOrder.shippingState}</p>
                <p className="font-mono text-slate-600">PIN: {invoiceOrder.shippingPincode}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-slate-900 mb-1">Payment Summary</p>
                <p className="text-slate-700">{paymentMethodLabel(invoiceOrder.paymentMethod)}</p>
                <p className="text-slate-600 capitalize">{invoiceOrder.paymentStatus.replace('_', ' ')}</p>
              </div>
            </div>

            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-y border-slate-200 text-slate-500 text-left">
                  <th className="py-2 pr-3 font-medium">Item / Seller</th>
                  <th className="py-2 px-2 font-medium">HSN</th>
                  <th className="py-2 px-2 font-medium text-right">Qty</th>
                  <th className="py-2 px-2 font-medium text-right">Taxable</th>
                  <th className="py-2 px-2 font-medium text-right">GST</th>
                  <th className="py-2 pl-2 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(itemsByOrder.get(invoiceOrder.id) || []).map((line) => (
                  <tr key={line.id}>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-slate-900">{line.title}</p>
                      <p className="text-slate-500">{line.sellerName}</p>
                    </td>
                    <td className="py-3 px-2 font-mono text-slate-600">{line.hsnCode}</td>
                    <td className="py-3 px-2 font-mono text-right tabular-nums">{line.quantity}</td>
                    <td className="py-3 px-2 font-mono text-right tabular-nums">{formatInr(line.subtotalInr, true)}</td>
                    <td className="py-3 px-2 font-mono text-right tabular-nums">
                      {formatInr(line.gstInr, true)} ({line.gstRate}%)
                    </td>
                    <td className="py-3 pl-2 font-mono text-right font-medium tabular-nums">
                      {formatInr(line.subtotalInr + line.gstInr, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-slate-200 pt-4 flex justify-end">
              <div className="w-64 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatInr(invoiceOrder.subtotalInr, true)}</span>
                </div>
                {invoiceOrder.cgstInr > 0 && (
                  <>
                    <div className="flex justify-between text-slate-600">
                      <span>CGST</span>
                      <span className="font-mono tabular-nums">{formatInr(invoiceOrder.cgstInr, true)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>SGST</span>
                      <span className="font-mono tabular-nums">{formatInr(invoiceOrder.sgstInr, true)}</span>
                    </div>
                  </>
                )}
                {invoiceOrder.igstInr > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>IGST</span>
                    <span className="font-mono tabular-nums">{formatInr(invoiceOrder.igstInr, true)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Shipping</span>
                  <span className="font-mono tabular-nums">{formatInr(invoiceOrder.shippingInr, true)}</span>
                </div>
                <div className="flex justify-between text-sm font-semibold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Grand Total</span>
                  <span className="font-mono tabular-nums">{formatInr(invoiceOrder.totalInr, true)}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2 no-print">
              <button
                type="button"
                onClick={() => setInvoiceOrder(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-blue-900 text-white rounded-lg hover:bg-blue-800 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
