import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopBar } from './components/TopBar';
import { StorefrontView } from './components/StorefrontView';
import { SellersDirectoryView } from './components/SellersDirectoryView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer, type ShippingFormInput } from './components/CartDrawer';
import { OrdersView } from './components/OrdersView';
import {
  SellerHubView,
  type ProductCreateInput,
  type SellerRegistrationInput,
} from './components/SellerHubView';
import { AdminConsoleView } from './components/AdminConsoleView';
import { INITIAL_SEED_PRODUCTS, INITIAL_SEED_SELLERS } from './data/seedCatalog';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testConnection,
} from './lib/firebase';
import { generateId, generateOrderNumber } from './lib/indianCommerce';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  type AppRoute,
  type CartItem,
  type CheckoutQuote,
  type FulfillmentStatus,
  type IndianAddress,
  type OrderItem,
  type OrderRecord,
  type PaymentMethod,
  type PayoutRecord,
  type PayoutStatus,
  type PlatformSettings,
  type Product,
  type Seller,
  type SellerStatus,
  type WishlistItem,
} from './types/marketplace';

const DEFAULT_SETTINGS: PlatformSettings = {
  defaultCommissionRate: 10,
  freeShippingThresholdInr: 999,
  flatShippingInr: 79,
  supportEmail: 'support@markethub.in',
};

const MOBILE_TABS: Array<{ route: AppRoute; label: string }> = [
  { route: 'shop', label: 'Shop' },
  { route: 'sellers', label: 'Sellers' },
  { route: 'orders', label: 'Orders' },
  { route: 'seller-hub', label: 'Sell' },
  { route: 'admin', label: 'Admin' },
];

