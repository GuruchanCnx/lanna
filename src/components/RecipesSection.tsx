import React, { useState, useEffect, useRef } from 'react';
import {
  ChefHat,
  Clock,
  Users,
  ShoppingBag,
  ArrowUpRight,
  Check,
  Sparkles,
  BookOpen,
  Plus,
  Minus,
  RotateCcw,
  Calculator,
  Flame,
} from 'lucide-react';
import { Language } from '../lib/translations';
import { Product, CartItem } from '../lib/types';
import { triggerHaptic } from '../lib/haptics';
import { PaThongKoPrepLoop } from './PaThongKoPrepLoop';

import benedictImg from '../assets/images/recipe_patongko_benedict_1796327970016.jpg';
import oatBowlImg from '../assets/images/recipe_soymilk_oat_bowl_1796327969551.jpg';
import frenchToastImg from '../assets/images/recipe_patongko_french_toast_1796327970423.jpg';
import gingerParfaitImg from '../assets/images/ginger_tea_tofu_1792924697834.jpg';

interface RecipeIngredient {
  baseQty?: number;
  unitTh?: string;
  unitEn?: string;
  nameTh: string;
  nameEn: string;
}

interface RecipeDefinition {
  id: string;
  tag: 'patongko' | 'soymilk';
  image: string;
  prepMinutes: number;
  servings: number;
  badgeTh: string;
  badgeEn: string;
  titleTh: string;
  titleEn: string;
  subtitleTh: string;
  subtitleEn: string;
  featuredProductIds: string[];
  ingredients: RecipeIngredient[];
  stepsTh: string[];
  stepsEn: string[];
}

function formatScaledQuantity(value: number): string {
  const whole = Math.floor(value + 1e-6);
  const frac = value - whole;
  const fractionPairs: [number, string][] = [
    [0.25, '¼'],
    [1 / 3, '⅓'],
    [0.5, '½'],
    [2 / 3, '⅔'],
    [0.75, '¾'],
  ];

  for (const [target, glyph] of fractionPairs) {
    if (Math.abs(frac - target) < 0.06) {
      return whole > 0 ? `${whole}${glyph}` : glyph;
    }
  }

  if (frac < 0.04) {
    return `${whole}`;
  }
  return Number(value.toFixed(1)).toString();
}

