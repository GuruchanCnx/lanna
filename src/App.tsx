import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo, lazy, Suspense } from 'react';
import { 
  Home as HomeIcon, Coffee, ShoppingBag, MapPin, ShieldCheck, 
  User, Sparkles, Phone, Accessibility, 
  Heart, ArrowRight, LogIn, LogOut, Clock,
  Search, X, Camera, MessageSquare, Flame, Settings as SettingsIcon,
  RotateCcw, Filter, Calendar, Download, Menu, FileSpreadsheet,
  Activity, Smartphone, AlertTriangle, Plus, ChefHat, Check, BellRing
} from 'lucide-react';
import { translations, Language } from './lib/translations';
import { db } from './lib/firebaseMock';
import { Product, CartItem, Order, UserProfile, Category, OrderFeedback } from './lib/types';
import { MapComponent } from './components/MapComponent';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { ThemeToggle } from './components/ThemeToggle';
import { LanguageToggle } from './components/LanguageToggle';
import { SimpleModeToggle } from './components/SimpleModeToggle';
import { SocialShare } from './components/SocialShare';
import { OrderStatusTracker } from './components/OrderStatusTracker';
import { HeroImageModal } from './components/HeroImageModal';
import { OrderSpendingChart } from './components/OrderSpendingChart';
import { OrderFrequencyChart } from './components/OrderFrequencyChart';
import { OrderSuccessModal } from './components/OrderSuccessModal';
import { LoyaltyPointsCard } from './components/LoyaltyPointsCard';
import { OrderStatusToast, OrderStatusToastNotification } from './components/OrderStatusToast';
import { StoreSettingsModal } from './components/StoreSettingsModal';
import { OrderFeedbackCard } from './components/OrderFeedbackCard';
import { ProductCard } from './components/ProductCard';
import { CategoryDropdown } from './components/CategoryDropdown';
import { BackToTopButton } from './components/BackToTopButton';
import { playOrderReadyChime } from './lib/audioNotification';
import { exportOrdersToCSV } from './lib/exportCsv';
import { triggerHaptic, isHapticsEnabled, setHapticsEnabled } from './lib/haptics';
import {
  getAgenticRecommendation,
  getRecurringOrderSuggestion,
  resolveSmartSearchIntent,
  getKitchenWindowStatus,
} from './lib/smartAgent';
import { getStoreSettings } from './lib/storeSettings';
import {
  calculateToppingsSurcharge,
  formatSelectedToppings,
  getCartItemUnitPrice,
} from './lib/toppings';
import {
  getPushPermissionState,
  isFcmPushEnabled,
  enableOrderPushNotifications,
  disableOrderPushNotifications,
  notifyOrderPreparingToReady,
  subscribeForegroundFcmMessages,
  sendTestLockScreenAlert,
  PushPermissionState,
} from './lib/fcmPush';

const BestSellersPage = lazy(() =>
  import('./components/BestSellersPage').then((m) => ({ default: m.BestSellersPage }))
);
const RecipesSection = lazy(() =>
  import('./components/RecipesSection').then((m) => ({ default: m.RecipesSection }))
);
const Admin = lazy(() => import('./pages/Admin').then((m) => ({ default: m.Admin })));

type AppTab = 'home' | 'menu' | 'recipes' | 'bestsellers' | 'bags' | 'map' | 'admin' | 'profile';
const VALID_HASH_TABS = new Set<AppTab>(['home', 'menu', 'recipes', 'bestsellers', 'bags', 'map', 'admin', 'profile']);