function MarketHubApp() {
  const [route, setRoute] = useState<AppRoute>('shop');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);
  const [isSeeded, setIsSeeded] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [guestCart, setGuestCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem('markethub_guest_bag');
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<IndianAddress[]>([]);

  const [mySeller, setMySeller] = useState<Seller | null>(null);
  const [myOrders, setMyOrders] = useState<OrderRecord[]>([]);
  const [myOrderItems, setMyOrderItems] = useState<OrderItem[]>([]);
  const [sellerOrderItems, setSellerOrderItems] = useState<OrderItem[]>([]);
  const [myPayouts, setMyPayouts] = useState<PayoutRecord[]>([]);

  const [adminOrders, setAdminOrders] = useState<OrderRecord[]>([]);
  const [adminOrderItems, setAdminOrderItems] = useState<OrderItem[]>([]);
  const [adminPayouts, setAdminPayouts] = useState<PayoutRecord[]>([]);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const isAdmin = Boolean(
    user?.emailVerified && user.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase(),
  );

  const activeCart = user ? cart : guestCart;
  const bagCount = useMemo(
    () => activeCart.reduce((sum, item) => sum + item.quantity, 0),
    [activeCart],
  );

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  // Boot connection check & Auth subscription
  useEffect(() => {
    testConnection().catch(() => {});
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser && nextUser.emailVerified) {
        const userRef = doc(db, 'users', nextUser.uid);
        try {
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            await setDoc(userRef, {
              uid: nextUser.uid,
              displayName: (nextUser.displayName || 'MarketHub Customer').slice(0, 120),
              email: (nextUser.email || '').slice(0, 200),
              phone: '',
              role: 'customer',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          console.error('User profile sync skipped:', err);
        }
      }
    });
    return unsubscribe;
  }, []);

  // Load public catalog & platform settings once (bounded queries)
  useEffect(() => {
    let cancelled = false;
    const loadPublic = async () => {
      setCatalogLoading(true);
      try {
        const [prodSnap, sellerSnap, settingsSnap] = await Promise.all([
          getDocs(query(collection(db, 'products'), where('status', '==', 'active'), limit(50))),
          getDocs(query(collection(db, 'sellers'), where('status', '==', 'approved'), limit(50))),
          getDoc(doc(db, 'settings', 'platform')),
        ]);
        if (cancelled) return;
        setProducts(prodSnap.docs.map((d) => d.data() as Product));
        setSellers(sellerSnap.docs.map((d) => d.data() as Seller));
        if (settingsSnap.exists()) {
          setSettings(settingsSnap.data() as PlatformSettings);
        }
      } catch (error) {
        console.error('Public catalog load error:', error);
      } finally {
        if (!cancelled) setCatalogLoading(false);
      }
    };
    loadPublic();
    return () => {
      cancelled = true;
    };
  }, []);

  // Live sync user's private cart, wishlist, addresses, orders, and seller record when authenticated
  useEffect(() => {
    if (!authReady || !user) {
      setCart([]);
      setWishlist([]);
      setSavedAddresses([]);
      setMySeller(null);
      setMyOrders([]);
      setMyOrderItems([]);
      setSellerOrderItems([]);
      setMyPayouts([]);
      setAdminOrders([]);
      setAdminOrderItems([]);
      setAdminPayouts([]);
      return;
    }

    const uid = user.uid;
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'cart'), limit(50)),
        (snap) => setCart(snap.docs.map((d) => d.data() as CartItem)),
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/cart`),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'wishlist'), limit(50)),
        (snap) => setWishlist(snap.docs.map((d) => d.data() as WishlistItem)),
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/wishlist`),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users', uid, 'addresses'), limit(20)),
        (snap) => setSavedAddresses(snap.docs.map((d) => d.data() as IndianAddress)),
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/addresses`),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'orders'), where('buyerId', '==', uid), limit(50)),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as OrderRecord);
          list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
          setMyOrders(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'orders'),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'orderItems'), where('buyerId', '==', uid), limit(100)),
        (snap) => setMyOrderItems(snap.docs.map((d) => d.data() as OrderItem)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'orderItems'),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'sellers'), where('ownerId', '==', uid), limit(5)),
        (snap) => setMySeller(snap.empty ? null : (snap.docs[0].data() as Seller)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'sellers'),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'orderItems'), where('sellerOwnerId', '==', uid), limit(100)),
        (snap) => setSellerOrderItems(snap.docs.map((d) => d.data() as OrderItem)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'orderItems'),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'payouts'), where('sellerOwnerId', '==', uid), limit(50)),
        (snap) => setMyPayouts(snap.docs.map((d) => d.data() as PayoutRecord)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'payouts'),
      ),
    );

    getDoc(doc(db, 'meta', 'seedStatus'))
      .then((s) => setIsSeeded(s.exists() && Boolean(s.data()?.seeded)))
      .catch(() => {});

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'sellers'), limit(100)),
          (snap) => setSellers(snap.docs.map((d) => d.data() as Seller)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'sellers'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'products'), limit(100)),
          (snap) => setProducts(snap.docs.map((d) => d.data() as Product)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'products'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'orders'), limit(100)),
          (snap) => setAdminOrders(snap.docs.map((d) => d.data() as OrderRecord)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'orders'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'orderItems'), limit(200)),
          (snap) => setAdminOrderItems(snap.docs.map((d) => d.data() as OrderItem)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'orderItems'),
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'payouts'), limit(100)),
          (snap) => setAdminPayouts(snap.docs.map((d) => d.data() as PayoutRecord)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'payouts'),
        ),
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, user?.uid, isAdmin]);

  // Persist guest cart locally
  useEffect(() => {
    try {
      localStorage.setItem('markethub_guest_bag', JSON.stringify(guestCart));
    } catch {
      // Ignore storage quota errors
    }
  }, [guestCart]);

  const handleSignIn = async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (guestCart.length > 0 && cred.user.emailVerified) {
        const batch = writeBatch(db);
        for (const item of guestCart) {
          const ref = doc(db, 'users', cred.user.uid, 'cart', item.productId);
          batch.set(ref, {
            ...item,
            id: item.productId,
            userId: cred.user.uid,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        setGuestCart([]);
      }
      showToast(`Signed in as ${cred.user.displayName || cred.user.email}`);
    } catch (err) {
      console.error('Sign in cancelled or failed:', err);
      showToast('Google sign-in was cancelled.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('Signed out.');
  };

  // Explicit one-click Admin seed (guarded by meta/seedStatus sentinel, 10 catalog docs in 1 batch)
  const handleSeedCatalog = async () => {
    if (!user || !isAdmin || isSeeded || seeding) return;
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      for (const s of INITIAL_SEED_SELLERS) {
        batch.set(doc(db, 'sellers', s.id), {
          id: s.id,
          ownerId: user.uid,
          businessName: s.businessName,
          tagline: s.tagline,
          city: s.city,
          state: s.state,
          pincode: s.pincode,
          category: s.category,
          gstVerified: true,
          status: 'approved',
          commissionRate: s.commissionRate,
          rating: s.rating,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const p of INITIAL_SEED_PRODUCTS) {
        batch.set(doc(db, 'products', p.id), {
          id: p.id,
          sellerId: p.sellerId,
          ownerId: user.uid,
          sellerName: p.sellerName,
          sellerState: p.sellerState,
          title: p.title,
          description: p.description,
          category: p.category,
          priceInr: p.priceInr,
          mrpInr: p.mrpInr,
          gstRate: p.gstRate,
          hsnCode: p.hsnCode,
          stock: p.stock,
          sku: p.sku,
          imageUrl: p.imageUrl,
          accentTone: p.accentTone,
          status: 'active',
          rating: p.rating,
          reviewCount: p.reviewCount,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'settings', 'platform'), {
        defaultCommissionRate: 10,
        freeShippingThresholdInr: 999,
        flatShippingInr: 79,
        supportEmail: 'support@markethub.in',
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'meta', 'seedStatus'), {
        seeded: true,
        seededBy: user.uid,
        seededAt: serverTimestamp(),
      });
      await batch.commit();
      setIsSeeded(true);
      showToast('Marketplace starter catalog initialized.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'seedCatalog');
    } finally {
      setSeeding(false);
    }
  };

  const handleAddToBag = async (product: Product, quantity = 1) => {
    const existing = activeCart.find((i) => i.productId === product.id);
    const nextQty = Math.min(product.stock || 50, (existing?.quantity || 0) + quantity);

    if (!user) {
      const nextItem: CartItem = {
        id: product.id,
        userId: 'guest',
        productId: product.id,
        sellerId: product.sellerId,
        sellerName: product.sellerName,
        sellerState: product.sellerState,
        title: product.title,
        priceInr: product.priceInr,
        gstRate: product.gstRate,
        hsnCode: product.hsnCode,
        imageUrl: product.imageUrl,
        quantity: nextQty,
      };
      setGuestCart((prev) => [...prev.filter((i) => i.productId !== product.id), nextItem]);
      showToast(`Added ${product.title} to Bag`);
      return;
    }

    const path = `users/${user.uid}/cart/${product.id}`;
    try {
      if (existing) {
        await updateDoc(doc(db, 'users', user.uid, 'cart', product.id), {
          quantity: nextQty,
          priceInr: product.priceInr,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'users', user.uid, 'cart', product.id), {
          id: product.id,
          userId: user.uid,
          productId: product.id,
          sellerId: product.sellerId,
          sellerName: product.sellerName,
          sellerState: product.sellerState,
          title: product.title,
          priceInr: product.priceInr,
          gstRate: product.gstRate,
          hsnCode: product.hsnCode,
          imageUrl: product.imageUrl,
          quantity: nextQty,
          updatedAt: serverTimestamp(),
        });
      }
      showToast(`Added ${product.title} to Bag`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const handleUpdateCartQty = async (item: CartItem, nextQty: number) => {
    if (nextQty <= 0) {
      await handleRemoveCartItem(item);
      return;
    }
    if (!user) {
      setGuestCart((prev) =>
        prev.map((i) => (i.productId === item.productId ? { ...i, quantity: nextQty } : i)),
      );
      return;
    }
    try {
      await updateDoc(doc(db, 'users', user.uid, 'cart', item.id), {
        quantity: nextQty,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/cart/${item.id}`);
    }
  };

  const handleRemoveCartItem = async (item: CartItem) => {
    if (!user) {
      setGuestCart((prev) => prev.filter((i) => i.productId !== item.productId));
      return;
    }
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'cart', item.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/cart/${item.id}`);
    }
  };

  const handleToggleWishlist = async (product: Product) => {
    if (!user) {
      showToast('Sign in with Google to save items to your wishlist.');
      await handleSignIn();
      return;
    }
    const exists = wishlist.some((w) => w.productId === product.id);
    const ref = doc(db, 'users', user.uid, 'wishlist', product.id);
    try {
      if (exists) {
        await deleteDoc(ref);
        showToast('Removed from Saved.');
      } else {
        await setDoc(ref, {
          id: product.id,
          userId: user.uid,
          productId: product.id,
          title: product.title,
          priceInr: product.priceInr,
          sellerName: product.sellerName,
          imageUrl: product.imageUrl,
          createdAt: serverTimestamp(),
        });
        showToast('Saved to wishlist.');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/wishlist/${product.id}`);
    }
  };

  const handleCompleteOrder = async ({
    shipping,
    paymentMethod,
    paymentStatus,
    paymentRef,
    quote,
  }: {
    shipping: ShippingFormInput;
    paymentMethod: PaymentMethod;
    paymentStatus: 'paid' | 'pending_cod' | 'sandbox_paid';
    paymentRef: string;
    quote: CheckoutQuote;
  }): Promise<string> => {
    if (!user) throw new Error('Sign in required to place an order.');
    const orderId = generateId('ord');
    const orderNumber = generateOrderNumber();
    const batch = writeBatch(db);

    batch.set(doc(db, 'orders', orderId), {
      id: orderId,
      orderNumber,
      buyerId: user.uid,
      buyerName: shipping.fullName,
      shippingCity: shipping.city,
      shippingState: shipping.state,
      shippingPincode: shipping.pincode,
      paymentMethod,
      paymentStatus,
      paymentRef,
      orderStatus: 'placed',
      subtotalInr: quote.subtotalInr,
      cgstInr: quote.cgstInr,
      sgstInr: quote.sgstInr,
      igstInr: quote.igstInr,
      gstTotalInr: quote.gstTotalInr,
      shippingInr: quote.shippingInr,
      totalInr: quote.totalInr,
      platformCommissionInr: quote.platformCommissionInr,
      sellerPayoutTotalInr: quote.sellerPayoutTotalInr,
      itemCount: activeCart.reduce((s, i) => s + i.quantity, 0),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'orders', orderId, 'private', 'shipping'), {
      orderId,
      buyerId: user.uid,
      fullName: shipping.fullName,
      phone: shipping.phone,
      email: shipping.email,
      line1: shipping.line1,
      line2: shipping.line2,
      city: shipping.city,
      state: shipping.state,
      pincode: shipping.pincode,
      createdAt: serverTimestamp(),
    });

    const prodMap = new Map(products.map((p) => [p.id, p]));
    activeCart.forEach((item, idx) => {
      const qLine = quote.lineQuotes[idx];
      const itemDocId = generateId('oi');
      const liveProd = prodMap.get(item.productId);
      batch.set(doc(db, 'orderItems', itemDocId), {
        id: itemDocId,
        orderId,
        orderNumber,
        buyerId: user.uid,
        buyerName: shipping.fullName,
        sellerId: item.sellerId,
        sellerOwnerId: liveProd?.ownerId || user.uid,
        sellerName: item.sellerName,
        productId: item.productId,
        title: item.title,
        imageUrl: item.imageUrl,
        hsnCode: item.hsnCode,
        quantity: item.quantity,
        unitPriceInr: item.priceInr,
        subtotalInr: qLine.subtotalInr,
        gstRate: qLine.gstRate,
        cgstInr: qLine.cgstInr,
        sgstInr: qLine.sgstInr,
        igstInr: qLine.igstInr,
        gstInr: qLine.gstInr,
        commissionRate: qLine.commissionRate,
        commissionInr: qLine.commissionInr,
        sellerNetInr: qLine.sellerNetInr,
        shippingCity: shipping.city,
        shippingState: shipping.state,
        shippingPincode: shipping.pincode,
        paymentMethod,
        fulfillmentStatus: 'placed',
        courier: '',
        trackingId: '',
        returnReason: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'users', user.uid, 'cart', item.id));
    });

    if (shipping.saveAddress) {
      const addrId = generateId('addr');
      batch.set(doc(db, 'users', user.uid, 'addresses', addrId), {
        id: addrId,
        userId: user.uid,
        fullName: shipping.fullName,
        phone: shipping.phone,
        line1: shipping.line1,
        line2: shipping.line2,
        city: shipping.city,
        state: shipping.state,
        pincode: shipping.pincode,
        label: shipping.label,
        createdAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
    }
    return orderNumber;
  };

  const handleRegisterSeller = async (input: SellerRegistrationInput) => {
    if (!user) return;
    const sellerId = generateId('sel');
    const batch = writeBatch(db);
    batch.set(doc(db, 'sellers', sellerId), {
      id: sellerId,
      ownerId: user.uid,
      businessName: input.businessName,
      tagline: input.tagline,
      city: input.city,
      state: input.state,
      pincode: input.pincode,
      category: input.category,
      gstVerified: false,
      status: 'pending',
      commissionRate: settings.defaultCommissionRate,
      rating: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'sellers', sellerId, 'private', 'compliance'), {
      sellerId,
      ownerId: user.uid,
      email: input.email,
      phone: input.phone,
      gstin: input.gstin,
      pan: input.pan,
      upiId: input.upiId,
      bankAccountLast4: input.bankAccountLast4,
      businessAddress: input.businessAddress,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      showToast('Seller application submitted for admin verification.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `sellers/${sellerId}`);
    }
  };

  const handleCreateProduct = async (input: ProductCreateInput) => {
    if (!user || !mySeller) return;
    const productId = generateId('prod');
    try {
      await setDoc(doc(db, 'products', productId), {
        id: productId,
        sellerId: mySeller.id,
        ownerId: user.uid,
        sellerName: mySeller.businessName,
        sellerState: mySeller.state,
        title: input.title,
        description: input.description,
        category: input.category,
        priceInr: Number(input.priceInr),
        mrpInr: Number(input.mrpInr),
        gstRate: Number(input.gstRate),
        hsnCode: input.hsnCode,
        stock: Number(input.stock),
        sku: input.sku,
        imageUrl: input.imageUrl,
        accentTone: input.accentTone,
        status: input.status,
        rating: 4.8,
        reviewCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (!isAdmin) {
        const snap = await getDocs(query(collection(db, 'products'), where('status', '==', 'active'), limit(50)));
        setProducts(snap.docs.map((d) => d.data() as Product));
      }
      showToast('Product listing published.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `products/${productId}`);
    }
  };

  const handleUpdateProductStock = async (product: Product, nextStock: number) => {
    try {
      await updateDoc(doc(db, 'products', product.id), {
        stock: nextStock,
        updatedAt: serverTimestamp(),
      });
      setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, stock: nextStock } : p)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
    }
  };

  const handleToggleProductStatus = async (product: Product) => {
    const nextStatus = product.status === 'active' ? 'paused' : 'active';
    try {
      await updateDoc(doc(db, 'products', product.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, status: nextStatus } : p)));
      showToast(`Listing ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${product.id}`);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    try {
      await deleteDoc(doc(db, 'products', product.id));
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      showToast('Listing removed.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${product.id}`);
    }
  };

  const handleUpdateFulfillment = async (
    item: OrderItem,
    nextStatus: FulfillmentStatus,
    courier: string,
    trackingId: string,
  ) => {
    try {
      await updateDoc(doc(db, 'orderItems', item.id), {
        fulfillmentStatus: nextStatus,
        courier,
        trackingId,
        updatedAt: serverTimestamp(),
      });
      showToast(`Order item marked ${nextStatus}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orderItems/${item.id}`);
    }
  };

  const handleCancelItem = async (item: OrderItem) => {
    try {
      await updateDoc(doc(db, 'orderItems', item.id), {
        fulfillmentStatus: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      showToast('Order item cancelled.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orderItems/${item.id}`);
    }
  };

  const handleRequestReturn = async (item: OrderItem, reason: string) => {
    try {
      await updateDoc(doc(db, 'orderItems', item.id), {
        fulfillmentStatus: 'return_requested',
        returnReason: reason,
        updatedAt: serverTimestamp(),
      });
      showToast('Return request submitted to seller.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orderItems/${item.id}`);
    }
  };

  const handleRequestPayout = async (amountInr: number, destinationMasked: string) => {
    if (!user || !mySeller) return;
    const payoutId = generateId('pay');
    try {
      await setDoc(doc(db, 'payouts', payoutId), {
        id: payoutId,
        sellerId: mySeller.id,
        sellerOwnerId: user.uid,
        sellerName: mySeller.businessName,
        amountInr,
        destinationMasked,
        status: 'requested',
        referenceId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('Payout request submitted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `payouts/${payoutId}`);
    }
  };

  const handleUpdateSellerStatus = async (
    seller: Seller,
    status: SellerStatus,
    gstVerified: boolean,
  ) => {
    try {
      await updateDoc(doc(db, 'sellers', seller.id), {
        status,
        gstVerified,
        updatedAt: serverTimestamp(),
      });
      showToast(`${seller.businessName} marked ${status}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `sellers/${seller.id}`);
    }
  };

  const handleUpdatePayoutStatus = async (
    payout: PayoutRecord,
    status: PayoutStatus,
    referenceId: string,
  ) => {
    try {
      await updateDoc(doc(db, 'payouts', payout.id), {
        status,
        referenceId,
        updatedAt: serverTimestamp(),
      });
      showToast(`Payout marked ${status}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `payouts/${payout.id}`);
    }
  };

  const handleSaveSettings = async (next: Omit<PlatformSettings, 'updatedAt'>) => {
    try {
      await setDoc(doc(db, 'settings', 'platform'), {
        ...next,
        updatedAt: serverTimestamp(),
      });
      setSettings(next);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'settings/platform');
    }
  };

  const mySellerProducts = useMemo(
    () => (mySeller ? products.filter((p) => p.sellerId === mySeller.id) : []),
    [products, mySeller],
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeRoute={route}
        onNavigate={setRoute}
        bagCount={bagCount}
        onOpenBag={() => setBagOpen(true)}
      />

      {/* Mobile navigation strip (below header, scrollable) */}
      <nav
        className="md:hidden flex items-center gap-1 px-4 py-2 bg-white border-b border-slate-200 overflow-x-auto no-print"
        aria-label="Mobile Navigation"
      >
        {MOBILE_TABS.map((t) => (
          <button
            key={t.route}
            type="button"
            onClick={() => setRoute(t.route)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
              route === t.route ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      <main className="flex-1 pb-12">
        {route === 'shop' && (
          <StorefrontView
            products={products}
            loading={catalogLoading}
            wishlist={wishlist}
            userEmail={user?.email || null}
            userName={user?.displayName || null}
            isAdmin={isAdmin}
            isSeeded={isSeeded}
            seeding={seeding}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSeedCatalog={handleSeedCatalog}
            onSelectProduct={setSelectedProduct}
            onQuickAdd={(p) => handleAddToBag(p, 1)}
            onToggleWishlist={handleToggleWishlist}
            onNavigate={setRoute}
          />
        )}

        {route === 'sellers' && (
          <SellersDirectoryView
            sellers={sellers}
            products={products}
            onOpenSellerRegister={() => setRoute('seller-hub')}
            onBrowseShop={() => setRoute('shop')}
          />
        )}

        {route === 'orders' && (
          <OrdersView
            userEmail={user?.email || null}
            orders={myOrders}
            orderItems={myOrderItems}
            onSignIn={handleSignIn}
            onCancelItem={handleCancelItem}
            onRequestReturn={handleRequestReturn}
          />
        )}

        {route === 'seller-hub' && (
          <SellerHubView
            userEmail={user?.email || null}
            mySeller={mySeller}
            myProducts={mySellerProducts}
            myOrderItems={sellerOrderItems}
            myPayouts={myPayouts}
            onSignIn={handleSignIn}
            onRegisterSeller={handleRegisterSeller}
            onCreateProduct={handleCreateProduct}
            onUpdateProductStock={handleUpdateProductStock}
            onToggleProductStatus={handleToggleProductStatus}
            onDeleteProduct={handleDeleteProduct}
            onUpdateFulfillment={handleUpdateFulfillment}
            onRequestPayout={handleRequestPayout}
          />
        )}

        {route === 'admin' && (
          <AdminConsoleView
            userEmail={user?.email || null}
            isAdmin={isAdmin}
            sellers={sellers}
            products={products}
            orders={adminOrders}
            orderItems={adminOrderItems}
            payouts={adminPayouts}
            settings={settings}
            isSeeded={isSeeded}
            seeding={seeding}
            onSignIn={handleSignIn}
            onSeedCatalog={handleSeedCatalog}
            onUpdateSellerStatus={handleUpdateSellerStatus}
            onUpdatePayoutStatus={handleUpdatePayoutStatus}
            onSaveSettings={handleSaveSettings}
            onDeleteProduct={handleDeleteProduct}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <span className="font-display font-semibold text-slate-900">MarketHub</span>
            <span className="mx-2">·</span>
            <span>Indian Multi-Vendor Marketplace · Support: {settings.supportEmail}</span>
          </div>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => setRoute('shop')} className="hover:text-slate-900 cursor-pointer">
              Catalog
            </button>
            <button type="button" onClick={() => setRoute('sellers')} className="hover:text-slate-900 cursor-pointer">
              Sellers
            </button>
            <button type="button" onClick={() => setRoute('seller-hub')} className="hover:text-slate-900 cursor-pointer">
              Sell with us
            </button>
          </div>
        </div>
      </footer>

      <ProductDetailModal
        product={selectedProduct}
        isSaved={Boolean(selectedProduct && wishlist.some((w) => w.productId === selectedProduct.id))}
        onClose={() => setSelectedProduct(null)}
        onAddToBag={handleAddToBag}
        onBuyNow={async (product, qty) => {
          await handleAddToBag(product, qty);
          setBagOpen(true);
        }}
        onToggleWishlist={handleToggleWishlist}
      />

      <CartDrawer
        open={bagOpen}
        items={activeCart}
        savedAddresses={savedAddresses}
        settings={settings}
        userEmail={user?.email || null}
        userName={user?.displayName || null}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onSignIn={handleSignIn}
        onCompleteOrder={handleCompleteOrder}
        onGoToOrders={() => setRoute('orders')}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 text-xs font-medium bg-slate-900 text-white rounded-lg shadow-md no-print"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MarketHubApp />
    </ErrorBoundary>
  );
}
