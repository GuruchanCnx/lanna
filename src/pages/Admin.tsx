import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  Database, RefreshCw, Layers, Terminal, LayoutGrid, Plus, Edit2, Trash2, 
  ShieldAlert, CheckCircle, Play, AlertCircle, Trash, Code,
  QrCode, MapPin, Sparkles, Package, AlertTriangle, RotateCcw, ClipboardList, Minus, TrendingUp, ChefHat, Calculator, Calendar, FlaskConical
} from 'lucide-react';
import { translations, Language } from '../lib/translations';
import { db } from '../lib/firebaseMock';
import { Product, Category, UserProfile, Order, IngredientItem } from '../lib/types';
import { ImageUploader } from '../components/ImageUploader';
import { RichTextEditor } from '../components/RichTextEditor';
import { StoreSettingsModal } from '../components/StoreSettingsModal';
import { MapEditModal } from '../components/MapEditModal';
import { triggerHaptic } from '../lib/haptics';
import { getAgenticStockInsights, getMerchantDemandForecast } from '../lib/smartAgent';
import { InventoryMenuInfographics } from '../components/InventoryMenuInfographics';
import { InventoryInsightD3 } from '../components/InventoryInsightD3';
import { KitchenDisplaySystem } from '../components/KitchenDisplaySystem';
import { AdminPosDialPad } from '../components/AdminPosDialPad';
import { IngredientInventoryManager } from '../components/IngredientInventoryManager';
import { ChefSpecialScheduleAdmin } from '../components/ChefSpecialScheduleAdmin';
import { AdminPeakHoursCard } from '../components/AdminPeakHoursCard';

interface AdminProps {
  lang: Language;
  currentUser: UserProfile | null;
  onLoginRequest: () => void;
  onRefreshProducts: () => void;
}

