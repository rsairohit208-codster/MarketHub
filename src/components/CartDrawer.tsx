import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, CreditCard, Minus, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { INDIAN_STATES, formatInr, paymentMethodLabel } from '../lib/indianCommerce';
import {
  PHONE_REGEX,
  PINCODE_REGEX,
  type CartItem,
  type CheckoutQuote,
  type IndianAddress,
  type PaymentMethod,
  type PlatformSettings,
} from '../types/marketplace';
import { ProductVisual } from './ProductVisual';

export interface ShippingFormInput {
  fullName: string;
  phone: string;
  email: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
  label: 'Home' | 'Work' | 'Other';
  saveAddress: boolean;
}

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  savedAddresses: IndianAddress[];
  settings: PlatformSettings;
  userEmail: string | null;
  userName: string | null;
  onClose: () => void;
  onUpdateQty: (item: CartItem, nextQty: number) => void;
  onRemoveItem: (item: CartItem) => void;
  onSignIn: () => void;
  onCompleteOrder: (params: {
    shipping: ShippingFormInput;
    paymentMethod: PaymentMethod;
    paymentStatus: 'paid' | 'pending_cod' | 'sandbox_paid';
    paymentRef: string;
    quote: CheckoutQuote;
  }) => Promise<string>;
  onGoToOrders: () => void;
}