function App() {
  // Localization & Theme states
  const [lang, setLang] = useState<Language>('th');
  const [isSimple, setIsSimple] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'home' | 'menu' | 'recipes' | 'bestsellers' | 'bags' | 'map' | 'admin' | 'profile'>('home');
  const [highlightedProductId, setHighlightedProductId] = useState<string | null>(null);
  const [profileTab, setProfileTab] = useState<'orders' | 'trends'>('orders');
  const [isMobileNavOpen, setIsMobileNavOpen] = useState<boolean>(false);
  const [hapticsEnabled, setHapticsState] = useState<boolean>(() => isHapticsEnabled());
  const [thumbReach, setThumbReach] = useState<'left' | 'center' | 'right'>(() => {
    try {
      const saved = localStorage.getItem('fs_thumb_reach');
      if (saved === 'left' || saved === 'center' || saved === 'right') return saved;
    } catch {
      // ignore storage errors
    }
    return 'center';
  });
  const [csvSuccessAlert, setCsvSuccessAlert] = useState<boolean>(false);
  const [stockNotice, setStockNotice] = useState<string | null>(null);
  const [quickReorderJustAdded, setQuickReorderJustAdded] = useState<boolean>(false);
  const [recentlyAddedIds, setRecentlyAddedIds] = useState<Record<string, boolean>>({});
  const addFeedbackTimersRef = useRef<Record<string, number>>({});
  const skipNextTopScrollRef = useRef<boolean>(false);

  // Auth & Database states
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [userOrders, setUserOrders] = useState<Order[]>([]);
  const [kitchenOrders, setKitchenOrders] = useState<Order[]>([]);

  // Order History Filter states
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | 'pending' | 'preparing' | 'ready' | 'completed'>('all');
  const [orderDateFilter, setOrderDateFilter] = useState<'all' | 'today' | '7days' | '30days'>('all');

  // Order Success & Tracking Modal State
  const [recentOrderSuccess, setRecentOrderSuccess] = useState<Order | null>(null);
  const [isOrderSuccessModalOpen, setIsOrderSuccessModalOpen] = useState(false);

  // Favorites & Menu filter states
  const [favorites, setFavorites] = useState<string[]>([]);
  const [menuFilter, setMenuFilter] = useState<'all' | 'favorites' | Category>('all');

  // Search & Recent search states (stores last 3 searches)
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  // Hero wall image state
  const [heroImage, setHeroImage] = useState<string>('/images/chiangmai-bag.png');
  const [isHeroModalOpen, setIsHeroModalOpen] = useState<boolean>(false);

  // Item customization state (for menu)
  const [selectedBevOptions, setSelectedBevOptions] = useState<
    Record<string, { temperature: 'hot' | 'cold'; toppings: 'none' | 'with'; selectedToppings?: string[] }>
  >({});

  // FCM Web Push Notification state
  const [fcmPushEnabled, setFcmPushEnabled] = useState<boolean>(() => isFcmPushEnabled());
  const [fcmPermission, setFcmPermission] = useState<PushPermissionState>(() =>
    getPushPermissionState()
  );
  const [fcmBusy, setFcmBusy] = useState<boolean>(false);

  // Store Settings Modal state
  const [isStoreSettingsOpen, setIsStoreSettingsOpen] = useState(false);

  // In-app Order Status Toast Alert state
  const [orderToast, setOrderToast] = useState<OrderStatusToastNotification | null>(null);
  const previousStatusesRef = useRef<Record<string, string>>({});

  const t = translations[lang];

  const fetchProducts = useCallback(async () => {
    const [data, allOrders] = await Promise.all([
      db.collection('products').get() as Promise<Product[]>,
      db.collection('orders').get() as Promise<Order[]>,
    ]);
    setProducts(data);
    setKitchenOrders(allOrders);
  }, []);

  const fetchUserOrders = useCallback(async () => {
    if (!currentUser) return;
    const allOrders = await db.collection('orders').get() as Order[];
    const filtered = allOrders.filter(o => o.userId === currentUser.uid);

    // Detect status transitions to trigger in-app toast alerts, chime & FCM lock-screen push
    filtered.forEach((order) => {
      const prevStatus = previousStatusesRef.current[order.id];
      if (prevStatus && prevStatus !== order.status) {
        if (order.status === 'ready') {
          playOrderReadyChime();
        }
        if (prevStatus === 'preparing' && order.status === 'ready') {
          void notifyOrderPreparingToReady(order, prevStatus, lang);
        }
        setOrderToast({
          id: Math.random().toString(36).substring(2, 9),
          orderId: order.id,
          previousStatus: prevStatus,
          newStatus: order.status,
          timestamp: Date.now()
        });
      }
      previousStatusesRef.current[order.id] = order.status;
    });

    setUserOrders(filtered);
  }, [currentUser, lang]);

  // Subscribe to foreground FCM Web Push messages
  useEffect(() => {
    return subscribeForegroundFcmMessages();
  }, []);

  // Load initial data
  useEffect(() => {
    setCurrentUser(db.getCurrentUser());
    fetchProducts();
    
    // Check if user has preferred language/simple mode in localStorage
    const storedLang = localStorage.getItem('lang') as Language;
    if (storedLang) setLang(storedLang);

    const storedSimple = localStorage.getItem('is_simple') === 'true';
    if (storedSimple) setIsSimple(storedSimple);

    // Load saved favorites
    const storedFavs = localStorage.getItem('fs_favorites');
    if (storedFavs) {
      try {
        setFavorites(JSON.parse(storedFavs));
      } catch {
        setFavorites([]);
      }
    }

    // Load saved hero wall image
    const storedHero = localStorage.getItem('fs_hero_image');
    if (storedHero) {
      setHeroImage(storedHero);
    }

    // Load saved recent searches (last 3 items)
    const storedRecent = localStorage.getItem('fs_recent_searches');
    if (storedRecent) {
      try {
        const parsed = JSON.parse(storedRecent);
        if (Array.isArray(parsed)) {
          setRecentSearches(parsed.slice(0, 3));
        }
      } catch {
        setRecentSearches([]);
      }
    }
  }, [fetchProducts]);

  // Close mobile slide-out menu on Escape key
  useEffect(() => {
    if (!isMobileNavOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileNavOpen]);

  const handleThumbReachChange = (pos: 'left' | 'center' | 'right') => {
    triggerHaptic('light');
    setThumbReach(pos);
    try {
      localStorage.setItem('fs_thumb_reach', pos);
    } catch {
      // ignore storage errors
    }
  };

  const handleToggleHaptics = () => {
    const next = !hapticsEnabled;
    setHapticsEnabled(next);
    setHapticsState(next);
    if (next) {
      triggerHaptic('selection');
    }
  };

  const showStockAlert = (msg: string) => {
    triggerHaptic('warning');
    setStockNotice(msg);
    setTimeout(() => setStockNotice(null), 3500);
  };

  const anchorViewportToTop = useCallback(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, []);

  // Anchor viewport to top across every page & profile sub-tab transition
  useLayoutEffect(() => {
    if (skipNextTopScrollRef.current) {
      skipNextTopScrollRef.current = false;
      return;
    }
    anchorViewportToTop();
  }, [activeTab, profileTab, anchorViewportToTop]);

  // Sync URL hash routes (#menu, #recipes, #bestsellers, #map, etc.) & clean up feedback timers
  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace('#', '').toLowerCase() as AppTab;
      if (hash && VALID_HASH_TABS.has(hash)) {
        setActiveTab(hash === 'bags' ? 'bestsellers' : hash);
        anchorViewportToTop();
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    const timersMap = addFeedbackTimersRef.current;
    return () => {
      window.removeEventListener('hashchange', syncFromHash);
      Object.values(timersMap).forEach((timerId) => window.clearTimeout(timerId));
    };
  }, [anchorViewportToTop]);

  // Live data listener for mock Firestore stock & order updates
  useEffect(() => {
    const handleDataUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ collection?: string }>).detail;
      if (!detail || detail.collection === 'products') {
        fetchProducts();
      }
      if (!detail || detail.collection === 'orders') {
        fetchUserOrders();
        db.collection('orders').get().then((all) => setKitchenOrders(all as Order[]));
      }
    };
    window.addEventListener('fs-data-updated', handleDataUpdated);
    return () => window.removeEventListener('fs-data-updated', handleDataUpdated);
  }, [fetchProducts, fetchUserOrders]);

  const selectTab = useCallback(
    (tab: AppTab) => {
      triggerHaptic('light');
      skipNextTopScrollRef.current = false;
      setActiveTab(tab);
      setIsMobileNavOpen(false);
      anchorViewportToTop();
      const targetHash = tab === 'home' ? '' : `#${tab}`;
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', targetHash || window.location.pathname + window.location.search);
      }
    },
    [anchorViewportToTop]
  );

  const handleBrowseCatalogProduct = (product: Product) => {
    triggerHaptic('light');
    skipNextTopScrollRef.current = true;
    setSearchQuery('');
    setMenuFilter(product.category);
    setActiveTab('menu');
    setHighlightedProductId(product.id);
    setTimeout(() => {
      const el = document.getElementById(`product-card-${product.id}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    setTimeout(() => {
      setHighlightedProductId((prev) => (prev === product.id ? null : prev));
    }, 2600);
  };

  // Fetch orders when user changes
  useEffect(() => {
    if (currentUser) {
      fetchUserOrders();
    } else {
      setUserOrders([]);
    }
  }, [currentUser, fetchUserOrders]);

  // Auto-dismiss order toast after 6 seconds
  useEffect(() => {
    if (orderToast) {
      const timer = setTimeout(() => {
        setOrderToast(null);
      }, 6000);
      return () => clearTimeout(timer);
    }
  }, [orderToast]);

  // Visibility-aware polling for active orders (pauses when tab is hidden)
  useEffect(() => {
    if (!currentUser) return;
    const hasActiveOrders = userOrders.some((o) => o.status !== 'completed');
    if (!hasActiveOrders) return;

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchUserOrders();
      }
    }, 3000);

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        fetchUserOrders();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [currentUser, userOrders, fetchUserOrders]);

  const handleToggleFavorite = (productId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    triggerHaptic('light');
    setFavorites((prev) => {
      const isFav = prev.includes(productId);
      const next = isFav ? prev.filter((id) => id !== productId) : [...prev, productId];
      try {
        localStorage.setItem('fs_favorites', JSON.stringify(next));
      } catch (err) {
        console.warn('Could not save favorites to localStorage', err);
      }
      return next;
    });
  };

  const handleSaveHeroImage = (newUrl: string) => {
    setHeroImage(newUrl);
    try {
      localStorage.setItem('fs_hero_image', newUrl);
    } catch (e) {
      console.warn('Could not save hero image to localStorage', e);
    }
  };

  const addRecentSearch = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setRecentSearches((prev) => {
      // Remove duplicate if exists (case-insensitive)
      const filtered = prev.filter((item) => item.toLowerCase() !== trimmed.toLowerCase());
      // Keep at most 3 items, newest at front
      const updated = [trimmed, ...filtered].slice(0, 3);
      try {
        localStorage.setItem('fs_recent_searches', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  const removeRecentSearch = (term: string) => {
    setRecentSearches((prev) => {
      const updated = prev.filter((item) => item !== term);
      try {
        localStorage.setItem('fs_recent_searches', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  const clearAllRecentSearches = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem('fs_recent_searches');
    } catch {
      // ignore
    }
  };

  const handleLanguageChange = (newLang: Language) => {
    setLang(newLang);
    localStorage.setItem('lang', newLang);
  };

  const handleSimpleModeChange = (val: boolean) => {
    setIsSimple(val);
    localStorage.setItem('is_simple', val ? 'true' : 'false');
  };

  const handleAuthSuccess = (user: UserProfile) => {
    setCurrentUser(user);
    fetchUserOrders();
  };

  const handleLogout = async () => {
    await db.logout();
    previousStatusesRef.current = {};
    setCurrentUser(null);
    setUserOrders([]);
    selectTab('home');
  };

  // Cart Operations (with Live Stock Enforcement + Haptic Feedback)
  const handleAddToCart = (product: Product) => {
    const liveProduct = products.find((p) => p.id === product.id) || product;
    const totalInCartForProduct = cart
      .filter((item) => item.product.id === liveProduct.id)
      .reduce((sum, item) => sum + item.quantity, 0);

    if (liveProduct.stock <= 0) {
      showStockAlert(
        lang === 'th'
          ? `ขออภัย "${liveProduct.nameTh}" สินค้าหมดชั่วคราว`
          : `Sorry, "${liveProduct.nameEn}" is currently out of stock.`
      );
      return;
    }

    if (totalInCartForProduct >= liveProduct.stock) {
      showStockAlert(
        lang === 'th'
          ? `ขออภัย "${liveProduct.nameTh}" เหลือในคลัง ${liveProduct.stock} ชิ้น`
          : `Only ${liveProduct.stock} of "${liveProduct.nameEn}" available in stock.`
      );
      return;
    }

    triggerHaptic('medium');
    const isBeverageItem =
      liveProduct.isBeverage ||
      ['beverages', 'soymilk', 'milk', 'drinks', 'ginger'].includes(liveProduct.category);
    const rawOpt = selectedBevOptions[liveProduct.id] || {
      temperature: 'hot' as const,
      toppings: 'none' as const,
    };
    const normalizedToppings =
      rawOpt.toppings === 'with' && rawOpt.selectedToppings?.length
        ? [...rawOpt.selectedToppings].sort()
        : undefined;
    const options: CartItem['options'] | undefined = isBeverageItem
      ? {
          temperature: rawOpt.temperature,
          toppings: rawOpt.toppings,
          ...(normalizedToppings ? { selectedToppings: normalizedToppings } : {}),
        }
      : undefined;

    setCart((prevCart) => {
      const existingIdx = prevCart.findIndex(
        (item) =>
          item.product.id === liveProduct.id &&
          JSON.stringify(item.options) === JSON.stringify(options)
      );

      if (existingIdx !== -1) {
        const newCart = [...prevCart];
        newCart[existingIdx] = {
          ...newCart[existingIdx],
          product: liveProduct,
          quantity: newCart[existingIdx].quantity + 1,
        };
        return newCart;
      } else {
        return [
          ...prevCart,
          { product: liveProduct, quantity: 1, vesselDiscount: false, options },
        ];
      }
    });

    // Provide declarative visual sensory feedback via React state
    setRecentlyAddedIds((prev) => ({ ...prev, [liveProduct.id]: true }));
    if (addFeedbackTimersRef.current[liveProduct.id]) {
      window.clearTimeout(addFeedbackTimersRef.current[liveProduct.id]);
    }
    addFeedbackTimersRef.current[liveProduct.id] = window.setTimeout(() => {
      setRecentlyAddedIds((prev) => {
        if (!prev[liveProduct.id]) return prev;
        const next = { ...prev };
        delete next[liveProduct.id];
        return next;
      });
    }, 1200);
  };

  const handleUpdateCartQuantity = (productId: string, options: CartItem['options'], delta: number) => {
    if (delta > 0) {
      const liveProduct = products.find((p) => p.id === productId);
      if (liveProduct) {
        const totalInCart = cart
          .filter((i) => i.product.id === productId)
          .reduce((s, i) => s + i.quantity, 0);
        if (totalInCart + delta > liveProduct.stock) {
          showStockAlert(
            lang === 'th'
              ? `สต็อก "${liveProduct.nameTh}" คงเหลือ ${liveProduct.stock} ชิ้น`
              : `Stock limit reached for "${liveProduct.nameEn}" (${liveProduct.stock} left).`
          );
          return;
        }
      }
    }

    triggerHaptic('light');
    setCart((prevCart) => {
      const idx = prevCart.findIndex(
        (item) =>
          item.product.id === productId &&
          JSON.stringify(item.options) === JSON.stringify(options)
      );

      if (idx === -1) return prevCart;

      const newCart = [...prevCart];
      const newQty = newCart[idx].quantity + delta;

      if (newQty <= 0) {
        newCart.splice(idx, 1);
      } else {
        newCart[idx] = { ...newCart[idx], quantity: newQty };
      }
      return newCart;
    });
  };

  const handleClearCart = () => {
    setCart([]);
  };

  // Reorder items from a previous order into current cart (respecting live stock)
  const handleReorder = (order: Order) => {
    let addedAny = false;
    let cappedAny = false;

    setCart((prevCart) => {
      const updated = [...prevCart];
      order.items.forEach((item) => {
        const existingProduct = products.find((p) => p.id === item.productId) || {
          id: item.productId,
          nameTh: item.nameTh,
          nameEn: item.nameEn,
          price: item.price,
          category: 'snacks' as Category,
          stock: 99,
          image: '/images/chiangmai-bag.png',
          isBeverage: !!item.options,
        };

        const alreadyInCart = updated
          .filter((ci) => ci.product.id === item.productId)
          .reduce((sum, ci) => sum + ci.quantity, 0);
        const remainingStock = Math.max(0, existingProduct.stock - alreadyInCart);
        const qtyToAdd = Math.min(item.quantity, remainingStock);

        if (qtyToAdd <= 0) {
          cappedAny = true;
          return;
        }
        if (qtyToAdd < item.quantity) {
          cappedAny = true;
        }

        addedAny = true;
        const existingIdx = updated.findIndex(
          (ci) =>
            ci.product.id === item.productId &&
            JSON.stringify(ci.options) === JSON.stringify(item.options)
        );

        if (existingIdx !== -1) {
          updated[existingIdx] = {
            ...updated[existingIdx],
            quantity: updated[existingIdx].quantity + qtyToAdd,
          };
        } else {
          updated.push({
            product: existingProduct,
            quantity: qtyToAdd,
            vesselDiscount: item.vesselDiscount || false,
            options: item.options,
          });
        }
      });
      return updated;
    });

    if (!addedAny) {
      showStockAlert(
        lang === 'th'
          ? 'ขออภัย เมนูในออเดอร์นี้สินค้าหมดชั่วคราว'
          : 'Sorry, items in this order are currently out of stock.'
      );
      return;
    }

    if (cappedAny) {
      showStockAlert(
        lang === 'th'
          ? 'ปรับจำนวนบางรายการตามสต็อกคงเหลือล่าสุดแล้ว'
          : 'Some quantities were adjusted to match available stock.'
      );
    } else {
      triggerHaptic('medium');
    }

    setIsCartOpen(true);
  };

  // Helper to check if an order's createdAt is within chosen filter range
  const isWithinDateRange = (createdAt: string, range: 'all' | 'today' | '7days' | '30days') => {
    if (range === 'all') return true;
    const orderDate = new Date(createdAt);
    if (isNaN(orderDate.getTime())) return true;
    const now = new Date();

    if (range === 'today') {
      return (
        orderDate.getFullYear() === now.getFullYear() &&
        orderDate.getMonth() === now.getMonth() &&
        orderDate.getDate() === now.getDate()
      );
    }

    const diffMs = now.getTime() - orderDate.getTime();
    if (range === '7days') {
      return diffMs >= 0 && diffMs <= 7 * 24 * 60 * 60 * 1000;
    }
    if (range === '30days') {
      return diffMs >= 0 && diffMs <= 30 * 24 * 60 * 60 * 1000;
    }
    return true;
  };

  // Update state when feedback is saved for an order
  const handleFeedbackSaved = (orderId: string, feedback: OrderFeedback) => {
    setUserOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, feedback } : o))
    );
  };

  // Handle drink options & selected toppings
  const handleOptionChange = (
    productId: string,
    key: 'temperature' | 'toppings' | 'selectedToppings',
    value: 'hot' | 'cold' | 'none' | 'with' | string[]
  ) => {
    setSelectedBevOptions((prev) => {
      const current = prev[productId] || { temperature: 'hot', toppings: 'none' };
      if (key === 'toppings' && value === 'none') {
        return {
          ...prev,
          [productId]: {
            temperature: current.temperature,
            toppings: 'none',
            selectedToppings: [],
          },
        };
      }
      if (key === 'toppings' && value === 'with') {
        const nextToppings =
          current.selectedToppings && current.selectedToppings.length > 0
            ? current.selectedToppings
            : ['topping-1'];
        return {
          ...prev,
          [productId]: {
            ...current,
            toppings: 'with',
            selectedToppings: nextToppings,
          },
        };
      }
      if (key === 'selectedToppings' && Array.isArray(value)) {
        return {
          ...prev,
          [productId]: {
            ...current,
            selectedToppings: [...value].sort(),
          },
        };
      }
      return {
        ...prev,
        [productId]: {
          ...current,
          [key]: value,
        },
      };
    });
  };

  const handleToggleProfilePush = async () => {
    if (fcmBusy) return;
    setFcmBusy(true);
    triggerHaptic('light');
    try {
      if (fcmPushEnabled) {
        await disableOrderPushNotifications();
        setFcmPushEnabled(false);
        setFcmPermission(getPushPermissionState());
      } else {
        const res = await enableOrderPushNotifications();
        setFcmPermission(res.permission);
        setFcmPushEnabled(res.ok);
        if (res.ok) {
          await sendTestLockScreenAlert(lang);
        }
      }
    } finally {
      setFcmBusy(false);
    }
  };

  // Render a single product card with live stock + favorite heart toggle + visual badges
  const renderProductCard = (p: Product) => {
    const inCartQty = cart
      .filter((item) => item.product.id === p.id)
      .reduce((sum, item) => sum + item.quantity, 0);

    return (
      <ProductCard
        key={p.id}
        product={p}
        inCartQty={inCartQty}
        isSimple={isSimple}
        lang={lang}
        isFavorite={favorites.includes(p.id)}
        isHighlighted={highlightedProductId === p.id}
        justAdded={Boolean(recentlyAddedIds[p.id])}
        onToggleFavorite={handleToggleFavorite}
        onAddToCart={handleAddToCart}
        bevOptions={selectedBevOptions[p.id]}
        onOptionChange={handleOptionChange}
      />
    );
  };

  const agentConcierge = useMemo(
    () => getAgenticRecommendation(products, userOrders, favorites),
    [products, userOrders, favorites]
  );

  const recurringQuickReorder = useMemo(
    () => (currentUser ? getRecurringOrderSuggestion(products, userOrders) : null),
    [currentUser, products, userOrders]
  );

  const kitchenWindowStatus = useMemo(
    () =>
      getKitchenWindowStatus(
        kitchenOrders,
        getStoreSettings().fulfillment?.averageWaitMinutes || 15
      ),
    [kitchenOrders]
  );

  const handleQuickReorderFavorites = () => {
    if (!recurringQuickReorder) return;
    let addedAny = false;
    let cappedAny = false;

    setCart((prevCart) => {
      const updated = [...prevCart];
      recurringQuickReorder.items.forEach(({ product, suggestedQty, options }) => {
        const liveProduct = products.find((p) => p.id === product.id) || product;
        const alreadyInCart = updated
          .filter((ci) => ci.product.id === liveProduct.id)
          .reduce((sum, ci) => sum + ci.quantity, 0);
        const remainingStock = Math.max(0, liveProduct.stock - alreadyInCart);
        const qtyToAdd = Math.min(suggestedQty, remainingStock);

        if (qtyToAdd <= 0) {
          cappedAny = true;
          return;
        }
        if (qtyToAdd < suggestedQty) {
          cappedAny = true;
        }

        addedAny = true;
        const isBeverageItem =
          liveProduct.isBeverage ||
          ['beverages', 'soymilk', 'milk', 'drinks', 'ginger'].includes(liveProduct.category);
        const resolvedOptions = isBeverageItem
          ? options || { temperature: 'hot', toppings: 'none' }
          : undefined;

        const existingIdx = updated.findIndex(
          (ci) =>
            ci.product.id === liveProduct.id &&
            JSON.stringify(ci.options) === JSON.stringify(resolvedOptions)
        );

        if (existingIdx !== -1) {
          updated[existingIdx] = {
            ...updated[existingIdx],
            product: liveProduct,
            quantity: updated[existingIdx].quantity + qtyToAdd,
          };
        } else {
          updated.push({
            product: liveProduct,
            quantity: qtyToAdd,
            vesselDiscount: false,
            options: resolvedOptions,
          });
        }
      });
      return updated;
    });

    if (!addedAny) {
      showStockAlert(
        lang === 'th'
          ? 'ขออภัย เมนูประจำของคุณในขณะนี้สินค้าหมดสต็อกชั่วคราว'
          : 'Sorry, your recurring favorites are currently out of stock.'
      );
      return;
    }

    if (cappedAny) {
      showStockAlert(
        lang === 'th'
          ? 'เพิ่มเมนูประจำแล้ว (ปรับจำนวนบางรายการตามสต็อกคงเหลือ)'
          : 'Added favorites (some quantities adjusted for available stock).'
      );
    } else {
      triggerHaptic('medium');
    }

    setQuickReorderJustAdded(true);
    setTimeout(() => setQuickReorderJustAdded(false), 3500);
  };

  // Quick menu navigation helpers
  const handleOpenCategoryMenuFromThumb = () => {
    skipNextTopScrollRef.current = true;
    setActiveTab('menu');
    setTimeout(() => {
      const el = document.getElementById('category-dropdown-container');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const handleFocusSearchFromThumb = () => {
    skipNextTopScrollRef.current = true;
    setActiveTab('menu');
    setTimeout(() => {
      const input = document.getElementById('menu-search-input') as HTMLInputElement;
      input?.focus();
      input?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  };

  // Semantic Natural-Language & Dietary Intent Search + Substring Search (Memoized)
  const query = searchQuery.trim().toLowerCase();
  const searchIntent = useMemo(
    () => resolveSmartSearchIntent(searchQuery, products),
    [searchQuery, products]
  );
  const searchedProducts = useMemo(() => {
    if (!query) return products;
    return products.filter((p) => {
      if (searchIntent?.matchedIds.has(p.id)) return true;
      const matchNameTh = p.nameTh?.toLowerCase().includes(query);
      const matchNameEn = p.nameEn?.toLowerCase().includes(query);
      const matchDescTh = p.descriptionTh?.toLowerCase().includes(query);
      const matchDescEn = p.descriptionEn?.toLowerCase().includes(query);
      return matchNameTh || matchNameEn || matchDescTh || matchDescEn;
    });
  }, [products, query, searchIntent]);

  const MENU_CATEGORIES: { id: Category; labelKey: keyof typeof t; icon: string; color: string; badgeColor: string }[] = [
    { id: 'snacks', labelKey: 'catSnacks', icon: '🥢', color: 'bg-amber-500 text-white border-amber-500 ring-2 ring-amber-500/30', badgeColor: 'text-amber-600 bg-amber-50 dark:bg-amber-950/40 border-amber-500/20' },
    { id: 'soymilk', labelKey: 'catSoymilk', icon: '🥛', color: 'bg-sky-500 text-white border-sky-500 ring-2 ring-sky-500/30', badgeColor: 'text-sky-600 bg-sky-50 dark:bg-sky-950/40 border-sky-500/20' },
    { id: 'milk', labelKey: 'catMilk', icon: '🍶', color: 'bg-indigo-500 text-white border-indigo-500 ring-2 ring-indigo-500/30', badgeColor: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 border-indigo-500/20' },
    { id: 'drinks', labelKey: 'catDrinks', icon: '🧋', color: 'bg-orange-500 text-white border-orange-500 ring-2 ring-orange-500/30', badgeColor: 'text-orange-600 bg-orange-50 dark:bg-orange-950/40 border-orange-500/20' },
    { id: 'ginger', labelKey: 'catGinger', icon: '🫚', color: 'bg-emerald-500 text-white border-emerald-500 ring-2 ring-emerald-500/30', badgeColor: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500/20' },
    { id: 'toast', labelKey: 'catToast', icon: '🍞', color: 'bg-yellow-500 text-white border-yellow-500 ring-2 ring-yellow-500/30', badgeColor: 'text-yellow-600 bg-yellow-50 dark:bg-yellow-950/40 border-yellow-500/20' },
    { id: 'sauces', labelKey: 'catSauces', icon: '🍯', color: 'bg-teal-500 text-white border-teal-500 ring-2 ring-teal-500/30', badgeColor: 'text-teal-600 bg-teal-50 dark:bg-teal-950/40 border-teal-500/20' },
    { id: 'toppings', labelKey: 'catToppings', icon: '✨', color: 'bg-purple-500 text-white border-purple-500 ring-2 ring-purple-500/30', badgeColor: 'text-purple-600 bg-purple-50 dark:bg-purple-950/40 border-purple-500/20' },
    { id: 'bags', labelKey: 'catBags', icon: '🛍️', color: 'bg-rose-500 text-white border-rose-500 ring-2 ring-rose-500/30', badgeColor: 'text-rose-600 bg-rose-50 dark:bg-rose-950/40 border-rose-500/20' },
  ];

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col transition-colors duration-300 relative selection:bg-rose-500/20 selection:text-rose-600">
      
      {/* MINIMAL LIQUID GLASS TOP NAVIGATION BAR */}
      <header className="sticky top-0 z-40 w-full liquid-glass-surface border-b border-slate-200/60 dark:border-white/10 pt-safe px-safe transition-colors">
        <div className="max-w-6xl w-full min-w-0 mx-auto h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          
          {/* Left: Concise Brand Wordmark & Live Kitchen Dot */}
          <button
            type="button"
            onClick={() => {
              selectTab('home');
            }}
            className="flex items-center gap-2.5 cursor-pointer active:scale-95 transition-transform group min-h-[44px] min-w-0 pr-1 text-left"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-gradient-to-br from-rose-500 to-rose-600 flex items-center justify-center text-white shadow-md shadow-rose-500/25 flex-shrink-0">
              <Coffee className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="leading-tight min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-black text-sm tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                  {lang === 'th' ? 'วันชัย' : 'Wanchai'}
                </span>
                <span className="hidden xs:inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap truncate">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0" />
                  {lang === 'th' ? 'วัวลาย ซ.2' : 'Wua Lai'}
                </span>
              </div>
              <p className="text-[10px] font-semibold text-rose-500 dark:text-rose-400 hidden sm:block whitespace-nowrap truncate">
                {lang === 'th' ? 'น้ำเต้าหู้ & ปาท่องโก๋' : 'Soy Milk & Pa Thong Ko'}
              </p>
            </div>
          </button>

          {/* Center: Clean Desktop Primary Navigation (lg+) */}
          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-1 bg-slate-200/50 dark:bg-slate-900/60 p-1 rounded-2xl border border-white/60 dark:border-white/10">
            {[
              { id: 'home' as const, label: t.navHome, icon: HomeIcon },
              { id: 'menu' as const, label: t.navMenu, icon: Coffee },
              { id: 'recipes' as const, label: t.navRecipes, icon: ChefHat },
              { id: 'bestsellers' as const, label: t.navBestSellers, icon: Flame },
              { id: 'map' as const, label: t.navMap, icon: MapPin },
            ].map((item) => {
              const Icon = item.icon;
              const isActive =
                activeTab === item.id || (item.id === 'bestsellers' && activeTab === 'bags');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTab(item.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${item.id === 'bestsellers' && isActive ? 'text-amber-500' : ''}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
            {currentUser?.isAdmin && (
              <button
                type="button"
                onClick={() => selectTab('admin')}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === 'admin'
                    ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                <span>{t.navAdmin}</span>
              </button>
            )}
          </nav>

          {/* Right: Streamlined Actions + Top-Right Slide-Out Menu Trigger (< lg) */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={handleFocusSearchFromThumb}
              title={t.navSearch}
              aria-label={t.navSearch}
              className="min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-2xl bg-white/70 dark:bg-slate-900/70 hover:bg-white dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-all active:scale-95 cursor-pointer border border-slate-200/70 dark:border-white/10 flex items-center justify-center gap-1.5"
            >
              <Search className="w-4 h-4" />
              <span className="hidden xl:inline text-xs font-bold whitespace-nowrap">{t.navSearch}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setIsCartOpen(true);
              }}
              className="min-h-[44px] px-3 sm:px-3.5 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-black text-xs transition-all active:scale-95 cursor-pointer shadow-sm shadow-rose-500/25 flex items-center gap-2 whitespace-nowrap tabular-nums"
              title={t.cart}
              aria-label={t.cart}
            >
              <div className="relative">
                <ShoppingBag className="w-4 h-4" />
                {cart.length > 0 && (
                  <span className="absolute -top-2 -right-2 bg-white text-rose-600 text-[9px] font-black min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center shadow-xs">
                    {cart.reduce((sum, item) => sum + item.quantity, 0)}
                  </span>
                )}
              </div>
              <span className="hidden sm:inline">
                ฿{cart.reduce((sum, item) => sum + (getCartItemUnitPrice(item) - (item.vesselDiscount ? 2 : 0)) * item.quantity, 0)}
              </span>
            </button>

            {/* Desktop Utility Cluster (lg+) */}
            <div className="hidden lg:flex items-center gap-1 bg-white/60 dark:bg-slate-900/60 p-1 rounded-2xl border border-slate-200/70 dark:border-white/10">
              <SimpleModeToggle
                isSimple={isSimple}
                onChange={handleSimpleModeChange}
                lang={lang}
              />
              <LanguageToggle
                lang={lang}
                onChange={handleLanguageChange}
              />
              <ThemeToggle />
              <button
                type="button"
                onClick={handleToggleHaptics}
                title={
                  hapticsEnabled
                    ? lang === 'th' ? 'ระบบสั่นตอบสนอง: เปิด' : 'Haptic Feedback: ON'
                    : lang === 'th' ? 'ระบบสั่นตอบสนอง: ปิด' : 'Haptic Feedback: OFF'
                }
                aria-label="Toggle Haptic Feedback"
                className={`p-2 rounded-xl transition-all active:scale-95 cursor-pointer ${
                  hapticsEnabled
                    ? 'text-rose-500 bg-rose-500/10'
                    : 'text-slate-400 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsStoreSettingsOpen(true)}
                title={lang === 'th' ? "ตั้งค่าพร้อมเพย์และเวลาเตรียมอาหาร" : "Store, PromptPay & Wait Time Settings"}
                aria-label={lang === 'th' ? "ตั้งค่าร้าน" : "Store Settings"}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-all active:scale-95 cursor-pointer"
              >
                <SettingsIcon className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Desktop Profile / Sign In (lg+) */}
            <div className="hidden lg:block">
              {currentUser ? (
                <button
                  type="button"
                  onClick={() => selectTab('profile')}
                  className={`min-h-[42px] flex items-center gap-2 px-3 py-1 rounded-2xl font-bold text-xs transition-all cursor-pointer border ${
                    activeTab === 'profile'
                      ? 'bg-rose-500 text-white border-rose-500 shadow-sm shadow-rose-500/25'
                      : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 border-rose-500/20'
                  }`}
                  title={`${currentUser.displayName} (${currentUser.provider})`}
                >
                  <img
                    src={currentUser.photoURL || '/images/patongko-soy.png'}
                    alt={currentUser.displayName}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const target = e.currentTarget;
                      if (!target.dataset.fallbackApplied) {
                        target.dataset.fallbackApplied = '1';
                        target.src = '/images/patongko-soy.png';
                      }
                    }}
                    className="w-6 h-6 rounded-full object-cover ring-1 ring-white/50"
                  />
                  <span className="max-w-[84px] truncate">{currentUser.displayName.split(' ')[0]}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen(true)}
                  className="min-h-[42px] px-3.5 rounded-2xl bg-slate-900 hover:bg-black dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-black text-xs transition-all active:scale-95 cursor-pointer shadow-sm flex items-center gap-1.5 whitespace-nowrap"
                  title="OAuth 2.0 Login / Demo Admin"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t.login}</span>
                </button>
              )}
            </div>

            {/* Mobile & Tablet (< lg): Clean Top-Right Slide-Out Menu Trigger */}
            <button
              type="button"
              onClick={() => setIsMobileNavOpen(true)}
              aria-expanded={isMobileNavOpen}
              aria-controls="mobile-slide-out-menu"
              aria-label={t.quickMenu || 'Open Menu & Settings'}
              className="lg:hidden min-h-[44px] min-w-[44px] px-2.5 rounded-2xl bg-white/75 dark:bg-slate-900/75 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-white/10 hover:bg-white dark:hover:bg-slate-800 transition-all active:scale-95 cursor-pointer flex items-center justify-center relative"
            >
              <Menu className="w-5 h-5" />
              {currentUser && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* MOBILE & TABLET SLIDE-OUT MENU DRAWER (Consolidated secondary actions from top-right) */}
      {isMobileNavOpen && (
        <div
          id="mobile-slide-out-menu"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'th' ? 'เมนูและการตั้งค่า' : 'Menu & Settings'}
          className="lg:hidden fixed inset-0 z-50 flex justify-end"
        >
          {/* Frosted Backdrop */}
          <div
            onClick={() => setIsMobileNavOpen(false)}
            className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs animate-in fade-in duration-200"
          />

          {/* Slide-Out Liquid Glass Panel */}
          <aside className="relative z-10 w-[min(86vw,340px)] h-full liquid-glass-drawer pt-safe pb-safe px-5 flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-250">
            <div className="space-y-5 py-3">
              {/* Drawer Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-rose-500 text-white flex items-center justify-center shadow-sm">
                    <Coffee className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-black text-sm text-slate-900 dark:text-white leading-tight">
                      {lang === 'th' ? 'เมนู & ตั้งค่า' : 'Menu & Settings'}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {lang === 'th' ? 'วันชัย · วัวลาย ซอย 2' : 'Wanchai · Wua Lai Soi 2'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileNavOpen(false)}
                  aria-label={lang === 'th' ? 'ปิดเมนู' : 'Close menu'}
                  className="min-h-[44px] min-w-[44px] rounded-2xl bg-slate-100/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-rose-500 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Account Card */}
              <div className="p-3.5 rounded-2xl bg-slate-100/75 dark:bg-slate-900/75 border border-slate-200/70 dark:border-white/10 space-y-3">
                {currentUser ? (
                  <>
                    <div className="flex items-center gap-3">
                      <img
                        src={currentUser.photoURL || '/images/patongko-soy.png'}
                        alt={currentUser.displayName}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const target = e.currentTarget;
                          if (!target.dataset.fallbackApplied) {
                            target.dataset.fallbackApplied = '1';
                            target.src = '/images/patongko-soy.png';
                          }
                        }}
                        className="w-11 h-11 rounded-2xl object-cover ring-2 ring-rose-500/25"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-black text-sm text-slate-900 dark:text-white truncate">
                          {currentUser.displayName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {currentUser.email || currentUser.provider}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          selectTab('profile');
                        }}
                        className="min-h-[42px] px-3 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <User className="w-3.5 h-3.5" />
                        <span>{t.navProfile}</span>
                      </button>
                      {currentUser.isAdmin ? (
                        <button
                          type="button"
                          onClick={() => {
                            selectTab('admin');
                          }}
                          className="min-h-[42px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>{t.navAdmin}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            handleLogout();
                            setIsMobileNavOpen(false);
                          }}
                          className="min-h-[42px] px-3 rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5 text-rose-500" />
                          <span>{t.logout}</span>
                        </button>
                      )}
                    </div>
                    {currentUser.isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          handleLogout();
                          setIsMobileNavOpen(false);
                        }}
                        className="w-full min-h-[40px] px-3 rounded-xl bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5 text-rose-500" />
                        <span>{t.logout}</span>
                      </button>
                    )}
                  </>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold text-slate-800 dark:text-white">
                        {lang === 'th' ? 'บัญชีสมาชิก & สะสมแต้ม' : 'Member & Rewards'}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {lang === 'th' ? 'Google, Apple, LINE หรือ Admin' : 'Google, Apple, LINE or Admin'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAuthModalOpen(true);
                        setIsMobileNavOpen(false);
                      }}
                      className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>{t.login}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Display & Accessibility Controls */}
              <div className="space-y-2.5">
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 px-1">
                  {lang === 'th' ? 'การแสดงผลและการใช้งาน' : 'Display & Accessibility'}
                </p>
                <div className="p-3 rounded-2xl bg-slate-100/75 dark:bg-slate-900/75 border border-slate-200/70 dark:border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {lang === 'th' ? 'ภาษา & ธีมสี' : 'Language & Theme'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <LanguageToggle lang={lang} onChange={handleLanguageChange} />
                      <ThemeToggle />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {lang === 'th' ? 'โหมดตัวอักษรใหญ่' : 'Senior Simple Mode'}
                    </span>
                    <SimpleModeToggle
                      isSimple={isSimple}
                      onChange={handleSimpleModeChange}
                      lang={lang}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {lang === 'th' ? 'ระบบสั่นสัมผัส (Haptics)' : 'Mobile Haptic Feedback'}
                    </span>
                    <button
                      type="button"
                      onClick={handleToggleHaptics}
                      className={`min-h-[34px] px-3 rounded-xl text-[11px] font-black flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                        hapticsEnabled
                          ? 'bg-rose-500 text-white shadow-xs'
                          : 'bg-white/80 dark:bg-slate-800 text-slate-500 border border-slate-200/70 dark:border-slate-700'
                      }`}
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>{hapticsEnabled ? (lang === 'th' ? 'เปิด' : 'ON') : (lang === 'th' ? 'ปิด' : 'OFF')}</span>
                    </button>
                  </div>
                  <div className="space-y-1.5 pt-2 border-t border-slate-200/60 dark:border-white/10">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
                      {lang === 'th' ? 'ตำแหน่งปุ่มนำทางมือเดียว (ด้านล่าง)' : 'One-Hand Bottom Dock Alignment'}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5 bg-white/80 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/60 dark:border-white/10">
                      {(['left', 'center', 'right'] as const).map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => handleThumbReachChange(pos)}
                          className={`min-h-[36px] rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                            thumbReach === pos
                              ? 'bg-rose-500 text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                        >
                          {pos === 'left'
                            ? lang === 'th' ? 'ซ้าย' : 'Left'
                            : pos === 'center'
                            ? lang === 'th' ? 'กลาง' : 'Center'
                            : lang === 'th' ? 'ขวา' : 'Right'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Actions & Store Config */}
              <div className="space-y-2">
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 px-1">
                  {lang === 'th' ? 'ทางลัด & ตั้งค่าร้าน' : 'Shortcuts & Store Config'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    selectTab('recipes');
                    setIsMobileNavOpen(false);
                  }}
                  className="w-full min-h-[46px] px-3.5 rounded-2xl bg-slate-100/75 dark:bg-slate-900/75 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/70 dark:border-white/10 text-left flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <ChefHat className="w-4 h-4 text-rose-500" />
                    <span>{lang === 'th' ? 'สูตรอาหารเช้าน้ำเต้าหู้ & ปาท่องโก๋' : 'Breakfast Recipes & Catalog Links'}</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleOpenCategoryMenuFromThumb();
                    setIsMobileNavOpen(false);
                  }}
                  className="w-full min-h-[46px] px-3.5 rounded-2xl bg-slate-100/75 dark:bg-slate-900/75 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/70 dark:border-white/10 text-left flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Coffee className="w-4 h-4 text-rose-500" />
                    <span>{lang === 'th' ? 'เลือกหมวดหมู่เมนูทั้งหมด' : 'Browse Menu Categories'}</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsStoreSettingsOpen(true);
                    setIsMobileNavOpen(false);
                  }}
                  className="w-full min-h-[46px] px-3.5 rounded-2xl bg-slate-100/75 dark:bg-slate-900/75 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/70 dark:border-white/10 text-left flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <SettingsIcon className="w-4 h-4 text-amber-500" />
                    <span>{lang === 'th' ? 'ตั้งค่าพร้อมเพย์ & เวลาเตรียมร้าน' : 'Store PromptPay & Wait Time'}</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </button>
              </div>
            </div>

            {/* Footer: Pickup Branch & Hotline */}
            <div className="pt-4 border-t border-slate-200/70 dark:border-white/10 space-y-2.5">
              <div className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                <MapPin className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-800 dark:text-white">
                    {lang === 'th' ? 'สาขาถนนวัวลาย ซอย 2' : 'Wua Lai Road Soi 2'}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {lang === 'th' ? 'เปิดบริการ: เช้า 06:00-11:00 • เย็น 16:00-22:00' : 'Hours: 06:00-11:00 • 16:00-22:00'}
                  </p>
                </div>
              </div>
              <a
                href="tel:0895567890"
                className="w-full min-h-[44px] px-4 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 font-black text-xs flex items-center justify-center gap-2 transition-colors"
              >
                <Phone className="w-4 h-4" />
                <span>{lang === 'th' ? 'โทรสอบถามหน้าร้าน: 089-556-7890' : 'Call Branch: 089-556-7890'}</span>
              </a>
            </div>
          </aside>
        </div>
      )}

      {/* GLOBAL LIVE STOCK LIMIT NOTICE */}
      {stockNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 inset-x-4 sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-md z-50 liquid-glass-card border border-amber-500/40 bg-amber-500/15 text-amber-900 dark:text-amber-200 rounded-2xl px-4 py-3 shadow-xl flex items-center justify-between gap-2 text-xs font-extrabold"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />
            <span>{stockNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setStockNotice(null)}
            className="p-1 rounded-lg hover:bg-amber-500/20 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 px-3 sm:px-4 py-5 sm:py-6 max-w-6xl w-full min-w-0 mx-auto pb-28 lg:pb-12">
        
        {/* SIMPLE MODE HEADER GUIDE (For seniors & kids) */}
        {isSimple && (
          <div className="mb-6 p-4 sm:p-5 liquid-glass-card border-2 border-amber-500/80 rounded-3xl text-slate-800 dark:text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-md">
                <Accessibility className="w-7 h-7" />
              </div>
              <div>
                <h4 className="font-black text-base sm:text-lg">{t.seniorMode}</h4>
                <p className="text-xs sm:text-sm font-bold opacity-90 mt-0.5">
                  {lang === 'th'
                    ? 'ปุ่มใหญ่ อ่านง่าย เลือกร้อน/เย็น และกด "ใส่เครื่อง" ได้ทันที'
                    : 'Large high-contrast buttons. Tap any menu, pick Hot/Cold & With Toppings, then Add!'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleSimpleModeChange(false)}
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-black text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.normalMode}
            </button>
          </div>
        )}

        {/* TAB CONTENTS */}
        
        {/* TAB 1: HOME */}
        {activeTab === 'home' && (
          <div className="space-y-6 min-w-0">
            {/* MINIMALISTIC HERO WALL SHOWCASE */}
            <section
              aria-label={lang === 'th' ? 'ภาพปกหน้าร้านวันชัย' : 'Wanchai Storefront Hero'}
              className="relative w-full rounded-3xl overflow-hidden shadow-xl border border-white/40 dark:border-white/10 bg-slate-900 group min-h-[340px] sm:min-h-[420px] md:min-h-[460px] flex flex-col justify-between p-5 sm:p-7 md:p-9"
            >
              <img
                src={heroImage}
                alt={lang === 'th' ? 'วันชัย น้ำเต้าหู้ & ปาท่องโก๋ วัวลาย ซอย 2' : 'Wanchai Soy Milk & Pa Thong Ko Chiang Mai'}
                fetchPriority="high"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (!target.dataset.fallbackApplied) {
                    target.dataset.fallbackApplied = '1';
                    target.src = '/images/chiangmai-bag.png';
                  }
                }}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-1000 group-hover:scale-103"
              />
              {/* Clean bottom-weighted gradient scrim so hero photo breathes unobstructed */}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-slate-950/15 pointer-events-none" />

              {/* Subtle Top Utility Row (No bulky badges blocking imagery) */}
              <div className="relative z-10 flex items-center justify-between gap-3">
                <p className="text-[11px] sm:text-xs font-bold tracking-wider uppercase text-white/90 drop-shadow-xs">
                  {lang === 'th'
                    ? 'วันชัย · วัวลาย ซ.2 · 06:00–11:00 / 16:00–22:00'
                    : 'Wanchai · Wua Lai Soi 2 · 06:00–11:00 / 16:00–22:00'}
                </p>

                <button
                  type="button"
                  onClick={() => setIsHeroModalOpen(true)}
                  className="p-2.5 bg-slate-950/55 hover:bg-slate-950/80 text-white rounded-full backdrop-blur-md border border-white/20 transition-all active:scale-95 cursor-pointer flex-shrink-0"
                  title={t.editHeroImage}
                  aria-label={t.editHeroImage}
                >
                  <Camera className="w-4 h-4" />
                </button>
              </div>

              {/* Clean Minimal Bottom Headline & Single Clear CTA */}
              <div className="relative z-10 space-y-3.5 max-w-2xl mt-auto pt-12">
                <h1 className="text-2xl sm:text-4xl md:text-[2.6rem] font-black text-white leading-[1.12] tracking-tight drop-shadow-md text-balance">
                  {lang === 'th'
                    ? 'น้ำเต้าหู้คั้นสด & ปาท่องโก๋สะบัดน้ำมัน'
                    : 'Fresh Brass-Pot Soy Milk & Crisp Spun Pa Thong Ko.'}
                </h1>

                <p className="text-xs sm:text-sm text-slate-200/95 font-medium leading-relaxed max-w-xl">
                  {lang === 'th'
                    ? 'ถั่วเหลืองดอย Non-GMO 100% ปรุงร้อนตามออเดอร์ · พกแก้วมาเองลดทันที ฿2'
                    : '100% Non-GMO hill soybeans brewed to order · Bring your own cup to save ฿2.'}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => selectTab('menu')}
                    className="min-h-[44px] px-6 py-3 bg-rose-500 hover:bg-rose-600 text-white font-black rounded-2xl shadow-lg shadow-rose-500/30 transition-all flex items-center gap-2 active:scale-95 text-xs sm:text-sm cursor-pointer"
                  >
                    <span>{lang === 'th' ? 'สั่งเมนูหน้าร้าน' : 'Order Fresh Now'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => selectTab('bestsellers')}
                    className="min-h-[44px] px-4 py-3 text-white/95 hover:text-white font-bold text-xs sm:text-sm transition-colors cursor-pointer underline underline-offset-4 decoration-white/40 hover:decoration-white"
                  >
                    {lang === 'th' ? 'เมนูขายดียอดนิยม' : 'Best Sellers'}
                  </button>
                </div>
              </div>
            </section>

            {/* ELDER & KID 1-TAP EASY CATEGORY LAUNCHER + EASY MODE SWITCH */}
            <section
              aria-label={lang === 'th' ? 'ทางลัดสั่งด่วนสำหรับทุกคนในครอบครัว' : 'Quick Family & Elder Order Launcher'}
              className="liquid-glass-card rounded-3xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className={`font-black text-slate-900 dark:text-white tracking-tight ${isSimple ? 'text-xl' : 'text-base sm:text-lg'}`}>
                    {lang === 'th' ? 'เลือกสั่งง่ายๆ ใน 1 แตะ (ปุ่มใหญ่สำหรับผู้สูงอายุ & เด็ก)' : 'Quick 1-Tap Categories (Easy for Elders & Kids)'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {lang === 'th'
                      ? 'แตะหมวดหมู่ที่ต้องการเพื่อเปิดรายการทันที พร้อมปุ่มเลือกร้อน/เย็น และ "ใส่เครื่อง" ชัดเจน'
                      : 'Tap any category below to jump straight to items with clear Hot/Cold and With Toppings buttons.'}
                  </p>
                </div>

                {!isSimple && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      handleSimpleModeChange(true);
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-black text-xs flex items-center justify-center gap-2 shadow-sm shadow-amber-500/20 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Accessibility className="w-4 h-4" />
                    <span>{lang === 'th' ? 'เปิดโหมดปุ่มใหญ่ (ผู้สูงอายุ/เด็ก)' : 'Turn On Big-Button Easy Mode'}</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {[
                  { id: 'snacks' as const, icon: '🥢', th: 'ปาท่องโก๋', en: 'Pa Thong Ko' },
                  { id: 'soymilk' as const, icon: '🥛', th: 'น้ำเต้าหู้', en: 'Soy Milk' },
                  { id: 'milk' as const, icon: '🍶', th: 'นมสด', en: 'Fresh Milk' },
                  { id: 'drinks' as const, icon: '🧋', th: 'ชา & กาแฟ', en: 'Tea & Coffee' },
                  { id: 'ginger' as const, icon: '🫚', th: 'น้ำขิงเต้าฮวย', en: 'Ginger & Tofu' },
                  { id: 'toast' as const, icon: '🍞', th: 'ปังปิ้ง', en: 'Toast' },
                ].map((tile) => (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setMenuFilter(tile.id);
                      selectTab('menu');
                    }}
                    className={`${isSimple ? 'min-h-[82px] text-base' : 'min-h-[68px] text-xs sm:text-sm'} p-3 rounded-2xl bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-slate-800 border-2 border-slate-200/80 dark:border-slate-800 hover:border-rose-400 font-black text-slate-900 dark:text-white flex flex-col items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-2xs`}
                  >
                    <span className={isSimple ? 'text-2xl' : 'text-xl'} role="img" aria-hidden="true">
                      {tile.icon}
                    </span>
                    <span className="truncate max-w-full">{lang === 'th' ? tile.th : tile.en}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* 2B. QUICK REORDER SUGGESTION BADGE (Appears when customer has a recurring order pattern) */}
            {recurringQuickReorder && (
              <section
                aria-label={lang === 'th' ? 'สั่งซ้ำเมนูประจำของคุณ' : 'Quick Reorder Favorites'}
                className="liquid-glass-card rounded-3xl p-4 sm:p-5 border border-rose-500/25 bg-gradient-to-r from-rose-500/8 via-amber-500/5 to-transparent flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-black text-rose-600 dark:text-rose-400">
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'th' ? 'แนะนำสั่งซ้ำด่วน (Quick Reorder)' : 'Quick Reorder'}
                      </span>
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                      {lang === 'th'
                        ? `พบประวัติสั่งเมนูประจำ ${recurringQuickReorder.matchedOrdersCount} ครั้ง จาก ${recurringQuickReorder.totalOrdersAnalyzed} ออเดอร์`
                        : `Recurring across ${recurringQuickReorder.matchedOrdersCount} of ${recurringQuickReorder.totalOrdersAnalyzed} orders`}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {recurringQuickReorder.items.map((fav) => (
                      <div
                        key={fav.product.id}
                        className="flex items-center gap-2 pr-3 pl-1.5 py-1.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-white/10"
                      >
                        <img
                          src={fav.product.image}
                          alt={lang === 'th' ? fav.product.nameTh : fav.product.nameEn}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const target = e.currentTarget;
                            if (!target.dataset.fallbackApplied) {
                              target.dataset.fallbackApplied = '1';
                              target.src = '/images/patongko-soy.png';
                            }
                          }}
                          className="w-8 h-8 rounded-xl object-cover flex-shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-800 dark:text-white truncate max-w-[160px]">
                            {lang === 'th' ? fav.product.nameTh : fav.product.nameEn}{' '}
                            <span className="text-rose-500 tabular-nums">×{fav.suggestedQty}</span>
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                            ฿{(fav.product.price + calculateToppingsSurcharge(fav.options)) * fav.suggestedQty}
                            {fav.options
                              ? ` · ${
                                  fav.options.temperature === 'hot'
                                    ? lang === 'th' ? 'ร้อน' : 'Hot'
                                    : lang === 'th' ? 'เย็น' : 'Cold'
                                }${
                                  fav.options.toppings === 'with'
                                    ? fav.options.selectedToppings?.length
                                      ? ` (${formatSelectedToppings(fav.options.selectedToppings, lang, true)})`
                                      : lang === 'th' ? ' (+เครื่อง ฿5)' : ' (+Toppings ฿5)'
                                    : ''
                                }`
                              : ''}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={handleQuickReorderFavorites}
                    className={`min-h-[44px] px-4 py-2.5 rounded-2xl font-black text-xs flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer whitespace-nowrap tabular-nums shadow-md ${
                      quickReorderJustAdded
                        ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-emerald-500/20'
                        : 'bg-rose-500 hover:bg-rose-600 text-white shadow-rose-500/20'
                    }`}
                  >
                    {quickReorderJustAdded ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>{lang === 'th' ? 'ใส่ตะกร้าเรียบร้อย!' : 'Added to Cart!'}</span>
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-4 h-4" />
                        <span>
                          {lang === 'th'
                            ? `สั่งเมนูประจำในคลิกเดียว (฿${recurringQuickReorder.totalPrice})`
                            : `One-Tap Reorder (฿${recurringQuickReorder.totalPrice})`}
                        </span>
                      </>
                    )}
                  </button>

                  {quickReorderJustAdded && (
                    <button
                      type="button"
                      onClick={() => setIsCartOpen(true)}
                      className="min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-black text-xs transition-all active:scale-95 cursor-pointer whitespace-nowrap"
                    >
                      {lang === 'th' ? 'เปิดตะกร้า' : 'View Cart'}
                    </button>
                  )}
                </div>
              </section>
            )}

            {/* 3. SHORT, STRIKING EDITORIAL STATEMENT + LIVE KITCHEN WINDOW */}
            <div className="liquid-glass-card rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2.5 max-w-xl">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  <span>
                    {lang === 'th' ? kitchenWindowStatus.windowLabelTh : kitchenWindowStatus.windowLabelEn}
                  </span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-slate-500 dark:text-slate-400 font-bold normal-case tabular-nums">
                    {lang === 'th' ? kitchenWindowStatus.subLabelTh : kitchenWindowStatus.subLabelEn}
                  </span>
                </div>
                <h3 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-tight tracking-tight">
                  {lang === 'th'
                    ? 'ถั่วเหลืองดอย Non-GMO คั้นสดหม้อทองเหลือง ปาท่องโก๋สะบัดน้ำมัน 0% ไขมันทรานส์'
                    : 'Brass-Pot Non-GMO Soy Milk & Zero-Grease Spun Pa Thong Ko.'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {lang === 'th'
                    ? 'คั้นสดจากถั่วเหลืองเต็มเมล็ดทุกเช้า-เย็น ไม่ผสมน้ำ และไม่ใช้น้ำมันทอดซ้ำ'
                    : 'Whole highland soybeans pressed fresh every morning and evening—zero shortcuts, pure daily fuel.'}
                </p>
                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => selectTab('recipes')}
                    className="min-h-[42px] px-4 py-2 rounded-2xl bg-slate-900 hover:bg-black dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-black text-xs flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
                  >
                    <ChefHat className="w-4 h-4 text-rose-400 dark:text-rose-500" />
                    <span>{lang === 'th' ? 'ดูสูตรอาหารเช้ายอดฮิต (Recipes)' : 'Explore Breakfast Recipes'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => selectTab('menu')}
                    className="min-h-[42px] px-4 py-2 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-black text-xs transition-all cursor-pointer"
                  >
                    {lang === 'th' ? 'สั่งเมนูหน้าร้าน' : 'Browse Full Menu'}
                  </button>
                </div>
              </div>

              {/* Crisp Key Figures */}
              <div className="grid grid-cols-3 gap-3 sm:gap-5 border-t lg:border-t-0 lg:border-l border-slate-200/70 dark:border-white/10 pt-4 lg:pt-0 lg:pl-6 flex-shrink-0">
                <div className="space-y-0.5">
                  <div className="font-mono text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums">
                    100%
                  </div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {lang === 'th' ? 'ถั่วเหลือง Non-GMO' : 'Non-GMO Soy'}
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="font-mono text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 tabular-nums">
                    0%
                  </div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {lang === 'th' ? 'ไขมันทรานส์' : 'Trans Fat'}
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="font-mono text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                    -฿2
                  </div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    {lang === 'th' ? 'พกแก้วมาเอง' : 'Own Cup'}
                  </div>
                </div>
              </div>
            </div>

            {/* Simple Steps Guide */}
            <div className="liquid-glass-card rounded-3xl p-6 transition-all duration-300">
              <h3 className="text-lg font-black text-slate-800 dark:text-white mb-4">
                {t.easySteps}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-slate-50/80 dark:bg-slate-950/50 rounded-2xl space-y-1 border border-slate-200/60 dark:border-white/10">
                  <h4 className="font-extrabold text-xs text-rose-500">{t.step1}</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">{t.step1Desc}</p>
                </div>
                <div className="p-4 bg-slate-50/80 dark:bg-slate-950/50 rounded-2xl space-y-1 border border-slate-200/60 dark:border-white/10">
                  <h4 className="font-extrabold text-xs text-rose-500">{t.step2}</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">{t.step2Desc}</p>
                </div>
                <div className="p-4 bg-slate-50/80 dark:bg-slate-950/50 rounded-2xl space-y-1 border border-slate-200/60 dark:border-white/10">
                  <h4 className="font-extrabold text-xs text-rose-500">{t.step3}</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">{t.step3Desc}</p>
                </div>
              </div>
            </div>

            {/* Social Share & Map teaser (Apple DUO / Tablet 2-segment split grid) */}
            <div className="duo-split-grid">
              <SocialShare lang={lang} />
              <MapComponent lang={lang} />
            </div>
          </div>
        )}

        {/* TAB 2: MENU */}
        {activeTab === 'menu' && (
          <div className="space-y-6">
            {/* Search Input Bar & Recent Searches */}
            <div className="space-y-3">
              <div className="relative flex items-center">
                <div className="absolute left-4 pointer-events-none text-slate-400">
                  <Search className="w-4 h-4" />
                </div>
                <input
                  id="menu-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchQuery.trim()) {
                      addRecentSearch(searchQuery.trim());
                    }
                  }}
                  placeholder={t.searchPlaceholder}
                  className="w-full pl-11 pr-24 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs sm:text-sm text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500 shadow-sm transition-all"
                />
                <div className="absolute right-2.5 flex items-center gap-1">
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                      title={t.clearSearch}
                      aria-label={t.clearSearch}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (searchQuery.trim()) {
                        addRecentSearch(searchQuery.trim());
                      }
                    }}
                    className="px-3 py-1.5 bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold rounded-xl shadow-sm transition-all active:scale-95 cursor-pointer"
                  >
                    {lang === 'th' ? 'ค้นหา' : 'Search'}
                  </button>
                </div>
              </div>

              {/* Recent Searches (Stores and displays the last 3 items) */}
              {recentSearches.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="flex items-center gap-1 text-[11px] font-bold text-slate-400 dark:text-slate-500">
                    <Clock className="w-3.5 h-3.5" />
                    {t.recentSearches}:
                  </span>
                  {recentSearches.slice(0, 3).map((term) => (
                    <div
                      key={term}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-full font-medium text-xs hover:border-rose-400 hover:text-rose-500 shadow-sm transition-all group"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery(term);
                          addRecentSearch(term);
                        }}
                        className="cursor-pointer text-xs font-medium"
                      >
                        {term}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeRecentSearch(term);
                        }}
                        className="text-slate-300 dark:text-slate-600 hover:text-rose-500 transition-colors ml-0.5 cursor-pointer"
                        title={lang === 'th' ? 'ลบคำค้นหานี้' : 'Remove search term'}
                        aria-label={`Remove ${term}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={clearAllRecentSearches}
                    className="text-[10px] text-slate-400 hover:text-rose-500 transition-colors underline ml-1 cursor-pointer font-medium"
                  >
                    {t.clearSearch}
                  </button>
                </div>
              )}
              {/* Smart Intent Filter Suggestions */}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 mr-1 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-rose-500" />
                  <span>{lang === 'th' ? 'ค้นหาอัจฉริยะ:' : 'Smart Intents:'}</span>
                </span>
                {[
                  { q: lang === 'th' ? 'เจ' : 'vegan', labelTh: 'เมนูเจ / แพลนต์เบส', labelEn: 'Vegan / Plant-Based' },
                  { q: lang === 'th' ? 'ไม่หวาน' : 'no sugar', labelTh: 'หวานน้อย / ไม่เติมน้ำตาล', labelEn: 'Low / No Sugar' },
                  { q: lang === 'th' ? 'กรอบ' : 'crispy', labelTh: 'กรอบอุ่นยามเช้า', labelEn: 'Crispy Morning' },
                  { q: lang === 'th' ? 'ต่ำกว่า 25' : 'under 25', labelTh: 'ราคา ≤ ฿25', labelEn: 'Under ฿25' },
                ].map((intentChip) => (
                  <button
                    key={intentChip.q}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setSearchQuery(intentChip.q);
                      addRecentSearch(intentChip.q);
                    }}
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-xl border transition-all active:scale-95 cursor-pointer ${
                      searchQuery.trim().toLowerCase() === intentChip.q.toLowerCase()
                        ? 'bg-rose-500 text-white border-rose-500 shadow-2xs'
                        : 'bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-800 hover:border-rose-300'
                    }`}
                  >
                    {lang === 'th' ? intentChip.labelTh : intentChip.labelEn}
                  </button>
                ))}
              </div>
            </div>

            {/* Active search query status banner */}
            {query && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 rounded-2xl">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300 flex flex-wrap items-center gap-2">
                  <span>{t.searchResults}: </span>
                  <span className="text-rose-600 dark:text-rose-400 font-extrabold">"{searchQuery}"</span>
                  {searchIntent && (
                    <span className="text-[11px] font-black text-emerald-600 dark:text-emerald-400">
                      · {lang === 'th' ? searchIntent.intentTagTh : searchIntent.intentTagEn}
                    </span>
                  )}
                  <span className="text-slate-400 font-normal tabular-nums">({searchedProducts.length} {t.itemsCount})</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-xs font-bold text-rose-500 hover:text-rose-600 hover:underline cursor-pointer"
                >
                  {t.clearSearch}
                </button>
              </div>
            )}

            {/* Zero results state if search produces no matches */}
            {query && searchedProducts.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-100 dark:border-slate-800 text-center space-y-4 shadow-sm my-4">
                <div className="w-16 h-16 rounded-3xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto shadow-inner">
                  <Search className="w-8 h-8 text-slate-400" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-black text-lg text-slate-800 dark:text-white">
                    {t.noSearchResults}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                    {t.tryOtherKeywords}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="px-5 py-2.5 bg-rose-500 hover:bg-rose-600 text-white text-xs font-black rounded-xl transition-all shadow-md active:scale-95 cursor-pointer"
                >
                  {t.clearSearch}
                </button>
              </div>
            ) : (
              <>
                {/* Quick Big Category Tiles (Ultra-clear 1-tap category switcher, expanded in Easy Mode) */}
                <div className="space-y-3">
                  <div className={`grid gap-2 ${isSimple ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5' : 'grid-cols-3 sm:grid-cols-5 lg:grid-cols-10'}`}>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setMenuFilter('all');
                      }}
                      className={`${isSimple ? 'min-h-[54px] text-sm px-3' : 'min-h-[42px] text-xs px-2.5'} py-2 rounded-2xl font-black border flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                        menuFilter === 'all'
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-rose-300'
                      }`}
                    >
                      <span>✨</span>
                      <span className="truncate">{lang === 'th' ? 'ทั้งหมด' : 'All'}</span>
                    </button>
                    {MENU_CATEGORIES.map((catItem) => {
                      const isSel = menuFilter === catItem.id;
                      return (
                        <button
                          key={catItem.id}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            setMenuFilter(catItem.id);
                          }}
                          className={`${isSimple ? 'min-h-[54px] text-sm px-3' : 'min-h-[42px] text-xs px-2.5'} py-2 rounded-2xl font-black border flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                            isSel
                              ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-rose-300'
                          }`}
                        >
                          <span>{catItem.icon}</span>
                          <span className="truncate">{t[catItem.labelKey] as string}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Category Dropdown Selection */}
                  <div id="category-dropdown-container" className="pt-1 pb-1">
                    <CategoryDropdown
                      activeCategory={menuFilter}
                      onSelectCategory={(catId) => {
                        triggerHaptic('light');
                        setMenuFilter(catId as 'all' | 'favorites' | Category);
                      }}
                      searchedProducts={searchedProducts}
                      favoritesCount={favorites.length}
                      categories={MENU_CATEGORIES}
                      lang={lang}
                      isSimple={isSimple}
                    />
                  </div>
                </div>

                {/* Agentic Smart Concierge Card */}
                {agentConcierge && (
                  <div className="liquid-glass-card rounded-3xl p-4 sm:p-5 border border-rose-500/20 bg-gradient-to-r from-rose-500/8 via-amber-500/8 to-transparent flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <img
                        src={agentConcierge.product.image}
                        alt={lang === 'th' ? agentConcierge.product.nameTh : agentConcierge.product.nameEn}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const target = e.currentTarget;
                          if (!target.dataset.fallbackApplied) {
                            target.dataset.fallbackApplied = '1';
                            target.src = '/images/patongko-soy.png';
                          }
                        }}
                        className="w-14 h-14 rounded-2xl object-cover shadow-md flex-shrink-0"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <span className="inline-flex items-center gap-1 text-[10px] font-black text-rose-600 dark:text-rose-400 uppercase tracking-wider">
                          <Sparkles className="w-3 h-3" />
                          <span>{lang === 'th' ? agentConcierge.badgeTh : agentConcierge.badgeEn}</span>
                        </span>
                        <h4 className="font-black text-sm text-slate-900 dark:text-white truncate">
                          {lang === 'th' ? agentConcierge.titleTh : agentConcierge.titleEn}
                        </h4>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">
                          {lang === 'th' ? agentConcierge.reasonTh : agentConcierge.reasonEn}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddToCart(agentConcierge.product)}
                      className="min-h-[42px] px-4 py-2 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md shadow-rose-500/20 active:scale-95 transition-all cursor-pointer whitespace-nowrap flex-shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        {lang === 'th'
                          ? `สั่งด่วน ฿${agentConcierge.product.price}`
                          : `Quick Add ฿${agentConcierge.product.price}`}
                      </span>
                    </button>
                  </div>
                )}

                {/* Product categories list or Favorites view */}
                {menuFilter === 'favorites' ? (
                  <div className="space-y-4 pt-2">
                    <div className="flex items-center justify-between border-b pb-2 border-rose-500/10">
                      <h3 className={`font-black tracking-tight text-rose-500 flex items-center gap-2 ${isSimple ? 'text-xl' : 'text-base'}`}>
                        <Heart className="w-5 h-5 fill-current animate-pulse text-rose-500" />
                        <span>{t.catFavorites} ({searchedProducts.filter(p => favorites.includes(p.id)).length})</span>
                      </h3>
                      {favorites.length > 0 && (
                        <button
                          onClick={() => {
                            setFavorites([]);
                            try {
                              localStorage.removeItem('fs_favorites');
                            } catch {
                              // ignore error
                            }
                          }}
                          className="text-[11px] font-bold text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                        >
                          {lang === 'th' ? "ล้างรายการโปรดทั้งหมด" : "Clear all"}
                        </button>
                      )}
                    </div>

                    {searchedProducts.filter(p => favorites.includes(p.id)).length === 0 ? (
                      <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-100 dark:border-slate-800 text-center space-y-4 shadow-sm">
                        <div className="w-16 h-16 rounded-3xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto shadow-inner">
                          <Heart className="w-8 h-8 animate-pulse text-rose-500" />
                        </div>
                        <div className="space-y-1">
                          <h4 className="font-black text-lg text-slate-800 dark:text-white">
                            {t.noFavoritesTitle}
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                            {t.noFavoritesDesc}
                          </p>
                        </div>
                        <button
                          onClick={() => setMenuFilter('all')}
                          className="px-5 py-2.5 bg-rose-500 hover:bg-rose-600 text-white text-xs font-black rounded-xl transition-all shadow-md active:scale-95 cursor-pointer"
                        >
                          {lang === 'th' ? "ดูเมนูทั้งหมด" : "Browse Full Menu"}
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {searchedProducts.filter(p => favorites.includes(p.id)).map(renderProductCard)}
                      </div>
                    )}
                  </div>
                ) : (
                  MENU_CATEGORIES
                    .filter(catItem => menuFilter === 'all' || menuFilter === catItem.id)
                    .map((catItem) => {
                      const catProducts = searchedProducts.filter(p => p.category === catItem.id);
                      if (catProducts.length === 0) return null;

                      return (
                        <div key={catItem.id} id={`cat-section-${catItem.id}`} className="space-y-4 pt-4">
                          <div className="flex items-center justify-between border-b pb-2 border-slate-200/60 dark:border-slate-800">
                            <h3 className={`font-black tracking-tight flex items-center gap-2 ${isSimple ? 'text-xl' : 'text-base'}`}>
                              <span className="text-lg">{catItem.icon}</span>
                              <span className="text-slate-900 dark:text-white font-extrabold">
                                {t[catItem.labelKey] as string}
                              </span>
                              <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${catItem.badgeColor}`}>
                                {catProducts.length} {t.itemsCount}
                              </span>
                            </h3>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {catProducts.map(renderProductCard)}
                          </div>
                        </div>
                      );
                    })
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 2B: CREATIVE HOME BREAKFAST RECIPES */}
        {activeTab === 'recipes' && (
          <Suspense
            fallback={
              <div className="liquid-glass-card rounded-3xl p-8 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                {lang === 'th' ? 'กำลังโหลดสูตรอาหารเช้า...' : 'Loading recipes...'}
              </div>
            }
          >
            <RecipesSection
              lang={lang}
              isSimple={isSimple}
              products={products}
              cart={cart}
              onAddToCart={handleAddToCart}
              onBrowseCatalogProduct={handleBrowseCatalogProduct}
            />
          </Suspense>
        )}

        {/* TAB 3: BEST SELLERS PRODUCT PAGE (Replacing Lanna Bags) */}
        {(activeTab === 'bestsellers' || activeTab === 'bags') && (
          <Suspense
            fallback={
              <div className="liquid-glass-card rounded-3xl p-8 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                {lang === 'th' ? 'กำลังโหลดเมนูขายดี...' : 'Loading best sellers...'}
              </div>
            }
          >
            <BestSellersPage
              products={products}
              cart={cart}
              lang={lang}
              isSimple={isSimple}
              favorites={favorites}
              onToggleFavorite={handleToggleFavorite}
              onAddToCart={handleAddToCart}
              recentlyAddedIds={recentlyAddedIds}
              selectedBevOptions={selectedBevOptions}
              onSelectOption={handleOptionChange}
            />
          </Suspense>
        )}

        {/* TAB 4: SHOP MAP */}
        {activeTab === 'map' && (
          <div className="space-y-6">
            <MapComponent lang={lang} />
            
            {/* Contact details */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xl border border-slate-100 dark:border-slate-800 transition-all duration-300 text-center space-y-4">
              <div className="inline-flex p-3 bg-rose-500/10 text-rose-500 rounded-full">
                <Phone className="w-6 h-6" />
              </div>
              <div>
                <h4 className={`font-black text-slate-800 dark:text-white ${isSimple ? 'text-xl' : 'text-base'}`}>
                  {lang === 'th' ? 'โทรติดต่อร้าน: 089-556-7890' : 'Call Branch: 089-556-7890'}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'th' ? "เปิดบริการทุกวัน: รอบเช้า 06:00 - 11:00 น. • รอบเย็น 16:00 - 22:00 น." : "Open Daily: Morning 06:00 - 11:00 • Evening 16:00 - 22:00"}
                </p>
              </div>
              <a
                href="tel:0895567890"
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-rose-500 hover:bg-rose-600 text-white font-black rounded-2xl shadow-lg shadow-rose-500/10 transition-all active:scale-95 text-sm"
              >
                <Phone className="w-4 h-4" />
                <span>{lang === 'th' ? "โทรออกด่วน" : "Call Now"}</span>
              </a>
            </div>
          </div>
        )}

        {/* TAB 5: ADMIN PANEL */}
        {activeTab === 'admin' && (
          <Suspense
            fallback={
              <div className="liquid-glass-card rounded-3xl p-8 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                {lang === 'th' ? 'กำลังโหลดแผงควบคุมผู้ดูแลระบบ...' : 'Loading Admin dashboard...'}
              </div>
            }
          >
            <Admin 
              lang={lang} 
              currentUser={currentUser} 
              onLoginRequest={() => setIsAuthModalOpen(true)}
              onRefreshProducts={fetchProducts}
            />
          </Suspense>
        )}

        {/* TAB 6: PROFILE & AUTH */}
        {activeTab === 'profile' && (
          <div className={currentUser ? 'max-w-5xl mx-auto' : 'max-w-md mx-auto'}>
            {!currentUser ? (
              <div className="liquid-glass-card rounded-3xl p-6 transition-all duration-300 text-center space-y-5">
                <div className="inline-flex p-4 bg-rose-500/10 text-rose-500 rounded-full">
                  <LogIn className="w-8 h-8 animate-bounce" />
                </div>
                <div>
                  <h3 className="font-black text-xl text-slate-800 dark:text-white tracking-tight">
                    {lang === 'th' ? "เข้าสู่ระบบสมาชิกวันชัย" : "Sign In to Wanchai Member"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto leading-relaxed">
                    {lang === 'th' 
                      ? "เข้าสู่ระบบเพื่อสะสมแต้ม ดูประวัติการสั่งซื้อ และรับสิทธิพิเศษมากมาย" 
                      : "Sign in to track orders, save favorites, and enjoy exclusive Wanchai rewards."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen(true)}
                  className="w-full min-h-[48px] py-3.5 bg-rose-500 hover:bg-rose-600 text-white font-black rounded-2xl shadow-lg shadow-rose-500/20 transition-all active:scale-95 text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{lang === 'th' ? "เข้าสู่ระบบด้วย OAuth 2.0 / Admin Demo" : "Sign In with OAuth 2.0 / Admin Demo"}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Profile Summary + Orders vs 6-Month Frequency Trends Tab Bar */}
                <div className="liquid-glass-card rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <img 
                      src={currentUser.photoURL || '/images/patongko-soy.png'} 
                      alt={currentUser.displayName}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (!target.dataset.fallbackApplied) {
                          target.dataset.fallbackApplied = '1';
                          target.src = '/images/patongko-soy.png';
                        }
                      }}
                      className="w-16 h-16 rounded-2xl object-cover shadow-md bg-slate-50 flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-black text-lg text-slate-800 dark:text-white truncate">
                        {currentUser.displayName}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {currentUser.email}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span className={`text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase flex items-center gap-1 ${
                          currentUser.provider === 'google'
                            ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                            : currentUser.provider === 'apple'
                            ? 'bg-slate-500/10 text-slate-800 dark:text-slate-200 border border-slate-500/20'
                            : currentUser.provider === 'line'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                            : currentUser.provider === 'facebook'
                            ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20'
                            : 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                        }`}>
                          <span>OAuth:</span>
                          <span>{currentUser.provider}</span>
                        </span>
                        {currentUser.isAdmin && (
                          <span className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase border border-emerald-500/30">
                            Admin Demo Access
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Profile Tab Switcher & Logout */}
                  <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
                    <div className="flex bg-slate-100/80 dark:bg-slate-950/80 p-1 rounded-2xl border border-slate-200/70 dark:border-white/10 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setProfileTab('orders');
                        }}
                        className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                          profileTab === 'orders'
                            ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>{lang === 'th' ? 'ออเดอร์ & สิทธิพิเศษ' : 'Orders & Rewards'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setProfileTab('trends');
                        }}
                        className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                          profileTab === 'trends'
                            ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs'
                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                        }`}
                      >
                        <Activity className="w-3.5 h-3.5" />
                        <span>{lang === 'th' ? 'กราฟความถี่ 6 เดือน' : '6M Activity Trends'}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="min-h-[42px] min-w-[42px] p-2.5 bg-slate-100/80 dark:bg-slate-800/80 text-slate-500 hover:text-rose-500 rounded-xl transition-all flex items-center justify-center cursor-pointer"
                      title={t.logout}
                      aria-label={t.logout}
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* FCM Web Push Mobile Lock-Screen Alerts Opt-In Banner */}
                {fcmPermission !== 'unsupported' && (
                  <div className="liquid-glass-card rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-emerald-500/20">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`p-2.5 rounded-2xl shrink-0 ${
                          fcmPushEnabled
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-rose-500/10 text-rose-500'
                        }`}
                      >
                        <BellRing className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-black text-sm text-slate-900 dark:text-white">
                          {lang === 'th'
                            ? 'แจ้งเตือนหน้าจอล็อกมือถือทันทีเมื่ออาหารพร้อม (FCM Web Push)'
                            : 'Mobile Lock-Screen Order Alerts (FCM Push)'}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          {fcmPermission === 'denied'
                            ? lang === 'th'
                              ? 'เบราว์เซอร์ปิดกั้นการแจ้งเตือนอยู่ กรุณาอนุญาตในการตั้งค่าเว็บไซต์ของเบราว์เซอร์'
                              : 'Browser notifications are currently blocked. Enable permissions in your browser site settings.'
                            : fcmPushEnabled
                            ? lang === 'th'
                              ? 'เปิดใช้งานแล้ว: จะแจ้งเตือนทันทีเมื่อสถานะเปลี่ยนจาก "กำลังปรุง" เป็น "พร้อมรับ"'
                              : 'Active: You will receive instant lock-screen alerts when orders switch from Preparing to Ready.'
                            : lang === 'th'
                            ? 'เปิดรับแจ้งเตือนบนมือถือและเดสก์ท็อปเมื่อออเดอร์เปลี่ยนจากกำลังปรุงเป็นพร้อมรับ'
                            : 'Receive instant mobile lock-screen alerts the moment your order moves from Preparing to Ready.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {fcmPushEnabled && (
                        <button
                          type="button"
                          onClick={() => void sendTestLockScreenAlert(lang)}
                          className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-emerald-400 transition-all cursor-pointer whitespace-nowrap"
                        >
                          {lang === 'th' ? 'ทดสอบแจ้งเตือน' : 'Test Alert'}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={fcmBusy}
                        onClick={handleToggleProfilePush}
                        className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-black transition-all active:scale-95 cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                          fcmPushEnabled
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20'
                            : 'bg-rose-500 hover:bg-rose-600 text-white shadow-sm shadow-rose-500/20'
                        }`}
                      >
                        {fcmBusy
                          ? lang === 'th'
                            ? 'กำลังตั้งค่า...'
                            : 'Configuring...'
                          : fcmPushEnabled
                          ? lang === 'th'
                            ? 'เปิดแจ้งเตือนแล้ว'
                            : 'Push Enabled'
                          : lang === 'th'
                          ? 'เปิดแจ้งเตือนมือถือ'
                          : 'Enable Push Alerts'}
                      </button>
                    </div>
                  </div>
                )}

                {/* PROFILE TAB 2: 6-MONTH ORDER FREQUENCY TREND & ANALYTICS */}
                {profileTab === 'trends' && (
                  <div className="duo-split-grid items-start">
                    <OrderFrequencyChart
                      orders={userOrders}
                      products={products}
                      lang={lang}
                      onQuickReorder={handleAddToCart}
                    />
                    <div className="space-y-6">
                      <OrderSpendingChart orders={userOrders} lang={lang} />
                      <LoyaltyPointsCard currentUser={currentUser} orders={userOrders} lang={lang} />
                    </div>
                  </div>
                )}

                {/* PROFILE TAB 1: ORDERS, TRACKER, LOYALTY & SPENDING */}
                {profileTab === 'orders' && (
                  <div className="duo-split-grid items-start">
                    <div className="space-y-6">
                      {/* Loyalty Points System */}
                      <LoyaltyPointsCard currentUser={currentUser} orders={userOrders} lang={lang} />

                      {/* Order Spending Chart */}
                      <OrderSpendingChart orders={userOrders} lang={lang} />
                    </div>

                    {/* Right Column: Order History with Status & Date Filtering */}
                    {(() => {
                      const filteredOrders = userOrders.filter((o) => {
                        const matchesStatus = orderStatusFilter === 'all' || o.status === orderStatusFilter;
                        const matchesDate = isWithinDateRange(o.createdAt, orderDateFilter);
                        return matchesStatus && matchesDate;
                      });

                  const handleExportOrdersToCsv = () => {
                    if (filteredOrders.length === 0) return;
                    const ok = exportOrdersToCSV(filteredOrders, lang);
                    if (ok) {
                      setCsvSuccessAlert(true);
                      setTimeout(() => setCsvSuccessAlert(false), 5000);
                    }
                  };

                  return (
                    <div className="liquid-glass-card rounded-3xl p-6 transition-all duration-300 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/70 dark:border-white/10 pb-3">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-rose-500" />
                          <h4 className="font-extrabold text-sm text-slate-800 dark:text-white">
                            {lang === 'th' ? "ประวัติการสั่งซื้อของคุณ" : "Your Order History"}
                          </h4>
                          <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 tabular-nums">
                            {filteredOrders.length !== userOrders.length ? `${filteredOrders.length}/${userOrders.length}` : userOrders.length}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          {(orderStatusFilter !== 'all' || orderDateFilter !== 'all') && (
                            <button
                              type="button"
                              onClick={() => {
                                setOrderStatusFilter('all');
                                setOrderDateFilter('all');
                              }}
                              className="text-xs font-bold text-rose-500 hover:text-rose-600 flex items-center gap-1 py-1 px-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>{lang === 'th' ? "ล้างตัวกรอง" : "Reset"}</span>
                            </button>
                          )}

                          {/* Export to CSV Button */}
                          <button
                            type="button"
                            onClick={handleExportOrdersToCsv}
                            disabled={filteredOrders.length === 0}
                            className={`text-xs font-bold px-3 py-1.5 rounded-xl transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer shadow-xs ${
                              filteredOrders.length > 0
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-200/50 dark:border-slate-800'
                            }`}
                            title={t.exportCsv || (lang === 'th' ? "ส่งออกเป็น CSV เพื่อบันทึกค่าใช้จ่าย" : "Export to CSV to track spending")}
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{t.exportCsv || (lang === 'th' ? "ส่งออก CSV" : "Export CSV")}</span>
                            {filteredOrders.length > 0 && (
                              <span className="text-[10px] font-black px-1.5 py-0.2 rounded-full bg-white/20 text-white">
                                {filteredOrders.length}
                              </span>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Export CSV Success Alert Banner */}
                      {csvSuccessAlert && (
                        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-between animate-in fade-in zoom-in-95">
                          <div className="flex items-center gap-2">
                            <FileSpreadsheet className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                            <span>{t.exportCsvSuccess || (lang === 'th' ? 'ดาวน์โหลดไฟล์ CSV สำหรับติดตามค่าใช้จ่ายเรียบร้อยแล้ว!' : 'Order history successfully exported to CSV!')}</span>
                          </div>
                          <button 
                            type="button" 
                            onClick={() => setCsvSuccessAlert(false)}
                            className="p-1 hover:bg-emerald-500/20 rounded-lg text-emerald-600 dark:text-emerald-400 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {/* Filter Controls Bar */}
                  {userOrders.length > 0 && (
                    <div className="space-y-3 p-3.5 bg-slate-50 dark:bg-slate-950/60 rounded-2xl border border-slate-100 dark:border-slate-800/80">
                      {/* 1. Status Filter Pills */}
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          <Filter className="w-3 h-3 text-rose-500" />
                          <span>{lang === 'th' ? "สถานะคำสั่งซื้อ:" : "Filter by Status:"}</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { id: 'all', labelTh: 'ทั้งหมด', labelEn: 'All', count: userOrders.length },
                            { id: 'pending', labelTh: 'รอยืนยัน', labelEn: 'Pending', count: userOrders.filter(o => o.status === 'pending').length },
                            { id: 'preparing', labelTh: 'กำลังปรุง', labelEn: 'Preparing', count: userOrders.filter(o => o.status === 'preparing').length },
                            { id: 'ready', labelTh: 'พร้อมรับ', labelEn: 'Ready', count: userOrders.filter(o => o.status === 'ready').length },
                            { id: 'completed', labelTh: 'เสร็จสิ้น', labelEn: 'Completed', count: userOrders.filter(o => o.status === 'completed').length },
                          ].map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                setOrderStatusFilter(item.id as 'all' | 'pending' | 'preparing' | 'ready' | 'completed');
                              }}
                              className={`text-[11px] font-bold px-3 py-1.5 rounded-xl transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer ${
                                orderStatusFilter === item.id
                                  ? 'bg-rose-500 text-white shadow-sm shadow-rose-500/20'
                                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800 hover:border-rose-300'
                              }`}
                            >
                              <span>{lang === 'th' ? item.labelTh : item.labelEn}</span>
                              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                                orderStatusFilter === item.id
                                  ? 'bg-white/20 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                              }`}>
                                {item.count}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* 2. Date Range Filter Pills */}
                      <div className="space-y-1.5 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          <Calendar className="w-3 h-3 text-amber-500" />
                          <span>{lang === 'th' ? "ช่วงเวลา:" : "Filter by Date Range:"}</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { id: 'all', labelTh: 'ทุกช่วงเวลา', labelEn: 'All Time' },
                            { id: 'today', labelTh: 'วันนี้', labelEn: 'Today' },
                            { id: '7days', labelTh: '7 วันล่าสุด', labelEn: 'Past 7 Days' },
                            { id: '30days', labelTh: '30 วันล่าสุด', labelEn: 'Past 30 Days' },
                          ].map((range) => (
                            <button
                              key={range.id}
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                setOrderDateFilter(range.id as 'all' | 'today' | '7days' | '30days');
                              }}
                              className={`text-[11px] font-bold px-3 py-1 rounded-xl transition-all active:scale-95 cursor-pointer ${
                                orderDateFilter === range.id
                                  ? 'bg-amber-500 text-white shadow-sm shadow-amber-500/20'
                                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800 hover:border-amber-300'
                              }`}
                            >
                              <span>{lang === 'th' ? range.labelTh : range.labelEn}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Render Orders List or Empty States */}
                  {userOrders.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-400 dark:text-slate-500 italic">
                      {lang === 'th' ? "ไม่มีประวัติการสั่งซื้อ" : "No orders placed yet."}
                    </div>
                  ) : filteredOrders.length === 0 ? (
                    <div className="text-center py-10 px-4 bg-slate-50/50 dark:bg-slate-950/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 space-y-3">
                      <Filter className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                          {lang === 'th' ? "ไม่พบคำสั่งซื้อที่ตรงกับตัวกรองที่เลือก" : "No orders match your selected filters"}
                        </p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500">
                          {lang === 'th' ? "ลองปรับเปลี่ยนสถานะหรือช่วงเวลาการสั่งซื้อ" : "Try adjusting the status or date range filter"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setOrderStatusFilter('all');
                          setOrderDateFilter('all');
                        }}
                        className="px-3.5 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{lang === 'th' ? "รีเซ็ตตัวกรองทั้งหมด" : "Clear All Filters"}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
                      {filteredOrders.map((o) => {
                          const orderDateObj = new Date(o.createdAt);
                          const dateDisplay = !isNaN(orderDateObj.getTime())
                            ? orderDateObj.toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-US', {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              })
                            : o.createdAt;

                          return (
                            <div key={o.id} className="p-4 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-3xl space-y-3.5 shadow-sm">
                              <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">#{o.id}</span>
                                  <span className="text-[10px] text-slate-400 font-medium">
                                    • {dateDisplay}
                                  </span>
                                </div>
                                <span className="text-[10px] bg-slate-200/60 dark:bg-slate-800 px-2.5 py-0.5 rounded-full text-slate-600 dark:text-slate-300 font-medium">
                                  {o.paymentMethod === 'promptpay' ? 'PromptPay' : (lang === 'th' ? 'เงินสด' : 'Cash')}
                                </span>
                              </div>

                              {/* Order Status Visual Tracker */}
                              <OrderStatusTracker
                                order={o}
                                lang={lang}
                                isSimple={isSimple}
                                onRefresh={fetchUserOrders}
                              />

                              {/* Special Requests & Allergy Note if present */}
                              {o.specialInstructions && (
                                <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-start gap-2 text-xs">
                                  <MessageSquare className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                                  <div className="flex-1 min-w-0">
                                    <span className="font-extrabold text-[11px] text-amber-800 dark:text-amber-300">
                                      {lang === 'th' ? "คำขอพิเศษ / แพ้อาหาร:" : "Special Requests / Allergies:"}
                                    </span>{' '}
                                    <span className="text-slate-700 dark:text-slate-300 text-[11px]">
                                      {o.specialInstructions}
                                    </span>
                                  </div>
                                </div>
                              )}
                              
                              {/* Items summary */}
                              <div className="space-y-1.5 pt-1 border-t border-slate-200/50 dark:border-slate-800/50">
                                {o.items.map((item, idx) => (
                                  <div key={idx} className="flex justify-between items-center text-xs font-bold text-slate-600 dark:text-slate-300">
                                    <div className="flex items-center gap-1.5">
                                      <span>{lang === 'th' ? item.nameTh : item.nameEn}</span>
                                      <span className="text-slate-400 text-[11px]">x{item.quantity}</span>
                                      {item.options && (
                                        <span className="text-[10px] text-rose-500 bg-rose-500/10 px-1.5 py-0.2 rounded font-medium">
                                          {item.options.temperature === 'hot' ? (lang === 'th' ? 'ร้อน' : 'Hot') : (lang === 'th' ? 'เย็น' : 'Cold')}
                                          {item.options.toppings === 'with'
                                            ? item.options.selectedToppings?.length
                                              ? ` · ${formatSelectedToppings(item.options.selectedToppings, lang, true)}`
                                              : lang === 'th'
                                              ? ' (+เครื่อง ฿5)'
                                              : ' (+Toppings ฿5)'
                                            : ''}
                                        </span>
                                      )}
                                    </div>
                                    <span>฿{item.price * item.quantity}</span>
                                  </div>
                                ))}
                              </div>

                              {/* Order Card Footer: Total and Reorder Button */}
                              <div className="flex justify-between items-center pt-2.5 border-t border-slate-200/50 dark:border-slate-800/50 text-xs">
                                <div>
                                  <span className="font-bold text-slate-400 text-[11px] block">
                                    {lang === 'th' ? "ยอดรวมทั้งสิ้น" : "Total"}
                                  </span>
                                  <span className="font-black text-rose-500 text-sm">฿{o.total}</span>
                                </div>

                                {/* Reorder Button - Prominently available for completed orders */}
                                {o.status === 'completed' && (
                                  <button
                                    type="button"
                                    onClick={() => handleReorder(o)}
                                    className={`px-3.5 py-2 bg-rose-500 hover:bg-rose-600 text-white rounded-xl font-black transition-all active:scale-95 shadow-md shadow-rose-500/20 flex items-center gap-1.5 cursor-pointer ${
                                      isSimple ? 'text-sm py-2.5 px-4' : 'text-xs'
                                    }`}
                                    title={lang === 'th' ? "สั่งซ้ำ: ใส่เมนูและตัวเลือกจากออเดอร์นี้ลงในตะกร้า" : "Reorder: add exact items & options to cart"}
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>{lang === 'th' ? "สั่งซ้ำ (Reorder)" : "Reorder"}</span>
                                  </button>
                                )}
                              </div>

                              {/* Post-order feedback component for completed orders (ratings & comments saved to Firestore) */}
                              {o.status === 'completed' && (
                                <div className="pt-2 border-t border-slate-200/50 dark:border-slate-800/50">
                                  <OrderFeedbackCard
                                    order={o}
                                    lang={lang}
                                    isSimple={isSimple}
                                    onFeedbackSaved={handleFeedbackSaved}
                                  />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

      </main>

      {/* FLOATING CART BUTTON (DESKTOP lg+ OR EASY MODE ALL DEVICES) */}
      {cart.length > 0 && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setIsCartOpen(true);
          }}
          className={`fixed right-4 sm:right-6 z-40 items-center gap-3 bg-rose-500 hover:bg-rose-600 text-white rounded-full shadow-2xl transition-all hover:scale-105 active:scale-95 animate-fade-in cursor-pointer border-2 border-white/40 tabular-nums ${
            isSimple
              ? 'bottom-24 lg:bottom-6 flex px-5 py-4 text-base font-black'
              : 'bottom-6 hidden lg:flex px-5 py-3.5 text-sm font-black'
          }`}
          title={lang === 'th' ? "ดูตะกร้าสินค้า" : "View Cart"}
        >
          <div className="relative">
            <ShoppingBag className="w-5 h-5" />
            <span className="absolute -top-2 -right-2 bg-white text-rose-500 text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center border-2 border-rose-500 shadow">
              {cart.reduce((sum, item) => sum + item.quantity, 0)}
            </span>
          </div>
          <span>
            {isSimple
              ? `${lang === 'th' ? 'ดูตะกร้า & สั่งซื้อ' : 'Checkout'} · ฿${cart.reduce((sum, item) => sum + (getCartItemUnitPrice(item) - (item.vesselDiscount ? 2 : 0)) * item.quantity, 0)}`
              : `฿${cart.reduce((sum, item) => sum + (getCartItemUnitPrice(item) - (item.vesselDiscount ? 2 : 0)) * item.quantity, 0)}`}
          </span>
        </button>
      )}

      {/* FLOATING BACK TO TOP BUTTON */}
      <BackToTopButton lang={lang} hasFloatingCart={cart.length > 0} isSimple={isSimple} />

      {/* ONE-HANDED LIQUID GLASS BOTTOM PRIMARY NAVIGATION DOCK (< lg) */}
      <nav
        aria-label="Mobile One-Hand Navigation"
        className={`fixed bottom-3 inset-x-3 z-40 lg:hidden pb-safe pointer-events-none flex ${
          thumbReach === 'left'
            ? 'justify-start'
            : thumbReach === 'right'
            ? 'justify-end'
            : 'justify-center'
        }`}
      >
        <div className="pointer-events-auto w-full max-w-md liquid-glass-dock rounded-3xl px-2 py-1.5 grid grid-cols-5 gap-1">
          
          {/* Home Tab */}
          <button
            type="button"
            onClick={() => selectTab('home')}
            className={`flex flex-col items-center justify-center min-h-[48px] py-1 rounded-2xl transition-all active:scale-95 cursor-pointer ${
              activeTab === 'home' 
                ? 'text-rose-600 dark:text-rose-400 font-extrabold bg-rose-500/12' 
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <HomeIcon className={`w-5 h-5 transition-transform ${activeTab === 'home' ? 'scale-110' : ''}`} />
            <span className="text-[10px] tracking-tight mt-0.5 truncate max-w-full px-1">{t.navHome}</span>
          </button>

          {/* Menu Tab */}
          <button
            type="button"
            onClick={() => selectTab('menu')}
            className={`flex flex-col items-center justify-center min-h-[48px] py-1 rounded-2xl transition-all active:scale-95 cursor-pointer ${
              activeTab === 'menu' 
                ? 'text-rose-600 dark:text-rose-400 font-extrabold bg-rose-500/12' 
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Coffee className={`w-5 h-5 transition-transform ${activeTab === 'menu' ? 'scale-110' : ''}`} />
            <span className="text-[10px] tracking-tight mt-0.5 truncate max-w-full px-1">{t.navMenu}</span>
          </button>

          {/* Best Sellers Tab */}
          <button
            type="button"
            onClick={() => selectTab('bestsellers')}
            className={`flex flex-col items-center justify-center min-h-[48px] py-1 rounded-2xl transition-all active:scale-95 cursor-pointer ${
              activeTab === 'bestsellers' || activeTab === 'bags'
                ? 'text-rose-600 dark:text-rose-400 font-extrabold bg-rose-500/12' 
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Flame className={`w-5 h-5 transition-transform ${activeTab === 'bestsellers' || activeTab === 'bags' ? 'scale-110 text-amber-500' : ''}`} />
            <span className="text-[10px] tracking-tight mt-0.5 truncate max-w-full px-1">{t.navBestSellers}</span>
          </button>

          {/* Map Tab */}
          <button
            type="button"
            onClick={() => selectTab('map')}
            className={`flex flex-col items-center justify-center min-h-[48px] py-1 rounded-2xl transition-all active:scale-95 cursor-pointer ${
              activeTab === 'map' 
                ? 'text-rose-600 dark:text-rose-400 font-extrabold bg-rose-500/12' 
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <MapPin className={`w-5 h-5 transition-transform ${activeTab === 'map' ? 'scale-110' : ''}`} />
            <span className="text-[10px] tracking-tight mt-0.5 truncate max-w-full px-1">{t.navMap}</span>
          </button>

          {/* Admin / Profile Tab */}
          {currentUser?.isAdmin ? (
            <button
              type="button"
              onClick={() => selectTab('admin')}
              className={`flex flex-col items-center justify-center min-h-[48px] py-1 rounded-2xl transition-all active:scale-95 cursor-pointer ${
                activeTab === 'admin' 
                  ? 'text-rose-600 dark:text-rose-400 font-extrabold bg-rose-500/12' 
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <ShieldCheck className={`w-5 h-5 transition-transform ${activeTab === 'admin' ? 'scale-110' : ''}`} />
              <span className="text-[10px] tracking-tight mt-0.5 truncate max-w-full px-1">{t.navAdmin}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => selectTab('profile')}
              className={`flex flex-col items-center justify-center min-h-[48px] py-1 rounded-2xl transition-all active:scale-95 cursor-pointer ${
                activeTab === 'profile' 
                  ? 'text-rose-600 dark:text-rose-400 font-extrabold bg-rose-500/12' 
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <User className={`w-5 h-5 transition-transform ${activeTab === 'profile' ? 'scale-110' : ''}`} />
              <span className="text-[10px] tracking-tight mt-0.5 truncate max-w-full px-1">{t.navProfile}</span>
            </button>
          )}

        </div>
      </nav>

      {/* AUTHENTICATION MODAL */}
      <AuthModal 
        isOpen={isAuthModalOpen} 
        onClose={() => setIsAuthModalOpen(false)} 
        lang={lang} 
        onAuthSuccess={handleAuthSuccess} 
      />

      {/* CART DRAWER */}
      <CartDrawer 
        isOpen={isCartOpen} 
        onClose={() => setIsCartOpen(false)} 
        cart={cart} 
        products={products}
        userOrders={userOrders}
        onQuickAddProduct={handleAddToCart}
        onUpdateQuantity={handleUpdateCartQuantity} 
        onClearCart={handleClearCart} 
        lang={lang} 
        currentUser={currentUser} 
        onLoginRequest={() => setIsAuthModalOpen(true)} 
        isSimple={isSimple}
        onOrderSuccess={(order) => {
          setRecentOrderSuccess(order);
          setIsOrderSuccessModalOpen(true);
          setIsCartOpen(false);
          fetchProducts();
          fetchUserOrders();
        }}
      />

      {/* HERO IMAGE EDIT & UPLOAD MODAL */}
      <HeroImageModal
        isOpen={isHeroModalOpen}
        onClose={() => setIsHeroModalOpen(false)}
        currentImage={heroImage}
        onSave={handleSaveHeroImage}
        lang={lang}
      />

      {/* ORDER SUCCESS MODAL */}
      <OrderSuccessModal
        isOpen={isOrderSuccessModalOpen}
        order={recentOrderSuccess}
        onClose={() => setIsOrderSuccessModalOpen(false)}
        onTrackOrder={() => {
          setIsOrderSuccessModalOpen(false);
          setProfileTab('orders');
          selectTab('profile');
        }}
        lang={lang}
      />

      {/* IN-APP REALTIME ORDER STATUS TOAST NOTIFICATION */}
      <OrderStatusToast
        notification={orderToast}
        onClose={() => setOrderToast(null)}
        onViewOrder={() => {
          setOrderToast(null);
          setProfileTab('orders');
          selectTab('profile');
        }}
        lang={lang}
      />

      {/* STORE SETTINGS MODAL (PromptPay & Social Media Settings) */}
      <StoreSettingsModal
        isOpen={isStoreSettingsOpen}
        onClose={() => setIsStoreSettingsOpen(false)}
        lang={lang}
      />

    </div>
  );
}

export default App;