const BREAKFAST_RECIPES: RecipeDefinition[] = [
  {
    id: 'patongko-benedict',
    tag: 'patongko',
    image: benedictImg,
    prepMinutes: 8,
    servings: 1,
    badgeTh: 'เมนูซิกเนเจอร์ยามเช้า',
    badgeEn: 'Signature Morning Dish',
    titleTh: 'ปาท่องโก๋เอ้กเบเนดิกต์สังขยาใบเตย',
    titleEn: 'Crispy Pa Thong Ko Eggs Benedict',
    subtitleTh: 'นำปาท่องโก๋สะบัดน้ำมันมาอบอุ่นแทนอิงลิชมัฟฟิน ท็อปไข่ลวกเยิ้มๆ ราดสังขยาใบเตยและโหระพา',
    subtitleEn: 'Swap English muffins for golden oil-spun Pa Thong Ko halves topped with poached eggs, Thai basil, and warm pandan kaya drizzle.',
    featuredProductIds: ['snack-1', 'sauce-2', 'soymilk-1'],
    ingredients: [
      {
        baseQty: 2,
        unitTh: 'ตัว',
        unitEn: 'pcs',
        nameTh: 'ปาท่องโก๋วันชัย (ผ่าครึ่งตามยาว)',
        nameEn: 'Wanchai Pa Thong Ko (halved lengthwise)',
      },
      {
        baseQty: 2,
        unitTh: 'ช้อนโต๊ะ',
        unitEn: 'tbsp',
        nameTh: 'สังขยาใบเตยสดวันชัย',
        nameEn: 'Wanchai Fresh Pandan Kaya',
      },
      {
        baseQty: 2,
        unitTh: 'ฟอง',
        unitEn: 'eggs',
        nameTh: 'ไข่ไก่ลวกสุกกำลังดี',
        nameEn: 'Soft-poached pasture eggs',
      },
      {
        baseQty: 1,
        unitTh: 'แก้ว',
        unitEn: 'cup',
        nameTh: 'น้ำเต้าหู้ธรรมดาอุ่นๆ สำหรับเสิร์ฟคู่',
        nameEn: 'Warm Wanchai Plain Soymilk on the side',
      },
      {
        nameTh: 'ใบโหระพาสดและพริกไทยดำบดหยาบ (เล็กน้อย)',
        nameEn: 'Fresh Thai basil & cracked black pepper (to taste)',
      },
    ],
    stepsTh: [
      'อุ่นปาท่องโก๋ในหม้อทอดไร้น้ำมัน 180°C นาน 2 นาทีให้ผิวกลับมากรอบฟู',
      'จัดปาท่องโก๋ลงจาน ป้ายสังขยาใบเตยอุ่นๆ บางๆ ให้ทั่วหน้าขนม',
      'วางไข่ลวกลงด้านบน โรยใบโหระพา พริกไทยดำ และเสิร์ฟคู่กับน้ำเต้าหู้ร้อนทันที',
    ],
    stepsEn: [
      'Crisp the halved Pa Thong Ko in an air fryer or toaster oven at 180°C for 2 minutes.',
      'Spoon a silky ribbon of warm pandan kaya across the crispy ridges.',
      'Crown with poached eggs, torn Thai basil, black pepper, and pair with hot soy milk.',
    ],
  },
  {
    id: 'soymilk-oat-bowl',
    tag: 'soymilk',
    image: oatBowlImg,
    prepMinutes: 6,
    servings: 1,
    badgeTh: 'โปรตีนพืชคลีน 100%',
    badgeEn: 'Plant-Protein Bowl',
    titleTh: 'โอ๊ตมีลน้ำเต้าหู้งาดำมะม่วงสุก',
    titleEn: 'Black Sesame Soy Milk Oat & Mango Bowl',
    subtitleTh: 'อาหารเช้าโปรตีนพืชสูง ต้มข้าวโอ๊ตและเมล็ดเจียในน้ำเต้าหู้คั้นสดจนหอมข้น ท็อปมะม่วงสุกเชียงใหม่',
    subtitleEn: 'A velvety plant-protein morning porridge simmered in pure soy milk & roasted black sesame, finished with sweet Thai mango.',
    featuredProductIds: ['soymilk-4', 'soymilk-1', 'topping-1'],
    ingredients: [
      {
        baseQty: 250,
        unitTh: 'มล.',
        unitEn: 'ml',
        nameTh: 'น้ำเต้าหู้งาดำ (หรือน้ำเต้าหู้ธรรมดาวันชัย)',
        nameEn: 'Wanchai Black Sesame or Plain Soymilk',
      },
      {
        baseQty: 0.5,
        unitTh: 'ถ้วย',
        unitEn: 'cup',
        nameTh: 'ข้าวโอ๊ตแผ่นหยาบ',
        nameEn: 'Rolled oats',
      },
      {
        baseQty: 1,
        unitTh: 'ช้อนชา',
        unitEn: 'tsp',
        nameTh: 'เมล็ดเจีย',
        nameEn: 'Chia seeds',
      },
      {
        baseQty: 0.5,
        unitTh: 'ลูก',
        unitEn: 'mango',
        nameTh: 'มะม่วงสุกหั่นเต๋า + อัลมอนด์คั่ว',
        nameEn: 'Ripe diced Thai mango & toasted almonds',
      },
      {
        baseQty: 1,
        unitTh: 'ช้อนโต๊ะ',
        unitEn: 'tbsp',
        nameTh: 'เมล็ดแมงลักพองตัวเพิ่มกากใย (ไม่บังคับ)',
        nameEn: 'Wanchai Basil Seeds for extra fiber (optional)',
      },
    ],
    stepsTh: [
      'ตั้งไฟอ่อนใส่น้ำเต้าหู้งาดำลงหม้อ พอเริ่มมีฟองอ่อนๆ เติมข้าวโอ๊ตและเมล็ดเจีย',
      'คนต่อเนื่อง 4 นาทีจนเนื้อเนียนข้นเป็นครีม ระวังอย่าให้น้ำเต้าหู้เดือดพล่าน',
      'ตักใส่ชาม จัดหน้าด้วยมะม่วงสุก อัลมอนด์ และเมล็ดแมงลัก พร้อมทานอุ่นๆ',
    ],
    stepsEn: [
      'Warm Black Sesame Soymilk over low heat until steaming gently (avoid rapid boiling).',
      'Stir in rolled oats and chia seeds, simmering 4 minutes until creamy and thick.',
      'Transfer to a stoneware bowl and top with diced mango, almonds, and basil seeds.',
    ],
  },
  {
    id: 'patongko-french-toast',
    tag: 'patongko',
    image: frenchToastImg,
    prepMinutes: 7,
    servings: 2,
    badgeTh: 'เมนูครอบครัวแบ่งกันทาน',
    badgeEn: 'Table Sharing Favorite',
    titleTh: 'ปาท่องโก๋เฟรนช์โทสต์คาราเมลนมข้น',
    titleEn: 'Pa Thong Ko Condensed-Milk Crunch Bites',
    subtitleTh: 'หั่นปาท่องโก๋เป็นลูกเต๋า คลุกไข่ผสมน้ำเต้าหู้เล็กน้อยแล้วจี่กระทะเนย ทานคู่ลาเต้งาดำร้อน',
    subtitleEn: 'Bite-sized Pa Thong Ko soaked briefly in soy milk custard, pan-seared crisp, and finished with condensed milk & peanuts.',
    featuredProductIds: ['snack-1', 'sauce-1', 'soymilk-4'],
    ingredients: [
      {
        baseQty: 3,
        unitTh: 'ตัว',
        unitEn: 'pcs',
        nameTh: 'ปาท่องโก๋วันชัย (หั่นเป็นชิ้นพอดีคำ)',
        nameEn: 'Wanchai Pa Thong Ko (cut into bite-sized cubes)',
      },
      {
        baseQty: 3,
        unitTh: 'ช้อนโต๊ะ',
        unitEn: 'tbsp',
        nameTh: 'น้ำเต้าหู้ธรรมดา สำหรับชุบคัสตาร์ด',
        nameEn: 'Wanchai Plain Soymilk for custard dip',
      },
      {
        baseQty: 1,
        unitTh: 'ฟอง',
        unitEn: 'egg',
        nameTh: 'ไข่ไก่สด ตีผสมน้ำเต้าหู้',
        nameEn: 'Egg whisked with soy milk & pinch of salt',
      },
      {
        baseQty: 2,
        unitTh: 'ช้อนโต๊ะ',
        unitEn: 'tbsp',
        nameTh: 'นมข้นหวานวันชัย + ถั่วลิสงคั่วบดหยาบ',
        nameEn: 'Wanchai Condensed Milk Dip + crushed peanuts',
      },
      {
        baseQty: 2,
        unitTh: 'แก้ว',
        unitEn: 'cups',
        nameTh: 'น้ำเต้าหู้งาดำร้อน สำหรับดื่มเคียง',
        nameEn: 'Warm Black Sesame Soymilk alongside',
      },
    ],
    stepsTh: [
      'นำชิ้นปาท่องโก๋ลงชุบส่วนผสมไข่และน้ำเต้าหู้ให้เคลือบบางๆ ทันทีไม่ให้แฉะ',
      'จี่บนกระทะเทฟลอนไฟกลางพร้อมเนยเล็กน้อยจนเหลืองกรอบทุกด้าน',
      'จัดใส่จาน ราดนมข้นหวาน โรยถั่วลิสงคั่ว เสิร์ฟคู่น้ำเต้าหู้งาดำอุ่นๆ',
    ],
    stepsEn: [
      'Quickly toss Pa Thong Ko cubes in the egg-soymilk mixture so the outside stays crisp.',
      'Pan-sear in a lightly buttered skillet over medium heat until golden on all sides.',
      'Pile onto a warm plate, drizzle with condensed milk & peanuts, and serve with sesame soymilk.',
    ],
  },
  {
    id: 'ginger-douhua-parfait',
    tag: 'soymilk',
    image: gingerParfaitImg,
    prepMinutes: 5,
    servings: 1,
    badgeTh: 'ทำเสร็จไวใน 5 นาที',
    badgeEn: 'Ready in 5 Minutes',
    titleTh: 'พาร์เฟต์เต้าฮวยน้ำขิงธัญพืชกรุบกรอบ',
    titleEn: 'Warm Ginger Douhua & Crispy Cruller Parfait',
    subtitleTh: 'จับคู่เต้าฮวยน้ำขิงเนื้อเนียนกับข้าวบาร์เลย์และปาท่องโก๋หั่นเต๋าอบกรอบ อุ่นท้องตื่นสดใสยามเช้า',
    subtitleEn: 'Silky ginger-syrup tofu pudding layered with wholesome pearl barley, basil seeds, and crisp toasted Pa Thong Ko croutons.',
    featuredProductIds: ['ginger-3', 'topping-3', 'snack-1'],
    ingredients: [
      {
        baseQty: 1,
        unitTh: 'ถ้วย',
        unitEn: 'cup',
        nameTh: 'เต้าฮวยน้ำขิงวันชัย',
        nameEn: 'Wanchai Tofu Pudding in Ginger Syrup',
      },
      {
        baseQty: 1,
        unitTh: 'ส่วน',
        unitEn: 'portion',
        nameTh: 'ท็อปปิ้งข้าวบาร์เลย์ต้มสุก',
        nameEn: 'Wanchai Pearl Barley topping',
      },
      {
        baseQty: 1,
        unitTh: 'ตัว',
        unitEn: 'pc',
        nameTh: 'ปาท่องโก๋กรอบ (อบแล้วหักเป็นครุตองชิ้นเล็ก)',
        nameEn: 'Crispy Pa Thong Ko broken into warm croutons',
      },
    ],
    stepsTh: [
      'อุ่นน้ำขิงให้ร้อนกำลังดี ตักเต้าฮวยเนื้อเนียนลงในถ้วยแก้วใส',
      'เรียงข้าวบาร์เลย์ต้มสุกด้านบน แล้วราดน้ำขิงร้อนๆ รอบขอบถ้วย',
      'วางชิ้นปาท่องโก๋กรอบด้านบนสุดก่อนเสิร์ฟเพื่อให้คงความกรุบกรอบทุกคำ',
    ],
    stepsEn: [
      'Warm the spicy ginger syrup and gently spoon silky tofu pudding into a breakfast glass.',
      'Spoon cooked pearl barley over the custard and ladle hot ginger syrup around the edges.',
      'Finish with crisp Pa Thong Ko croutons right before eating for hot-and-crunchy contrast.',
    ],
  },
];