export function CartDrawer({
  open,
  items,
  savedAddresses,
  settings,
  userEmail,
  userName,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onSignIn,
  onCompleteOrder,
  onGoToOrders,
}: CartDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout' | 'done'>('bag');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [paymentMode, setPaymentMode] = useState<'live' | 'sandbox'>('sandbox');
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [codAllowed, setCodAllowed] = useState(true);
  const [pinEta, setPinEta] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrderNum, setConfirmedOrderNum] = useState('');

  const [shipping, setShipping] = useState<ShippingFormInput>({
    fullName: userName || '',
    phone: '',
    email: userEmail || '',
    line1: '',
    line2: '',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560001',
    label: 'Home',
    saveAddress: true,
  });

  useEffect(() => {
    if (userEmail && !shipping.email) {
      setShipping((prev) => ({ ...prev, email: userEmail, fullName: prev.fullName || userName || '' }));
    }
  }, [userEmail, userName]);

  useEffect(() => {
    if (!open) {
      setErrorMsg('');
      if (step === 'done') setStep('bag');
    }
  }, [open]);

  // Fetch server-computed GST/commission quote whenever items or buyer state change
  useEffect(() => {
    if (!open || items.length === 0) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    setQuoteLoading(true);
    fetch('/api/checkout/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyerState: shipping.state || 'Karnataka',
        commissionRate: settings.defaultCommissionRate,
        freeShippingThresholdInr: settings.freeShippingThresholdInr,
        flatShippingInr: settings.flatShippingInr,
        items: items.map((it) => ({
          productId: it.productId,
          sellerId: it.sellerId,
          sellerState: it.sellerState,
          unitPriceInr: it.priceInr,
          quantity: it.quantity,
          gstRate: it.gstRate,
        })),
      }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to compute GST quote.');
        return (await res.json()) as CheckoutQuote;
      })
      .then((data) => {
        if (!cancelled) setQuote(data);
      })
      .catch(() => {
        if (!cancelled) setErrorMsg('Could not calculate GST total from server.');
      })
      .finally(() => {
        if (!cancelled) setQuoteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, items, shipping.state, settings.defaultCommissionRate, settings.freeShippingThresholdInr, settings.flatShippingInr]);

  useEffect(() => {
    if (!open) return;
    fetch('/api/config/payments')
      .then((r) => r.json())
      .then((data: { mode?: 'live' | 'sandbox' }) => {
        if (data.mode) setPaymentMode(data.mode);
      })
      .catch(() => {});
  }, [open]);

  // Check PIN serviceability & COD eligibility during checkout
  useEffect(() => {
    if (!open || step !== 'checkout' || !PINCODE_REGEX.test(shipping.pincode)) {
      setPinEta('');
      return;
    }
    fetch(`/api/pincode/${encodeURIComponent(shipping.pincode)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { etaDays?: string; codAvailable?: boolean } | null) => {
        if (data) {
          setPinEta(data.etaDays || '');
          setCodAllowed(data.codAvailable !== false);
          if (data.codAvailable === false && paymentMethod === 'cod') {
            setPaymentMethod('upi');
          }
        }
      })
      .catch(() => {});
  }, [open, step, shipping.pincode]);

  if (!open) return null;

  const applySavedAddress = (addr: IndianAddress) => {
    setShipping({
      fullName: addr.fullName,
      phone: addr.phone,
      email: userEmail || '',
      line1: addr.line1,
      line2: addr.line2,
      city: addr.city,
      state: addr.state,
      pincode: addr.pincode,
      label: addr.label,
      saveAddress: false,
    });
  };

  const handlePlaceOrder = async () => {
    setErrorMsg('');
    if (!userEmail) {
      onSignIn();
      return;
    }
    if (!quote || items.length === 0) {
      setErrorMsg('Your bag is empty.');
      return;
    }
    if (shipping.fullName.trim().length < 2) {
      setErrorMsg('Enter recipient full name.');
      return;
    }
    if (!PHONE_REGEX.test(shipping.phone.trim())) {
      setErrorMsg('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (shipping.line1.trim().length < 4 || shipping.city.trim().length < 2) {
      setErrorMsg('Enter your full delivery street address and city.');
      return;
    }
    if (!PINCODE_REGEX.test(shipping.pincode.trim())) {
      setErrorMsg('Enter a valid 6-digit Indian PIN code.');
      return;
    }

    setSubmitting(true);
    try {
      let paymentStatus: 'paid' | 'pending_cod' | 'sandbox_paid' = 'pending_cod';
      let paymentRef = `COD-${Date.now().toString(36).toUpperCase()}`;

      if (paymentMethod !== 'cod') {
        const orderRes = await fetch('/api/payments/razorpay/create-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amountInr: quote.totalInr,
            receipt: `mh_${Date.now().toString(36)}`,
            paymentMethod,
          }),
        });
        const orderData = await orderRes.json();
        if (!orderRes.ok) {
          throw new Error(orderData.error || 'Could not initiate Razorpay order.');
        }

        if (orderData.mode === 'sandbox') {
          const verifyRes = await fetch('/api/payments/razorpay/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              mode: 'sandbox',
              razorpayOrderId: orderData.orderId,
              razorpayPaymentId: orderData.sandboxPaymentId,
              razorpaySignature: orderData.sandboxSignature,
            }),
          });
          const verifyData = await verifyRes.json();
          if (!verifyRes.ok || !verifyData.verified) {
            throw new Error(verifyData.error || 'Sandbox payment verification failed.');
          }
          paymentStatus = 'sandbox_paid';
          paymentRef = verifyData.paymentRef;
        } else {
          throw new Error(
            'Live Razorpay keys are configured on the server. Connect Razorpay Checkout.js SDK with your live merchant key to accept real card/UPI payments.',
          );
        }
      }

      const orderNumber = await onCompleteOrder({
        shipping: {
          ...shipping,
          fullName: shipping.fullName.trim(),
          phone: shipping.phone.trim(),
          email: (shipping.email || userEmail).trim(),
          line1: shipping.line1.trim(),
          line2: shipping.line2.trim(),
          city: shipping.city.trim(),
          pincode: shipping.pincode.trim(),
        },
        paymentMethod,
        paymentStatus,
        paymentRef,
        quote,
      });

      setConfirmedOrderNum(orderNumber);
      setStep('done');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50" role="dialog" aria-modal="true" aria-label="Shopping Bag">
      <div className="w-full max-w-lg bg-white h-full flex flex-col border-l border-slate-200">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => setStep('bag')}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
                aria-label="Back to bag"
              >
                <ArrowLeft className="w-4 h-4 text-slate-700" />
              </button>
            )}
            <h2 className="font-display text-lg font-semibold text-slate-900">
              {step === 'bag' ? `Shopping Bag (${items.reduce((s, i) => s + i.quantity, 0)})` : step === 'checkout' ? 'Delivery & Payment' : 'Order Confirmed'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="Close bag"
          >
            <X className="w-4 h-4 text-slate-600" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {step === 'done' && (
            <div className="py-10 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7 text-emerald-700" />
              </div>
              <h3 className="font-display text-2xl font-semibold text-slate-900">
                Order {confirmedOrderNum} confirmed
              </h3>
              <p className="text-sm text-slate-600 max-w-sm mx-auto">
                We have notified the independent seller(s) to pack your shipment. View your live delivery status and print your GST tax invoice in Orders.
              </p>
              <div className="flex justify-center gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToOrders();
                  }}
                  className="px-5 py-2.5 text-sm font-medium bg-blue-900 text-white rounded-lg hover:bg-blue-800 cursor-pointer"
                >
                  Track Order & Invoice
                </button>
              </div>
            </div>
          )}

          {step === 'bag' && (
            <>
              {items.length === 0 ? (
                <div className="py-16 text-center space-y-2">
                  <p className="font-display text-lg font-semibold text-slate-900">Your bag is empty</p>
                  <p className="text-sm text-slate-500">Add handcrafted goods and electronics from our verified sellers.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <div key={item.id} className="py-4 flex gap-4">
                      <div className="w-20 h-20 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                        <ProductVisual src={item.imageUrl} alt={item.title} category="Item" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-slate-500 truncate">
                          {item.sellerName} · {item.sellerState} · GST {item.gstRate}%
                        </p>
                        <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">{item.title}</p>
                        <p className="font-mono text-sm text-slate-900 tabular-nums mt-1">
                          {formatInr(item.priceInr * item.quantity)}
                        </p>
                        <div className="flex items-center justify-between mt-2">
                          <div className="inline-flex items-center border border-slate-200 rounded-md">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item, item.quantity - 1)}
                              className="p-1.5 hover:bg-slate-50 cursor-pointer"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-7 text-center text-xs font-mono tabular-nums">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(item, item.quantity + 1)}
                              className="p-1.5 hover:bg-slate-50 cursor-pointer"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item)}
                            className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                            aria-label="Remove item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <div className="space-y-6">
              {savedAddresses.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-600">Saved delivery addresses</p>
                  <div className="space-y-2">
                    {savedAddresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => applySavedAddress(addr)}
                        className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-blue-900 bg-slate-50 text-xs transition-colors cursor-pointer"
                      >
                        <p className="font-semibold text-slate-900">
                          {addr.fullName} · {addr.label}
                        </p>
                        <p className="text-slate-600 mt-0.5">
                          {addr.line1}, {addr.city}, {addr.state} - {addr.pincode}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">Indian Delivery Address</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={shipping.fullName}
                    onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                    placeholder="Full name"
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
                  />
                  <input
                    type="tel"
                    value={shipping.phone}
                    onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                    placeholder="10-digit mobile number"
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
                  />
                </div>
                <input
                  type="text"
                  value={shipping.line1}
                  onChange={(e) => setShipping({ ...shipping, line1: e.target.value })}
                  placeholder="House / Flat No., Building, Street"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
                />
                <input
                  type="text"
                  value={shipping.line2}
                  onChange={(e) => setShipping({ ...shipping, line2: e.target.value })}
                  placeholder="Landmark / Locality (optional)"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={shipping.city}
                    onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                    placeholder="City"
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
                  />
                  <select
                    value={shipping.state}
                    onChange={(e) => setShipping({ ...shipping, state: e.target.value })}
                    className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-900"
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={shipping.pincode}
                    onChange={(e) => setShipping({ ...shipping, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                    placeholder="PIN Code"
                    className="px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-900"
                  />
                </div>
                {pinEta && (
                  <p className="text-xs text-slate-600">
                    Estimated delivery: {pinEta} · {codAllowed ? 'COD eligible' : 'Prepaid only for this PIN'}
                  </p>
                )}
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={shipping.saveAddress}
                    onChange={(e) => setShipping({ ...shipping, saveAddress: e.target.checked })}
                    className="rounded border-slate-300"
                  />
                  <span>Save this address to my account</span>
                </label>
              </div>

              <div className="space-y-3 border-t border-slate-200 pt-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-slate-500" />
                    <span>Payment Method</span>
                  </h3>
                  <span className="text-xs text-slate-500">
                    {paymentMode === 'live' ? 'Razorpay Live' : 'Razorpay Sandbox'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {(['upi', 'card', 'netbanking', 'cod'] as PaymentMethod[]).map((method) => {
                    const disabled = method === 'cod' && !codAllowed;
                    const active = paymentMethod === method;
                    return (
                      <button
                        key={method}
                        type="button"
                        disabled={disabled}
                        onClick={() => setPaymentMethod(method)}
                        className={`p-3 text-left text-xs font-medium rounded-lg border transition-colors cursor-pointer disabled:opacity-40 ${
                          active
                            ? 'border-blue-900 bg-blue-50 text-blue-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {paymentMethodLabel(method)}
                      </button>
                    );
                  })}
                </div>
                {paymentMethod !== 'cod' && paymentMode === 'sandbox' && (
                  <p className="text-xs text-slate-500 flex items-start gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
                    <span>
                      Sandbox verification is active for online payments. No real money is charged; the server signs and verifies a test Razorpay payment reference.
                    </span>
                  </p>
                )}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Drawer Footer Totals */}
        {step !== 'done' && items.length > 0 && (
          <div className="px-6 py-5 border-t border-slate-200 bg-slate-50 space-y-3">
            {quoteLoading ? (
              <p className="text-xs text-slate-500">Calculating GST breakdown…</p>
            ) : quote ? (
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Taxable Subtotal</span>
                  <span className="font-mono tabular-nums">{formatInr(quote.subtotalInr, true)}</span>
                </div>
                {quote.cgstInr > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>CGST + SGST (Intra-State)</span>
                    <span className="font-mono tabular-nums">{formatInr(quote.cgstInr + quote.sgstInr, true)}</span>
                  </div>
                )}
                {quote.igstInr > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>IGST (Inter-State)</span>
                    <span className="font-mono tabular-nums">{formatInr(quote.igstInr, true)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Shipping {quote.freeShippingApplied ? '(Free)' : ''}</span>
                  <span className="font-mono tabular-nums">{quote.shippingInr === 0 ? '₹0.00' : formatInr(quote.shippingInr, true)}</span>
                </div>
                <div className="flex justify-between text-sm font-semibold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Total Payable (INR)</span>
                  <span className="font-mono tabular-nums">{formatInr(quote.totalInr, true)}</span>
                </div>
              </div>
            ) : null}

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => {
                  if (!userEmail) {
                    onSignIn();
                  } else {
                    setStep('checkout');
                  }
                }}
                className="w-full py-3 text-sm font-medium bg-blue-900 text-white rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
              >
                {userEmail ? 'Proceed to Checkout' : 'Sign in with Google to Checkout'}
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting || !quote}
                onClick={handlePlaceOrder}
                className="w-full py-3 text-sm font-medium bg-blue-900 text-white rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Confirming Order…'
                  : paymentMethod === 'cod'
                    ? `Place COD Order (${quote ? formatInr(quote.totalInr, true) : ''})`
                    : `Pay via ${paymentMethodLabel(paymentMethod)} (${quote ? formatInr(quote.totalInr, true) : ''})`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