export const Admin: React.FC<AdminProps> = ({ lang, currentUser, onLoginRequest, onRefreshProducts }) => {
  const t = translations[lang];
  const [activeTab, setActiveTab] = useState<'inventory' | 'ingredients' | 'specials' | 'pos' | 'insight' | 'kds' | 'orders' | 'migration'>('inventory');
  
  // Inventory & Stock State
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ingredients, setIngredients] = useState<IngredientItem[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string>('');

  // Form State
  const [formNameTh, setFormNameTh] = useState('');
  const [formNameEn, setFormNameEn] = useState('');
  const [formPrice, setFormPrice] = useState(0);
  const [formStock, setFormStock] = useState(0);
  const [formCategory, setFormCategory] = useState<Category>('donuts');
  const [formImage, setFormImage] = useState('');
  const [formDescTh, setFormDescTh] = useState('');
  const [formDescEn, setFormDescEn] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  // Migration State
  const [migrated, setMigrated] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [migrationLogs, setMigrationLogs] = useState<string[]>([]);
  const [firestoreLogs, setFirestoreLogs] = useState<any[]>([]);

  // Modals for PromptPay & Map editing
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);

  const fetchProducts = useCallback(async () => {
    const data = await db.collection('products').get() as Product[];
    setProducts(data);
  }, []);

  const fetchOrders = useCallback(async () => {
    const data = await db.collection('orders').get() as Order[];
    setOrders(data);
  }, []);

  const fetchIngredients = useCallback(async () => {
    const data = await db.collection('ingredients').get() as IngredientItem[];
    setIngredients(data);
  }, []);

  useEffect(() => {
    fetchProducts();
    fetchOrders();
    fetchIngredients();
    setMigrated(db.isDatabaseMigrated());
    setMigrationLogs(db.getMigrationLogs());
    setFirestoreLogs(db.getFirestoreLogs());

    const handleDataUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ collection?: string }>).detail;
      if (!detail || detail.collection === 'products') {
        fetchProducts();
      }
      if (!detail || detail.collection === 'orders') {
        fetchOrders();
      }
      if (!detail || detail.collection === 'ingredients') {
        fetchIngredients();
      }
      setFirestoreLogs(db.getFirestoreLogs());
    };
    window.addEventListener('fs-data-updated', handleDataUpdated);
    
    // Set up visibility-aware polling for firestore logs
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        setFirestoreLogs(db.getFirestoreLogs());
      }
    }, 1500);
    return () => {
      clearInterval(interval);
      window.removeEventListener('fs-data-updated', handleDataUpdated);
    };
  }, [fetchProducts, fetchOrders, fetchIngredients]);

  useEffect(() => {
    if (currentUser?.isAdmin) {
      fetchProducts();
      fetchOrders();
      fetchIngredients();
    }
  }, [currentUser?.uid, currentUser?.isAdmin, fetchProducts, fetchOrders, fetchIngredients]);

  // Close delete confirmation modal on Escape key
  useEffect(() => {
    if (!deletingId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDeletingId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deletingId]);

  const selectAdminTab = (tab: 'inventory' | 'ingredients' | 'specials' | 'pos' | 'insight' | 'kds' | 'orders' | 'migration') => {
    triggerHaptic('light');
    setActiveTab(tab);
    if (tab === 'orders' || tab === 'kds' || tab === 'pos') {
      fetchOrders();
    }
    if (tab === 'ingredients') {
      fetchIngredients();
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
  };

  const handleEditClick = (product: Product) => {
    setEditingId(product.id);
    setFormNameTh(product.nameTh);
    setFormNameEn(product.nameEn);
    setFormPrice(product.price);
    setFormStock(product.stock);
    setFormCategory(product.category);
    setFormImage(product.image);
    setFormDescTh(product.descriptionTh || '');
    setFormDescEn(product.descriptionEn || '');
    setIsAdding(false);
    
    // Smooth scroll form into view on mobile
    const formEl = document.getElementById('product-form-container');
    if (formEl) {
      formEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleCancel = () => {
    setEditingId(null);
    setIsAdding(false);
    resetForm();
  };

  const resetForm = () => {
    setFormNameTh('');
    setFormNameEn('');
    setFormPrice(0);
    setFormStock(0);
    setFormCategory('donuts');
    setFormImage('');
    setFormDescTh('');
    setFormDescEn('');
  };

  const handleSave = async (id: string) => {
    if (!formNameTh || !formNameEn || formPrice <= 0) {
      showToast(lang === 'th' ? "กรุณากรอกข้อมูลให้ครบถ้วน" : "Please fill in all required fields");
      return;
    }

    const updatedData = {
      nameTh: formNameTh,
      nameEn: formNameEn,
      price: Number(formPrice),
      stock: Number(formStock),
      category: formCategory,
      image: formImage,
      descriptionTh: formDescTh,
      descriptionEn: formDescEn
    };

    try {
      await db.collection('products').doc(id).set(updatedData);
      setEditingId(null);
      resetForm();
      showToast(lang === 'th' ? "แก้ไขสินค้าสำเร็จ!" : "Product updated successfully!");
      fetchProducts();
      onRefreshProducts();
    } catch (err) {
      console.error(err);
      showToast(lang === 'th' ? "เกิดข้อผิดพลาดในการบันทึก" : "Failed to save product");
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNameTh || !formNameEn || formPrice <= 0) {
      showToast(lang === 'th' ? "กรุณากรอกข้อมูลให้ครบถ้วน" : "Please fill in all required fields");
      return;
    }

    const newProduct = {
      nameTh: formNameTh,
      nameEn: formNameEn,
      price: Number(formPrice),
      stock: Number(formStock),
      category: formCategory,
      image: formImage || "/images/patongko-soy.png",
      descriptionTh: formDescTh || "เพิ่มโดยผู้ดูแลระบบ",
      descriptionEn: formDescEn || "Added by administrator"
    };

    try {
      await db.collection('products').add(newProduct);
      setIsAdding(false);
      resetForm();
      showToast(lang === 'th' ? "เพิ่มสินค้าสำเร็จ!" : "Product added successfully!");
      fetchProducts();
      onRefreshProducts();
    } catch (err) {
      console.error(err);
      showToast(lang === 'th' ? "เกิดข้อผิดพลาดในการเพิ่มสินค้า" : "Failed to add product");
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingId) {
      handleSave(editingId);
    } else {
      handleAddProduct(e);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingId) return;
    await db.collection('products').doc(deletingId).delete();
    setDeletingId(null);
    showToast(lang === 'th' ? "ลบสินค้าเรียบร้อยแล้ว!" : "Product deleted successfully!");
    fetchProducts();
    onRefreshProducts();
  };

  const showToast = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(''), 3000);
  };

  const handleStartMigration = async () => {
    setMigrating(true);
    setMigrationLogs([]);
    await db.runMigration((log) => {
      setMigrationLogs((prev) => [...prev, log]);
    });
    setMigrating(false);
    setMigrated(true);
  };

  const handleClearLogs = () => {
    db.clearFirestoreLogs();
    setFirestoreLogs([]);
  };

  const handleQuickRestock = async (productId: string, delta: number) => {
    triggerHaptic('light');
    await db.restockProduct(productId, delta, 'delta');
    await fetchProducts();
    onRefreshProducts();
  };

  const handleBulkRestockLow = async () => {
    const updated = await db.bulkRestockLowStock(15, 100);
    if (updated > 0) {
      triggerHaptic('success');
      await fetchProducts();
      onRefreshProducts();
      showToast(
        lang === 'th'
          ? `เติมสต็อกอัตโนมัติสำเร็จ ${updated} รายการ (ขั้นต่ำ 100 ชิ้น)`
          : `Auto-restocked ${updated} low-stock items to 100 units!`
      );
    } else {
      triggerHaptic('light');
      showToast(
        lang === 'th'
          ? 'สต็อกทุกรายการอยู่ในเกณฑ์พร้อมขายแล้ว'
          : 'All menu items already have healthy stock levels.'
      );
    }
  };

  const handleRestockIngredientSkus = async (
    skuIds: string[],
    addAmount: number,
    label: string
  ) => {
    for (const skuId of skuIds) {
      await db.restockProduct(skuId, addAmount, 'delta');
    }
    triggerHaptic('success');
    await fetchProducts();
    onRefreshProducts();
    showToast(
      lang === 'th'
        ? `เติมสต็อก "${label}" (+${addAmount} ชิ้น/เมนู) เรียบร้อยแล้ว`
        : `Restocked "${label}" (+${addAmount} units per SKU)!`
    );
  };

  const handleOrderStatusChange = async (orderId: string, status: Order['status']) => {
    triggerHaptic('medium');
    await db.collection('orders').doc(orderId).set({ status });
    await fetchOrders();
    showToast(
      lang === 'th'
        ? `อัปเดตสถานะออเดอร์ #${orderId} เป็น "${status}"`
        : `Updated order #${orderId} to "${status}"`
    );
  };

  const handleCancelOrderAndRestoreStock = async (orderId: string) => {
    triggerHaptic('warning');
    await db.restoreStockForOrder(orderId);
    await db.collection('orders').doc(orderId).delete();
    await Promise.all([fetchOrders(), fetchProducts()]);
    onRefreshProducts();
    showToast(
      lang === 'th'
        ? `ยกเลิกออเดอร์ #${orderId} และคืนสต็อกเรียบร้อยแล้ว`
        : `Cancelled order #${orderId} and restored inventory stock!`
    );
  };

  const stockInsights = useMemo(
    () => getAgenticStockInsights(products, orders, 15),
    [products, orders]
  );

  const demandForecast = useMemo(
    () => getMerchantDemandForecast(orders, products),
    [orders, products]
  );

  const stockStats = useMemo(() => {
    const total = products.length;
    const out = products.filter((p) => p.stock <= 0).length;
    const low = products.filter((p) => p.stock > 0 && p.stock <= 15).length;
    const healthy = Math.max(0, total - out - low);
    return { total, out, low, healthy };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.toLowerCase();
    return products.filter((p) => {
      const matchSearch =
        !q ||
        p.nameTh.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q);
      const matchCat = catFilter === 'all' || p.category === catFilter;
      const matchStock =
        stockFilter === 'all'
          ? true
          : stockFilter === 'out'
          ? p.stock <= 0
          : p.stock > 0 && p.stock <= 15;
      return matchSearch && matchCat && matchStock;
    });
  }, [products, search, catFilter, stockFilter]);

  // Auth Gate
  if (!currentUser || !currentUser.isAdmin) {
    return (
      <div className="max-w-md mx-auto text-center py-16 px-4">
        <div className="inline-flex p-4 bg-rose-500/10 text-rose-500 rounded-full mb-4 animate-pulse">
          <ShieldAlert className="w-10 h-10" />
        </div>
        <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">
          {lang === 'th' ? "เฉพาะผู้ดูแลระบบเท่านั้น" : "Admin Access Only"}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 max-w-sm mx-auto leading-relaxed">
          {lang === 'th' 
            ? "กรุณาเข้าสู่ระบบด้วยสิทธิ์ผู้ดูแลระบบ เพื่อเข้าถึงคลังสินค้าและเครื่องมือย้ายฐานข้อมูล" 
            : "Please sign in using the Admin Demo Quick Access to view and manage inventory or databases."}
        </p>
        <button
          type="button"
          onClick={onLoginRequest}
          className="mt-6 px-6 py-3 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-2xl shadow-lg shadow-rose-500/10 transition-all active:scale-95 text-sm cursor-pointer"
        >
          {lang === 'th' ? "เข้าสู่ระบบด่วน" : "Go to Login"}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full min-w-0 max-w-6xl mx-auto pb-12 overflow-x-clip">
      {/* Toast Notification */}
      {successMessage && (
        <div className="fixed top-20 right-4 z-50 bg-emerald-500 text-white font-bold px-4 py-3 rounded-2xl shadow-xl border border-emerald-400 flex items-center gap-2 animate-bounce">
          <CheckCircle className="w-5 h-5" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Header Panel */}
      <div className="liquid-glass-card rounded-3xl p-4 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all duration-300 min-w-0">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-rose-500/10 text-rose-500 rounded-2xl">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">
              {t.adminPanel}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold flex items-center gap-1 mt-0.5">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Firebase Firestore & Live Stock Engine
            </p>
          </div>
        </div>

        {/* Tab Controls & Quick Tool Actions */}
        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
          <div className="flex flex-wrap bg-slate-100/80 dark:bg-slate-950/80 p-1.5 rounded-2xl border border-slate-200/50 dark:border-slate-800/50 gap-1 min-w-0 max-w-full">
            <button
              type="button"
              onClick={() => selectAdminTab('inventory')}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                activeTab === 'inventory'
                  ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span>{t.inventoryTitle}</span>
            </button>
            <button
              type="button"
              onClick={() => selectAdminTab('ingredients')}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'ingredients'
                  ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              <FlaskConical className="w-4 h-4 text-rose-500" />
              <span>{lang === 'th' ? 'คลังวัตถุดิบ' : 'Ingredients'}</span>
              {ingredients.filter((i) => i.quantity <= i.minThreshold).length > 0 && (
                <span className="text-[10px] font-black px-1.5 py-0.2 rounded-full bg-rose-500 text-white tabular-nums">
                  {ingredients.filter((i) => i.quantity <= i.minThreshold).length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => selectAdminTab('specials')}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'specials'
                  ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              <Calendar className="w-4 h-4 text-amber-500" />
              <span>{lang === 'th' ? 'เมนูพิเศษรายวัน' : 'Weekly Specials'}</span>
            </button>
            <button
              type="button"
              onClick={() => selectAdminTab('pos')}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-black text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'pos'
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'text-rose-600 dark:text-rose-400 hover:bg-rose-500/10'
              }`}
            >
              <Calculator className="w-4 h-4" />
              <span>{lang === 'th' ? 'POS ปุ่มใหญ่หน้าร้าน' : 'Walk-In POS'}</span>
            </button>
            <button
              type="button"
              onClick={() => selectAdminTab('insight')}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                activeTab === 'insight'
                  ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              <TrendingUp className="w-4 h-4 text-amber-500" />
              <span>{lang === 'th' ? 'วิเคราะห์สต็อก (D3)' : 'Inventory Insight'}</span>
            </button>
            <button
              type="button"
              onClick={() => selectAdminTab('kds')}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'kds'
                  ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              <ChefHat className="w-4 h-4 text-sky-500" />
              <span>{lang === 'th' ? 'จอครัว (KDS)' : 'Kitchen KDS'}</span>
              <span className="text-[10px] font-black px-1.5 py-0.2 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 tabular-nums">
                {orders.filter((o) => o.status !== 'completed').length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => selectAdminTab('orders')}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'orders'
                  ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              <ClipboardList className="w-4 h-4 text-rose-500" />
              <span>{lang === 'th' ? 'ออเดอร์ & คืนสต็อก' : 'Orders & Restore'}</span>
              <span className="text-[10px] font-black px-1.5 py-0.2 rounded-full bg-rose-500/15 text-rose-500 tabular-nums">
                {orders.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => selectAdminTab('migration')}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                activeTab === 'migration'
                  ? 'bg-white dark:bg-slate-900 text-slate-800 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
              }`}
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t.supabaseToFirestore}</span>
            </button>
          </div>

          {/* Quick Settings Tool Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2.5 bg-rose-500/10 hover:bg-rose-500 text-rose-600 hover:text-white rounded-2xl font-bold text-xs transition-all active:scale-95 cursor-pointer border border-rose-500/20"
              title="PromptPay & Social Settings"
            >
              <QrCode className="w-4 h-4" />
              <span>{lang === 'th' ? 'ตั้งค่าพร้อมเพย์ & โซเชียล' : 'PromptPay Settings'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsMapOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-2xl font-bold text-xs transition-all active:scale-95 cursor-pointer border border-slate-200 dark:border-slate-700"
              title="Edit Shop Coordinates"
            >
              <MapPin className="w-4 h-4 text-rose-500" />
              <span>{lang === 'th' ? 'พิกัดร้าน' : 'Coordinates'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* INVENTORY & STOCK MANAGEMENT TAB */}
      {activeTab === 'inventory' && (
        <div className="space-y-6">
          {/* Stock KPI Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="liquid-glass-card rounded-2xl p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                <Package className="w-3.5 h-3.5 text-slate-500" />
                <span>{lang === 'th' ? 'รายการสินค้าทั้งหมด' : 'Total SKUs'}</span>
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {stockStats.total}
              </div>
            </div>
            <div className="liquid-glass-card rounded-2xl p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                <CheckCircle className="w-3.5 h-3.5" />
                <span>{lang === 'th' ? 'สต็อกพร้อมขาย' : 'Healthy Stock'}</span>
              </div>
              <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                {stockStats.healthy}
              </div>
            </div>
            <div className="liquid-glass-card rounded-2xl p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{lang === 'th' ? 'ใกล้หมด (≤15)' : 'Low Stock (≤15)'}</span>
              </div>
              <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
                {stockStats.low}
              </div>
            </div>
            <div className="liquid-glass-card rounded-2xl p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>{lang === 'th' ? 'สินค้าหมดคลัง' : 'Out of Stock'}</span>
              </div>
              <div className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
                {stockStats.out}
              </div>
            </div>
          </div>

          {/* Today's Peak Ordering Hours (D3.js + Firestore Timestamps) */}
          <AdminPeakHoursCard
            orders={orders}
            lang={lang}
            onOpenOrdersTab={() => selectAdminTab('orders')}
          />

          {/* Quick-Reading Inventory & Menu Management Reports with Infographics */}
          <InventoryMenuInfographics
            products={products}
            orders={orders}
            lang={lang}
            onSelectCategory={(cat) => setCatFilter((prev) => (prev === cat ? 'all' : cat))}
            onSelectStockFilter={(sf) => setStockFilter(sf)}
          />

          {/* Agentic Stock Velocity & Restock Advisor */}
          <div className="liquid-glass-card rounded-3xl p-5 border border-rose-500/20 bg-gradient-to-r from-rose-500/6 via-amber-500/6 to-transparent space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-rose-500/12 text-rose-500">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900 dark:text-white">
                    {lang === 'th'
                      ? 'ผู้ช่วยวิเคราะห์สต็อกอัจฉริยะ (Agentic Stock Advisor)'
                      : 'Agentic Stock & Velocity Advisor'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'th'
                      ? 'วิเคราะห์จากสต็อกคงเหลือจริงร่วมกับความถี่ในการสั่งซื้อของลูกค้า'
                      : 'Combines live stock inventory with recent customer order demand velocity.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleBulkRestockLow}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-black flex items-center gap-1.5 shadow-sm shadow-rose-500/20 active:scale-95 transition-all cursor-pointer self-start sm:self-auto"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {lang === 'th' ? 'เติมสต็อกที่ใกล้หมดทั้งหมด (+100)' : 'Auto-Restock Low Items'}
                </span>
              </button>
            </div>

            {stockInsights.length === 0 ? (
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                <span>
                  {lang === 'th'
                    ? 'สต็อกสินค้าทุกเมนูเพียงพอต่อความต้องการในรอบขายนี้แล้ว'
                    : 'All menu items are well-stocked for upcoming demand.'}
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {stockInsights.slice(0, 3).map((ins) => (
                  <div
                    key={ins.product.id}
                    className="p-3 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/70 dark:border-white/10 flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                            ins.severity === 'critical'
                              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                              : ins.severity === 'low'
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                              : 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                          }`}
                        >
                          {ins.severity === 'critical'
                            ? lang === 'th' ? 'หมดคลัง' : 'Critical'
                            : ins.severity === 'low'
                            ? lang === 'th' ? 'ใกล้หมด' : 'Low'
                            : lang === 'th' ? 'ขายไว' : 'High Velocity'}
                        </span>
                        <span className="text-[11px] font-black text-slate-600 dark:text-slate-300 tabular-nums">
                          {ins.product.stock} {lang === 'th' ? 'ชิ้น' : 'left'}
                        </span>
                      </div>
                      <p className="font-extrabold text-xs text-slate-800 dark:text-white mt-1.5 truncate">
                        {lang === 'th' ? ins.product.nameTh : ins.product.nameEn}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                        {lang === 'th' ? ins.reasonTh : ins.reasonEn}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleQuickRestock(ins.product.id, 50)}
                      className="w-full py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-black hover:opacity-90 active:scale-95 transition-all cursor-pointer"
                    >
                      {lang === 'th' ? 'เติมด่วน +50 ชิ้น' : 'Quick Restock +50'}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Predictive Merchant Batch-Prep Forecast Bar */}
            <div className="pt-3 border-t border-rose-500/15 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-2.5 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/60 dark:border-white/10">
                <span className="text-[10px] font-bold text-slate-400 block">
                  {lang === 'th' ? 'รอบเตรียมปรุงถัดไป' : 'Prep Window'}
                </span>
                <span className="font-black text-slate-800 dark:text-white text-[11px] mt-0.5 block truncate">
                  {lang === 'th' ? demandForecast.windowNameTh : demandForecast.windowNameEn}
                </span>
              </div>
              <div className="p-2.5 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/60 dark:border-white/10">
                <span className="text-[10px] font-bold text-slate-400 block">
                  {lang === 'th' ? 'แนะนำทอดปาท่องโก๋' : 'Target Pa Thong Ko'}
                </span>
                <span className="font-black text-rose-600 dark:text-rose-400 text-sm tabular-nums mt-0.5 block">
                  {demandForecast.recommendedPatongkoBatch} {lang === 'th' ? 'ชิ้น' : 'pcs'}
                </span>
              </div>
              <div className="p-2.5 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/60 dark:border-white/10">
                <span className="text-[10px] font-bold text-slate-400 block">
                  {lang === 'th' ? 'แนะนำต้มน้ำเต้าหู้' : 'Target Soymilk Batch'}
                </span>
                <span className="font-black text-amber-600 dark:text-amber-400 text-sm tabular-nums mt-0.5 block">
                  {demandForecast.recommendedSoymilkBatch} {lang === 'th' ? 'แก้ว' : 'cups'}
                </span>
              </div>
              <div className="p-2.5 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/60 dark:border-white/10">
                <span className="text-[10px] font-bold text-slate-400 block">
                  {lang === 'th' ? 'ยอดเฉลี่ยต่อบิล' : 'Avg Order Value'}
                </span>
                <span className="font-black text-emerald-600 dark:text-emerald-400 text-sm tabular-nums mt-0.5 block">
                  ฿{demandForecast.avgBasketBaht}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Left/Middle Column: List of Products + Inline Stock Controls */}
            <div className="lg:col-span-2 space-y-4">
              <div className="liquid-glass-card rounded-3xl p-5 transition-all duration-300">
                {/* Search & Filter Bar */}
                <div className="flex flex-col sm:flex-row gap-3 mb-3">
                  <input
                    type="text"
                    placeholder={lang === 'th' ? "ค้นหาเมนู..." : "Search menu..."}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="flex-1 px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-xl text-slate-800 dark:text-white placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  />
                  <select
                    value={catFilter}
                    onChange={(e) => setCatFilter(e.target.value)}
                    className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-xl text-slate-800 dark:text-white text-xs focus:outline-none"
                  >
                    <option value="all">{lang === 'th' ? "ทุกหมวดหมู่" : "All Categories"}</option>
                    <option value="snacks">{t.catSnacks}</option>
                    <option value="soymilk">{t.catSoymilk}</option>
                    <option value="milk">{t.catMilk}</option>
                    <option value="drinks">{t.catDrinks}</option>
                    <option value="ginger">{t.catGinger}</option>
                    <option value="toast">{t.catToast}</option>
                    <option value="sauces">{t.catSauces}</option>
                    <option value="toppings">{t.catToppings}</option>
                    <option value="fruit">{t.catFruit}</option>
                    <option value="donuts">{t.catDonuts}</option>
                    <option value="beverages">{t.catBeverages}</option>
                    <option value="desserts">{t.catDesserts}</option>
                  </select>
                </div>

                {/* Stock Status Filter Pills */}
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {[
                    { id: 'all' as const, labelTh: `ทั้งหมด (${stockStats.total})`, labelEn: `All (${stockStats.total})` },
                    { id: 'low' as const, labelTh: `ใกล้หมด ≤15 (${stockStats.low})`, labelEn: `Low ≤15 (${stockStats.low})` },
                    { id: 'out' as const, labelTh: `หมดคลัง (${stockStats.out})`, labelEn: `Out (${stockStats.out})` },
                  ].map((sf) => (
                    <button
                      key={sf.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setStockFilter(sf.id);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                        stockFilter === sf.id
                          ? 'bg-rose-500 text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      {lang === 'th' ? sf.labelTh : sf.labelEn}
                    </button>
                  ))}
                </div>

                {/* Product Grid List */}
                <div className="space-y-3 max-h-[65vh] overflow-y-auto pr-1">
                  {filteredProducts.map((p) => {
                    const isOut = p.stock <= 0;
                    const isLow = p.stock > 0 && p.stock <= 15;
                    return (
                      <div 
                        key={p.id} 
                        className={`p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                          editingId === p.id 
                            ? 'border-rose-500 bg-rose-500/5' 
                            : 'border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/40 hover:bg-slate-50 dark:hover:bg-slate-950'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <img
                            src={p.image}
                            alt={lang === 'th' ? p.nameTh : p.nameEn}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const target = e.currentTarget;
                              if (!target.dataset.fallbackApplied) {
                                target.dataset.fallbackApplied = '1';
                                target.src = '/images/patongko-soy.png';
                              }
                            }}
                            className="w-12 h-12 rounded-xl object-cover shadow-sm bg-white flex-shrink-0"
                          />
                          
                          <div className="flex-1 min-w-0">
                            <div className="font-extrabold text-xs text-slate-800 dark:text-white truncate">
                              {lang === 'th' ? p.nameTh : p.nameEn}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400 dark:text-slate-500 font-bold mt-0.5 tabular-nums">
                              <span>{p.category.toUpperCase()} • ฿{p.price}</span>
                              <span
                                className={`px-2 py-0.5 rounded-full font-black ${
                                  isOut
                                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                    : isLow
                                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                    : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                }`}
                              >
                                {p.stock} {lang === 'th' ? 'ชิ้นในคลัง' : 'in stock'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-1.5 flex-wrap">
                          {/* Inline Quick Stock Adjustments */}
                          <div className="flex items-center gap-1 bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-1">
                            <button
                              type="button"
                              onClick={() => handleQuickRestock(p.id, -1)}
                              disabled={p.stock <= 0}
                              title="-1"
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickRestock(p.id, 1)}
                              title="+1"
                              className="px-1.5 py-1 rounded-lg text-[10px] font-black text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer tabular-nums"
                            >
                              +1
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickRestock(p.id, 10)}
                              title="+10"
                              className="px-1.5 py-1 rounded-lg text-[10px] font-black text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer tabular-nums"
                            >
                              +10
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickRestock(p.id, 50)}
                              title="+50"
                              className="px-1.5 py-1 rounded-lg text-[10px] font-black text-rose-500 hover:bg-rose-500/10 cursor-pointer tabular-nums"
                            >
                              +50
                            </button>
                          </div>

                          {editingId === p.id ? (
                            <div className="flex items-center gap-1 bg-rose-500/10 text-rose-500 text-[10px] font-black px-2 py-1 rounded-lg">
                              Editing...
                            </div>
                          ) : (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleEditClick(p)}
                                className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all active:scale-90 cursor-pointer"
                                title={t.editProduct}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingId(p.id)}
                                className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all active:scale-90 cursor-pointer"
                                title={t.deleteProduct}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Column: Edit / Add Form */}
            <div className="space-y-4" id="product-form-container">
              <div className="liquid-glass-card rounded-3xl p-5 transition-all duration-300">
              <h3 className="font-extrabold text-sm text-slate-800 dark:text-white mb-4 flex items-center gap-2">
                <Plus className="w-4 h-4 text-rose-500" />
                <span>{editingId ? t.editProduct : t.addProduct}</span>
              </h3>

              <form onSubmit={handleFormSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">{t.productNameTh}</label>
                  <input
                    type="text"
                    required
                    value={formNameTh}
                    onChange={(e) => setFormNameTh(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-xl text-slate-800 dark:text-white placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">{t.productNameEn}</label>
                  <input
                    type="text"
                    required
                    value={formNameEn}
                    onChange={(e) => setFormNameEn(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-xl text-slate-800 dark:text-white placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">{t.productPrice}</label>
                    <input
                      type="number"
                      required
                      value={formPrice}
                      onChange={(e) => setFormPrice(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-xl text-slate-800 dark:text-white placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">{t.productStock}</label>
                    <input
                      type="number"
                      required
                      value={formStock}
                      onChange={(e) => setFormStock(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-xl text-slate-800 dark:text-white placeholder-slate-400 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">{t.productCategory}</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as Category)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 rounded-xl text-slate-800 dark:text-white text-xs focus:outline-none"
                  >
                    <option value="snacks">{t.catSnacks}</option>
                    <option value="soymilk">{t.catSoymilk}</option>
                    <option value="milk">{t.catMilk}</option>
                    <option value="drinks">{t.catDrinks}</option>
                    <option value="ginger">{t.catGinger}</option>
                    <option value="toast">{t.catToast}</option>
                    <option value="sauces">{t.catSauces}</option>
                    <option value="toppings">{t.catToppings}</option>
                    <option value="fruit">{t.catFruit}</option>
                    <option value="donuts">{t.catDonuts}</option>
                    <option value="beverages">{t.catBeverages}</option>
                    <option value="desserts">{t.catDesserts}</option>
                  </select>
                </div>

                {/* RICH TEXT DESCRIPTION EDITORS WITH IMAGE UPLOADING */}
                <div className="space-y-3">
                  <RichTextEditor
                    lang={lang}
                    label={lang === 'th' ? "คำอธิบายสินค้า (ภาษาไทย)" : "Description (Thai)"}
                    value={formDescTh}
                    onChange={(val) => setFormDescTh(val)}
                  />
                  <RichTextEditor
                    lang={lang}
                    label={lang === 'th' ? "คำอธิบายสินค้า (ภาษาอังกฤษ)" : "Description (English)"}
                    value={formDescEn}
                    onChange={(val) => setFormDescEn(val)}
                  />
                </div>

                {/* VISUAL IMAGE UPLOADER */}
                <ImageUploader 
                  lang={lang} 
                  currentValue={formImage} 
                  onChange={(url) => setFormImage(url)} 
                />

                <div className="flex gap-2 pt-2">
                  {editingId ? (
                    <>
                      <button
                        type="submit"
                        className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-xl shadow-md transition-all active:scale-95"
                      >
                        {t.save}
                      </button>
                      <button
                        type="button"
                        onClick={handleCancel}
                        className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl transition-all active:scale-95"
                      >
                        {t.cancel}
                      </button>
                    </>
                  ) : (
                    <button
                      type="submit"
                      className="w-full py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-xl shadow-md transition-all active:scale-95 flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{t.addProduct}</span>
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>
        </div>
      )}

      {/* INGREDIENTS STOCK & REFILL ALARM TAB */}
      {activeTab === 'ingredients' && (
        <IngredientInventoryManager lang={lang} />
      )}

      {/* CHEF'S DAILY SPECIAL RECURRING WEEKLY SCHEDULE TAB */}
      {activeTab === 'specials' && (
        <ChefSpecialScheduleAdmin lang={lang} />
      )}

      {/* INVENTORY INSIGHT D3.JS TAB */}
      {activeTab === 'insight' && (
        <div className="space-y-6">
          <AdminPeakHoursCard
            orders={orders}
            lang={lang}
            onOpenOrdersTab={() => selectAdminTab('orders')}
          />
          <InventoryInsightD3
            products={products}
            orders={orders}
            lang={lang}
            onRestockSkus={handleRestockIngredientSkus}
          />
        </div>
      )}

      {/* WALK-IN POS DIAL PAD TAB */}
      {activeTab === 'pos' && (
        <AdminPosDialPad
          products={products}
          lang={lang}
          onOrderCreated={async () => {
            await Promise.all([fetchProducts(), fetchOrders()]);
            onRefreshProducts();
          }}
          onOpenKds={() => selectAdminTab('kds')}
        />
      )}

      {/* KITCHEN DISPLAY SYSTEM (KDS) TAB */}
      {activeTab === 'kds' && (
        <KitchenDisplaySystem
          orders={orders}
          lang={lang}
          onAdvanceStatus={handleOrderStatusChange}
          onRefreshOrders={fetchOrders}
          onCancelAndRestore={handleCancelOrderAndRestoreStock}
        />
      )}

      {/* ORDERS & STOCK RESTORE TAB */}
      {activeTab === 'orders' && (
        <div className="liquid-glass-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-rose-500" />
              <h3 className="font-black text-base text-slate-800 dark:text-white">
                {lang === 'th' ? 'คิวออเดอร์หน้าร้าน & คืนสต็อก' : 'Storefront Orders & Stock Restore'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                fetchOrders();
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{lang === 'th' ? 'รีเฟรช' : 'Refresh'}</span>
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-400">
              {lang === 'th' ? 'ยังไม่มีคำสั่งซื้อในระบบ' : 'No customer orders recorded yet.'}
            </div>
          ) : (
            <div className="space-y-3 max-h-[68vh] overflow-y-auto pr-1">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200/70 dark:border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-black text-slate-800 dark:text-white">
                        #{order.id}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 text-[11px] truncate">
                        {order.userEmail}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {order.paymentMethod.toUpperCase()} • ฿{order.total}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {order.items.map((item, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 text-slate-700 dark:text-slate-200"
                        >
                          {lang === 'th' ? item.nameTh : item.nameEn} ×{item.quantity}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={order.status}
                      onChange={(e) =>
                        handleOrderStatusChange(
                          order.id,
                          e.target.value as Order['status']
                        )
                      }
                      className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-800 dark:text-white cursor-pointer"
                    >
                      <option value="pending">{t.orderPending}</option>
                      <option value="preparing">{t.orderPreparing}</option>
                      <option value="ready">{t.orderReady}</option>
                      <option value="completed">{t.orderCompleted}</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => handleCancelOrderAndRestoreStock(order.id)}
                      className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500 text-rose-600 hover:text-white border border-rose-500/25 text-xs font-extrabold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>
                        {lang === 'th' ? 'ยกเลิก & คืนสต็อก' : 'Cancel & Restore Stock'}
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* DATABASE MIGRATION TAB */}
      {activeTab === 'migration' && (
        <div className="space-y-6">
          {/* Visual SQL to NoSQL Schema Comparison */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-xl border border-slate-100 dark:border-slate-800 transition-all duration-300">
            <h3 className="font-extrabold text-base text-slate-800 dark:text-white mb-1 flex items-center gap-2">
              <Layers className="w-5 h-5 text-rose-500" />
              <span>{t.dbMigrationTitle}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
              {t.dbMigrationDesc}
            </p>

            <div className="grid grid-cols-1 lg:grid-cols-7 gap-4 items-center">
              {/* Supabase SQL Panel */}
              <div className="lg:col-span-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-150 dark:border-slate-800">
                <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-200/60 dark:border-slate-800">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500"></div>
                  <span className="font-black text-xs text-slate-700 dark:text-slate-300">Supabase (PostgreSQL)</span>
                </div>
                
                <div className="space-y-3 font-mono text-[10px]">
                  {/* Table Products */}
                  <div className="bg-white dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm">
                    <div className="text-rose-500 font-extrabold mb-1">TABLE: products</div>
                    <div className="text-slate-500 dark:text-slate-400">
                      • id: uuid [PK]<br />
                      • name_th: varchar<br />
                      • name_en: varchar<br />
                      • price: numeric<br />
                      • category: varchar<br />
                      • stock: integer<br />
                      • image_url: text
                    </div>
                  </div>

                  {/* Table Orders */}
                  <div className="bg-white dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm">
                    <div className="text-rose-500 font-extrabold mb-1">TABLE: orders</div>
                    <div className="text-slate-500 dark:text-slate-400">
                      • id: uuid [PK]<br />
                      • user_id: uuid [FK -&gt; profiles]<br />
                      • subtotal: numeric<br />
                      • discount: numeric<br />
                      • total: numeric<br />
                      • status: varchar<br />
                      • created_at: timestamp
                    </div>
                  </div>
                </div>
              </div>

              {/* Migration Arrow */}
              <div className="lg:col-span-1 flex flex-col items-center justify-center gap-2 py-4">
                <div className={`w-12 h-12 rounded-full bg-rose-500/10 text-rose-500 flex items-center justify-center border border-rose-500/20 ${migrating ? 'animate-spin' : ''}`}>
                  <RefreshCw className="w-6 h-6" />
                </div>
                <div className="text-[10px] font-black uppercase text-slate-400 tracking-wider">MIGRATE</div>
                <div className="hidden lg:block w-full h-0.5 bg-gradient-to-r from-emerald-500 to-rose-500 relative">
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-rose-500 animate-ping"></div>
                </div>
              </div>

              {/* Firebase NoSQL Panel */}
              <div className="lg:col-span-3 bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-150 dark:border-slate-800">
                <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-200/60 dark:border-slate-800">
                  <div className="w-2.5 h-2.5 rounded-full bg-orange-500"></div>
                  <span className="font-black text-xs text-slate-700 dark:text-slate-300">Firebase Firestore (NoSQL)</span>
                </div>

                <div className="space-y-3 font-mono text-[10px]">
                  {/* Collection Products */}
                  <div className="bg-white dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm">
                    <div className="text-orange-500 font-extrabold mb-1">COLLECTION: products</div>
                    <div className="text-slate-500 dark:text-slate-400">
                      📄 Document: [productId] (JSON object)<br />
                      &nbsp;&nbsp;↳ nameTh: string<br />
                      &nbsp;&nbsp;↳ nameEn: string<br />
                      &nbsp;&nbsp;↳ price: number<br />
                      &nbsp;&nbsp;↳ stock: number<br />
                      &nbsp;&nbsp;↳ category: string<br />
                      &nbsp;&nbsp;↳ image: string
                    </div>
                  </div>

                  {/* Collection Orders */}
                  <div className="bg-white dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 shadow-sm">
                    <div className="text-orange-500 font-extrabold mb-1">COLLECTION: orders</div>
                    <div className="text-slate-500 dark:text-slate-400">
                      📄 Document: [orderId] (Nested JSON)<br />
                      &nbsp;&nbsp;↳ userId: string<br />
                      &nbsp;&nbsp;↳ items: Array (Nested maps)<br />
                      &nbsp;&nbsp;↳ total: number<br />
                      &nbsp;&nbsp;↳ status: string<br />
                      &nbsp;&nbsp;↳ createdAt: Timestamp
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Migration Control Bar */}
            <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {migrated ? (
                  <div className="flex items-center gap-1.5 text-emerald-500 bg-emerald-500/10 px-3 py-1.5 rounded-xl font-bold text-xs border border-emerald-500/20">
                    <CheckCircle className="w-4 h-4" />
                    <span>{t.migrationSuccess}</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-amber-500 bg-amber-500/10 px-3 py-1.5 rounded-xl font-bold text-xs border border-amber-500/20">
                    <AlertCircle className="w-4 h-4" />
                    <span>{t.migrationIdle}</span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleStartMigration}
                disabled={migrating}
                className="flex items-center justify-center gap-2 px-6 py-3 bg-rose-500 hover:bg-rose-600 disabled:bg-rose-400 text-white rounded-2xl font-bold text-xs shadow-lg shadow-rose-500/10 hover:shadow-rose-500/20 transition-all active:scale-95 disabled:scale-100 cursor-pointer"
              >
                {migrating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{t.migrationRunning}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>{t.migrateButton}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Migration Terminal Logs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Box: Database Migration Terminal */}
            <div className="bg-slate-950 rounded-3xl p-5 border border-slate-800 shadow-xl flex flex-col h-[350px]">
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-rose-500" />
                  <span className="font-mono text-xs font-bold text-slate-300">{t.migrationLogs}</span>
                </div>
                <div className="flex gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                </div>
              </div>

              <div className="flex-1 font-mono text-[10px] text-slate-300 overflow-y-auto space-y-1.5 pr-1 selection:bg-rose-500/30">
                {migrationLogs.length === 0 ? (
                  <div className="text-slate-600 italic">No migration logs found. Press "Start Migration Process" to begin database schema translation.</div>
                ) : (
                  migrationLogs.map((log, idx) => (
                    <div 
                      key={idx} 
                      className={
                        log.includes('SUCCESS') || log.includes('Complete') || log.includes('MATCHED')
                          ? 'text-emerald-400 font-bold' 
                          : log.includes('Step') 
                            ? 'text-rose-400 font-bold' 
                            : 'text-slate-300'
                      }
                    >
                      {log}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Right Box: Live Firestore API Playground */}
            <div className="bg-slate-950 rounded-3xl p-5 border border-slate-800 shadow-xl flex flex-col h-[350px]">
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Code className="w-4 h-4 text-orange-500" />
                  <span className="font-mono text-xs font-bold text-slate-300">Live Firestore API Logs & Playground</span>
                </div>
                <button
                  type="button"
                  onClick={handleClearLogs}
                  className="p-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer"
                  title="Clear Logs"
                >
                  <Trash className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex-1 font-mono text-[10px] text-slate-300 overflow-y-auto space-y-3 pr-1 selection:bg-orange-500/30">
                {firestoreLogs.length === 0 ? (
                  <div className="text-slate-600 italic">
                    Waiting for Firestore CRUD operations... Add, edit, or delete items in the inventory tab, or make a mock purchase to see live firestore API calls reflected here!
                  </div>
                ) : (
                  firestoreLogs.map((log, idx) => (
                    <div key={idx} className="p-2 bg-slate-900/40 rounded-xl border border-slate-900 space-y-1">
                      <div className="flex items-center justify-between text-slate-500 border-b border-slate-900/50 pb-1">
                        <span className="text-orange-400 font-bold">{log.action}</span>
                        <span>{log.timestamp}</span>
                      </div>
                      <pre className="text-[9px] text-slate-300 overflow-x-auto whitespace-pre-wrap leading-tight">
                        {log.code}
                      </pre>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOM DELETE CONFIRMATION MODAL (Prevents browser blocks) */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-150 dark:border-slate-800 text-center space-y-4">
            <div className="inline-flex p-3 bg-rose-500/10 text-rose-500 rounded-full">
              <Trash2 className="w-6 h-6 animate-bounce" />
            </div>
            <div>
              <h4 className="font-extrabold text-base text-slate-800 dark:text-white">
                {lang === 'th' ? "ยืนยันการลบสินค้า" : "Confirm Delete"}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                {lang === 'th' 
                  ? "คุณแน่ใจหรือไม่ที่จะลบสินค้านี้ออกจากคลัง? การดำเนินการนี้ไม่สามารถย้อนกลับได้" 
                  : "Are you sure you want to delete this product? This action cannot be undone."}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-xl shadow-md transition-all active:scale-95 cursor-pointer"
              >
                {lang === 'th' ? "ลบสินค้า" : "Delete"}
              </button>
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs rounded-xl transition-all active:scale-95 cursor-pointer"
              >
                {lang === 'th' ? "ยกเลิก" : "Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STORE SETTINGS MODAL */}
      <StoreSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        lang={lang}
      />

      {/* MAP EDIT MODAL */}
      <MapEditModal
        isOpen={isMapOpen}
        onClose={() => setIsMapOpen(false)}
        lang={lang}
        onSaved={() => {}}
      />
    </div>
  );
};