interface RecipesSectionProps {
  lang: Language;
  isSimple?: boolean;
  products: Product[];
  cart: CartItem[];
  onAddToCart: (product: Product) => void;
  onBrowseCatalogProduct: (product: Product) => void;
}

export const RecipesSection: React.FC<RecipesSectionProps> = ({
  lang,
  isSimple = false,
  products,
  cart,
  onAddToCart,
  onBrowseCatalogProduct,
}) => {
  const [filter, setFilter] = useState<'all' | 'soymilk' | 'patongko'>('all');
  const [expandedRecipeId, setExpandedRecipeId] = useState<string>(BREAKFAST_RECIPES[0].id);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [addedBundleId, setAddedBundleId] = useState<string | null>(null);
  const bundleTimerRef = useRef<number | null>(null);
  const [servingsByRecipe, setServingsByRecipe] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    BREAKFAST_RECIPES.forEach((r) => {
      initial[r.id] = r.servings;
    });
    return initial;
  });

  useEffect(() => {
    return () => {
      if (bundleTimerRef.current) window.clearTimeout(bundleTimerRef.current);
    };
  }, []);

  const filteredRecipes = BREAKFAST_RECIPES.filter((r) =>
    filter === 'all' ? true : r.tag === filter
  );

  const toggleStep = (recipeId: string, stepIndex: number) => {
    triggerHaptic('light');
    const key = `${recipeId}-${stepIndex}`;
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const updateServings = (recipeId: string, nextServings: number) => {
    const clamped = Math.max(1, Math.min(12, nextServings));
    triggerHaptic('light');
    setServingsByRecipe((prev) => ({ ...prev, [recipeId]: clamped }));
  };

  const resolveProducts = (ids: string[]): Product[] =>
    ids
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));

  const handleAddBundle = (recipe: RecipeDefinition, currentServings: number) => {
    const linked = resolveProducts(recipe.featuredProductIds);
    const packMultiplier = Math.max(1, Math.ceil(currentServings / recipe.servings));
    let added = false;

    linked.forEach((p) => {
      const inCartQty = cart
        .filter((item) => item.product.id === p.id)
        .reduce((sum, item) => sum + item.quantity, 0);
      const availableToAdd = Math.max(0, p.stock - inCartQty);
      const targetAdd = Math.min(packMultiplier, availableToAdd);
      for (let i = 0; i < targetAdd; i += 1) {
        onAddToCart(p);
        added = true;
      }
    });

    if (added) {
      triggerHaptic('success');
      setAddedBundleId(recipe.id);
      if (bundleTimerRef.current) window.clearTimeout(bundleTimerRef.current);
      bundleTimerRef.current = window.setTimeout(() => setAddedBundleId(null), 1800);
    }
  };

  return (
    <section className="space-y-6" aria-labelledby="recipes-section-heading">
      {/* Header Banner */}
      <div className="liquid-glass-card rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
            <ChefHat className="w-4 h-4" />
            <span>{lang === 'th' ? 'ครัวสร้างสรรค์ยามเช้า · วันชัย เชียงใหม่' : 'Wanchai Home Breakfast Kitchen'}</span>
          </div>
          <h2
            id="recipes-section-heading"
            className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white leading-tight text-balance"
          >
            {lang === 'th'
              ? 'สูตรอาหารเช้าทำเองง่ายๆ จากน้ำเต้าหู้ & ปาท่องโก๋'
              : 'Creative Home Breakfasts with Soy Milk & Pa Thong Ko'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'th'
              ? 'ปรับจำนวนเสิร์ฟเพื่อให้เครื่องคำนวณวัตถุดิบปรับสัดส่วนให้อัตโนมัติ พร้อมสั่งชุดวัตถุดิบจากหน้าร้านได้ทันที'
              : 'Scale any recipe to your household servings with our live ingredient calculator, and add scaled store packs in one tap.'}
          </p>
        </div>

        {/* Filter Controls */}
        <div className="flex items-center gap-1.5 bg-slate-100/80 dark:bg-slate-900/80 p-1.5 rounded-2xl border border-slate-200/70 dark:border-white/10 self-start lg:self-auto">
          {[
            { id: 'all' as const, labelTh: 'ทั้งหมด', labelEn: 'All Recipes' },
            { id: 'patongko' as const, labelTh: 'ปาท่องโก๋', labelEn: 'Pa Thong Ko' },
            { id: 'soymilk' as const, labelTh: 'น้ำเต้าหู้', labelEn: 'Soy Milk' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setFilter(tab.id);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer ${
                filter === tab.id
                  ? 'bg-rose-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {lang === 'th' ? tab.labelTh : tab.labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* 15-Second Pa Thong Ko Breakfast Preparation Loop Showcase */}
      <PaThongKoPrepLoop
        lang={lang}
        onOrderPaThongKo={() => {
          const snack = products.find((p) => p.id === 'snack-1') || products[0];
          if (snack) onBrowseCatalogProduct(snack);
        }}
      />

      {/* Recipes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredRecipes.map((recipe) => {
          const linkedProducts = resolveProducts(recipe.featuredProductIds);
          const isExpanded = expandedRecipeId === recipe.id;
          const steps = lang === 'th' ? recipe.stepsTh : recipe.stepsEn;
          const currentServings = servingsByRecipe[recipe.id] ?? recipe.servings;
          const scaleFactor = currentServings / recipe.servings;
          const isScaled = currentServings !== recipe.servings;
          const packMultiplier = Math.max(1, Math.ceil(scaleFactor));
          const scaledPrepMinutes = Math.max(
            recipe.prepMinutes,
            Math.round(recipe.prepMinutes + Math.max(0, currentServings - recipe.servings) * 1.5)
          );
          const bundleCost = linkedProducts.reduce(
            (sum, prod) => sum + prod.price * packMultiplier,
            0
          );

          return (
            <article
              key={recipe.id}
              className="group liquid-glass-card rounded-3xl overflow-hidden flex flex-col justify-between transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-rose-500/10"
            >
              {/* Dish Photography with Smooth Hover Zoom & Subtle Floating Badges */}
              <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-950 overflow-hidden">
                <img
                  src={recipe.image}
                  alt={lang === 'th' ? recipe.titleTh : recipe.titleEn}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-108 will-change-transform"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-slate-950/15 pointer-events-none transition-opacity duration-500 group-hover:opacity-90" />

                {/* Floating Corner Badges */}
                <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 pointer-events-none z-10">
                  <div className="animate-float-gentle px-3 py-1.5 rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/20 text-white text-[11px] font-black flex items-center gap-1.5 shadow-lg transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-0.5">
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                    <span>{lang === 'th' ? recipe.badgeTh : recipe.badgeEn}</span>
                  </div>

                  <div className="animate-float-gentle-delayed px-2.5 py-1.5 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-white/40 dark:border-white/15 text-slate-900 dark:text-white text-[11px] font-black tabular-nums flex items-center gap-1 shadow-lg transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-0.5">
                    <Clock className="w-3.5 h-3.5 text-rose-500" />
                    <span>
                      {scaledPrepMinutes} {lang === 'th' ? 'นาที' : 'min'}
                    </span>
                  </div>
                </div>

                {/* Bottom Overlay Metadata & Title */}
                <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-3 text-white z-10">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3 text-[11px] font-bold text-amber-200 tabular-nums mb-1">
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {currentServings} {lang === 'th' ? 'เสิร์ฟ' : currentServings === 1 ? 'serving' : 'servings'}
                      </span>
                      {isScaled && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-300 font-black">
                            ×{Number(scaleFactor.toFixed(1))} {lang === 'th' ? 'สัดส่วน' : 'scaled'}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className={`font-black leading-tight text-white drop-shadow-sm transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5 ${isSimple ? 'text-xl' : 'text-lg'}`}>
                      {lang === 'th' ? recipe.titleTh : recipe.titleEn}
                    </h3>
                  </div>
                </div>
              </div>

              {/* Recipe Content, Interactive Ingredient Calculator & Catalog Links */}
              <div className="p-5 sm:p-6 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-4">
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {lang === 'th' ? recipe.subtitleTh : recipe.subtitleEn}
                  </p>

                  {/* Interactive Ingredient Serving Calculator */}
                  <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-950/75 border border-slate-200/70 dark:border-white/10 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/70 dark:border-white/10">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-rose-500/12 text-rose-500">
                          <Calculator className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <p className="text-xs font-black text-slate-800 dark:text-white leading-tight">
                            {lang === 'th' ? 'เครื่องคำนวณสัดส่วนวัตถุดิบ' : 'Interactive Ingredient Calculator'}
                          </p>
                          <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                            {lang === 'th'
                              ? `สูตรตั้งต้น ${recipe.servings} เสิร์ฟ · ปรับได้ 1–12 เสิร์ฟ`
                              : `Base recipe ${recipe.servings} serving(s) · Scale 1–12`}
                          </p>
                        </div>
                      </div>

                      {/* Servings Stepper Control */}
                      <div className="flex items-center gap-1.5">
                        {isScaled && (
                          <button
                            type="button"
                            onClick={() => updateServings(recipe.id, recipe.servings)}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                            title={lang === 'th' ? 'คืนค่าตั้งต้น' : 'Reset servings'}
                            aria-label={lang === 'th' ? 'คืนค่าตั้งต้น' : 'Reset servings'}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-0.5 shadow-2xs">
                          <button
                            type="button"
                            disabled={currentServings <= 1}
                            onClick={() => updateServings(recipe.id, currentServings - 1)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors cursor-pointer"
                            aria-label={lang === 'th' ? 'ลดจำนวนเสิร์ฟ' : 'Decrease servings'}
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="min-w-[54px] text-center text-xs font-black text-slate-900 dark:text-white tabular-nums px-1">
                            {currentServings} {lang === 'th' ? 'ที่' : 'srv'}
                          </span>
                          <button
                            type="button"
                            disabled={currentServings >= 12}
                            onClick={() => updateServings(recipe.id, currentServings + 1)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors cursor-pointer"
                            aria-label={lang === 'th' ? 'เพิ่มจำนวนเสิร์ฟ' : 'Increase servings'}
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Quick Multiplier Segmented Buttons */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {lang === 'th' ? 'ปรับด่วน:' : 'Quick Scale:'}
                      </span>
                      <div className="flex items-center gap-1 bg-white/80 dark:bg-slate-900/80 p-0.5 rounded-xl border border-slate-200/70 dark:border-white/10">
                        {[1, 2, 3, 4].map((mult) => {
                          const targetVal = recipe.servings * mult;
                          const isSelected = currentServings === targetVal;
                          return (
                            <button
                              key={mult}
                              type="button"
                              onClick={() => updateServings(recipe.id, targetVal)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-black tabular-nums transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-rose-500 text-white shadow-2xs'
                                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              {mult}× ({targetVal})
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Live Scaled Ingredients Readout */}
                    <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200 pt-1">
                      {recipe.ingredients.map((ing, idx) => {
                        const hasQty = typeof ing.baseQty === 'number';
                        const scaledQty = hasQty
                          ? formatScaledQuantity((ing.baseQty || 0) * scaleFactor)
                          : null;
                        const unit = lang === 'th' ? ing.unitTh : ing.unitEn;
                        const name = lang === 'th' ? ing.nameTh : ing.nameEn;

                        return (
                          <li
                            key={idx}
                            className="flex items-baseline justify-between gap-3 py-1 border-b border-dashed border-slate-200/70 dark:border-white/10 last:border-b-0"
                          >
                            <span className="text-slate-700 dark:text-slate-200 leading-snug">
                              {name}
                            </span>
                            {scaledQty && (
                              <span
                                className={`font-mono text-xs font-black tabular-nums whitespace-nowrap flex-shrink-0 transition-colors ${
                                  isScaled
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {scaledQty} {unit}
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Featured Wanchai Catalog Ingredients (Direct Links to Catalog & Quick Add) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-rose-500" />
                        <span>
                          {lang === 'th' ? 'วัตถุดิบจากหน้าร้านวันชัย' : 'Shop Recipe Ingredients'}
                        </span>
                      </span>
                      {packMultiplier > 1 && (
                        <span className="text-[10px] font-black text-rose-600 dark:text-rose-400 tabular-nums">
                          {lang === 'th'
                            ? `แนะนำ ${packMultiplier} ชุด (${currentServings} เสิร์ฟ)`
                            : `${packMultiplier}× pack for ${currentServings} srv`}
                        </span>
                      )}
                    </div>

                    <div className="space-y-2">
                      {linkedProducts.map((product) => {
                        const inCartQty = cart
                          .filter((c) => c.product.id === product.id)
                          .reduce((sum, c) => sum + c.quantity, 0);
                        const remaining = Math.max(0, product.stock - inCartQty);
                        const outOfStock = remaining <= 0;

                        return (
                          <div
                            key={product.id}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-50/90 dark:bg-slate-950/70 border border-slate-200/70 dark:border-white/10 transition-all duration-200 hover:border-rose-300 dark:hover:border-rose-500/40"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                onBrowseCatalogProduct(product);
                              }}
                              className="flex items-center gap-2.5 min-w-0 flex-1 text-left group/item cursor-pointer"
                              title={lang === 'th' ? 'ไปที่สินค้านี้ในเมนู' : 'View in product catalog'}
                            >
                              <img
                                src={product.image}
                                alt={lang === 'th' ? product.nameTh : product.nameEn}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded-xl object-cover flex-shrink-0 bg-white transition-transform duration-300 group-hover/item:scale-105"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-extrabold text-slate-800 dark:text-white truncate group-hover/item:text-rose-500 transition-colors flex items-center gap-1">
                                  <span className="truncate">
                                    {lang === 'th' ? product.nameTh : product.nameEn}
                                  </span>
                                  <ArrowUpRight className="w-3.5 h-3.5 text-rose-500 flex-shrink-0" />
                                </div>
                                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                                  <span className="text-rose-600 dark:text-rose-400 font-black">฿{product.price}</span>
                                  {' · '}
                                  <span>
                                    {outOfStock
                                      ? lang === 'th' ? 'หมดชั่วคราว' : 'Out of stock'
                                      : lang === 'th' ? `คงเหลือ ${remaining}` : `${remaining} left`}
                                  </span>
                                </div>
                              </div>
                            </button>

                            <button
                              type="button"
                              disabled={outOfStock}
                              onClick={() => onAddToCart(product)}
                              className={`min-h-[36px] px-3 rounded-xl text-[11px] font-black flex items-center gap-1 transition-all whitespace-nowrap flex-shrink-0 ${
                                outOfStock
                                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                                  : 'bg-rose-500 hover:bg-rose-600 text-white active:scale-95 shadow-xs cursor-pointer'
                              }`}
                              aria-label={`${lang === 'th' ? 'เพิ่ม' : 'Add'} ${lang === 'th' ? product.nameTh : product.nameEn}`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>{lang === 'th' ? 'ใส่ตะกร้า' : 'Add'}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Expandable Prep Steps & Checklist */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setExpandedRecipeId(isExpanded ? '' : recipe.id);
                      }}
                      aria-expanded={isExpanded}
                      className="w-full py-2.5 px-3.5 rounded-2xl bg-slate-100/80 dark:bg-slate-900/70 hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-extrabold flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <BookOpen className="w-3.5 h-3.5 text-rose-500" />
                        <span>
                          {isExpanded
                            ? lang === 'th' ? 'ซ่อนขั้นตอนการทำ' : 'Hide Preparation Steps'
                            : lang === 'th' ? 'ดูขั้นตอนทำทีละขั้น' : 'View Step-by-Step Method'}
                        </span>
                      </span>
                      <span className="text-[11px] text-rose-500 font-black tabular-nums">
                        {steps.length} {lang === 'th' ? 'ขั้นตอน' : 'steps'}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-3 p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-950/75 border border-slate-200/70 dark:border-white/10 space-y-2.5">
                        <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {lang === 'th' ? 'วิธีทำทีละขั้นตอน (แตะเพื่อเช็ค)' : 'Step-by-Step Method (Tap to Check)'}
                        </h4>
                        <div className="space-y-2">
                          {steps.map((stepText, idx) => {
                            const done = Boolean(checkedSteps[`${recipe.id}-${idx}`]);
                            return (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => toggleStep(recipe.id, idx)}
                                className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-start gap-2.5 text-xs cursor-pointer ${
                                  done
                                    ? 'bg-emerald-500/10 border-emerald-500/30 text-slate-500 dark:text-slate-400 line-through'
                                    : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                                }`}
                              >
                                <span
                                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black flex-shrink-0 mt-0.5 ${
                                    done
                                      ? 'bg-emerald-500 text-white'
                                      : 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  {done ? <Check className="w-3 h-3" /> : idx + 1}
                                </span>
                                <span className="leading-relaxed">{stepText}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bundle Add to Cart Footer */}
                <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddBundle(recipe, currentServings)}
                    className={`flex-1 min-h-[42px] px-4 py-2.5 rounded-2xl font-black text-xs flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer shadow-md tabular-nums ${
                      addedBundleId === recipe.id
                        ? 'bg-emerald-500 text-white shadow-emerald-500/20'
                        : 'bg-rose-500 hover:bg-rose-600 text-white shadow-rose-500/20'
                    }`}
                  >
                    {addedBundleId === recipe.id ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>{lang === 'th' ? 'เพิ่มวัตถุดิบลงตะกร้าแล้ว!' : 'Ingredients Added to Cart!'}</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4" />
                        <span>
                          {packMultiplier > 1
                            ? lang === 'th'
                              ? `สั่งชุดสำหรับ ${currentServings} เสิร์ฟ (฿${bundleCost})`
                              : `Add ${packMultiplier}× Bundle for ${currentServings} (฿${bundleCost})`
                            : lang === 'th'
                            ? `สั่งวัตถุดิบครบชุด (฿${bundleCost})`
                            : `Order Recipe Bundle (฿${bundleCost})`}
                        </span>
                      </>
                    )}
                  </button>
                  {linkedProducts[0] && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onBrowseCatalogProduct(linkedProducts[0]);
                      }}
                      className="min-h-[42px] px-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>{lang === 'th' ? 'ดูเมนู' : 'Catalog'}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
