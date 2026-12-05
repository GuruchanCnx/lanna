import React, { useState } from 'react';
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
} from 'lucide-react';
import { Language } from '../lib/translations';
import { Product, CartItem } from '../lib/types';
import { triggerHaptic } from '../lib/haptics';
import { PaThongKoPrepLoop } from './PaThongKoPrepLoop';

import benedictImg from '../assets/images/recipe_patongko_benedict_1796327970016.jpg';
import oatBowlImg from '../assets/images/recipe_soymilk_oat_bowl_1796327969551.jpg';
import frenchToastImg from '../assets/images/recipe_patongko_french_toast_1796327970423.jpg';
import gingerParfaitImg from '../assets/images/ginger_tea_tofu_1792924697834.jpg';

interface RecipeDefinition {
  id: string;
  tag: 'patongko' | 'soymilk';
  image: string;
  prepMinutes: number;
  servings: number;
  titleTh: string;
  titleEn: string;
  subtitleTh: string;
  subtitleEn: string;
  featuredProductIds: string[];
  ingredientsTh: string[];
  ingredientsEn: string[];
  stepsTh: string[];
  stepsEn: string[];
}

const BREAKFAST_RECIPES: RecipeDefinition[] = [
  {
    id: 'patongko-benedict',
    tag: 'patongko',
    image: benedictImg,
    prepMinutes: 8,
    servings: 1,
    titleTh: 'ปาท่องโก๋เอ้กเบเนดิกต์สังขยาใบเตย',
    titleEn: 'Crispy Pa Thong Ko Eggs Benedict',
    subtitleTh: 'นำปาท่องโก๋สะบัดน้ำมันมาอบอุ่นแทนอิงลิชมัฟฟิน ท็อปไข่ลวกเยิ้มๆ ราดสังขยาใบเตยและโหระพา',
    subtitleEn: 'Swap English muffins for golden oil-spun Pa Thong Ko halves topped with poached eggs, Thai basil, and warm pandan kaya drizzle.',
    featuredProductIds: ['snack-1', 'sauce-2', 'soymilk-1'],
    ingredientsTh: [
      'ปาท่องโก๋วันชัย 2 ตัว (ผ่าครึ่งตามยาว)',
      'สังขยาใบเตยสด 2 ช้อนโต๊ะ',
      'ไข่ไก่ลวกสุกกำลังดี 2 ฟอง',
      'ใบโหระพาสดและพริกไทยดำเล็กน้อย',
      'เสิร์ฟคู่น้ำเต้าหู้ธรรมดาอุ่นๆ 1 แก้ว',
    ],
    ingredientsEn: [
      '2 Wanchai Pa Thong Ko pieces (halved lengthwise)',
      '2 tbsp Wanchai Fresh Pandan Custard (Kaya)',
      '2 soft-poached pasture eggs',
      'Fresh Thai basil & cracked black pepper',
      '1 warm cup of Wanchai Plain Soymilk on the side',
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
    titleTh: 'โอ๊ตมีลน้ำเต้าหู้งาดำมะม่วงสุก',
    titleEn: 'Black Sesame Soy Milk Oat & Mango Bowl',
    subtitleTh: 'อาหารเช้าโปรตีนพืชสูง ต้มข้าวโอ๊ตและเมล็ดเจียในน้ำเต้าหู้คั้นสดจนหอมข้น ท็อปมะม่วงสุกเชียงใหม่',
    subtitleEn: 'A velvety plant-protein morning porridge simmered in pure soy milk & roasted black sesame, finished with sweet Thai mango.',
    featuredProductIds: ['soymilk-4', 'soymilk-1', 'topping-1'],
    ingredientsTh: [
      'น้ำเต้าหู้งาดำ (หรือน้ำเต้าหู้ธรรมดา) 250 มล.',
      'ข้าวโอ๊ตแผ่นหยาบ 1/2 ถ้วย + เมล็ดเจีย 1 ช้อนชา',
      'มะม่วงสุกหั่นเต๋า + อัลมอนด์สับคั่ว',
      'เมล็ดแมงลักพองตัวเพิ่มกากใย (ไม่บังคับ)',
    ],
    ingredientsEn: [
      '250ml Wanchai Black Sesame or Plain Soymilk',
      '1/2 cup rolled oats + 1 tsp chia seeds',
      'Diced ripe Thai mango & toasted almonds',
      'Optional Wanchai Basil Seeds for extra fiber crunch',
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
    titleTh: 'ปาท่องโก๋เฟรนช์โทสต์คาราเมลนมข้น',
    titleEn: 'Pa Thong Ko Condensed-Milk Crunch Bites',
    subtitleTh: 'หั่นปาท่องโก๋เป็นลูกเต๋า คลุกไข่ผสมน้ำเต้าหู้เล็กน้อยแล้วจี่กระทะเนย ทานคู่ลาเต้งาดำร้อน',
    subtitleEn: 'Bite-sized Pa Thong Ko soaked briefly in soy milk custard, pan-seared crisp, and finished with condensed milk & peanuts.',
    featuredProductIds: ['snack-1', 'sauce-1', 'soymilk-4'],
    ingredientsTh: [
      'ปาท่องโก๋ 3 ตัว หั่นเป็นชิ้นพอดีคำ',
      'น้ำเต้าหู้ธรรมดา 3 ช้อนโต๊ะ ตีรวมกับไข่ไก่ 1 ฟอง',
      'นมข้นหวานวันชัย 2 ช้อนโต๊ะ + ถั่วลิสงคั่วบดหยาบ',
      'น้ำเต้าหู้งาดำร้อน สำหรับดื่มเคียง',
    ],
    ingredientsEn: [
      '3 Wanchai Pa Thong Ko cut into bite-sized cubes',
      '1 egg whisked with 3 tbsp soy milk & pinch of salt',
      '2 tbsp Condensed Milk Dip + crushed roasted peanuts',
      'Warm Black Sesame Soymilk alongside',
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
    titleTh: 'พาร์เฟต์เต้าฮวยน้ำขิงธัญพืชกรุบกรอบ',
    titleEn: 'Warm Ginger Douhua & Crispy Cruller Parfait',
    subtitleTh: 'จับคู่เต้าฮวยน้ำขิงเนื้อเนียนกับข้าวบาร์เลย์และปาท่องโก๋หั่นเต๋าอบกรอบ อุ่นท้องตื่นสดใสยามเช้า',
    subtitleEn: 'Silky ginger-syrup tofu pudding layered with wholesome pearl barley, basil seeds, and crisp toasted Pa Thong Ko croutons.',
    featuredProductIds: ['ginger-3', 'topping-3', 'snack-1'],
    ingredientsTh: [
      'เต้าฮวยน้ำขิง 1 ถ้วย',
      'ท็อปปิ้งข้าวบาร์เลย์ต้มสุก 1 ส่วน',
      'ปาท่องโก๋ 1 ตัว (อบให้กรอบแล้วหักเป็นชิ้นเล็ก)',
    ],
    ingredientsEn: [
      '1 cup Wanchai Tofu Pudding in Ginger Syrup',
      '1 portion Wanchai Pearl Barley topping',
      '1 crispy Pa Thong Ko broken into warm croutons',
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

  const filteredRecipes = BREAKFAST_RECIPES.filter((r) =>
    filter === 'all' ? true : r.tag === filter
  );

  const toggleStep = (recipeId: string, stepIndex: number) => {
    triggerHaptic('light');
    const key = `${recipeId}-${stepIndex}`;
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const resolveProducts = (ids: string[]): Product[] =>
    ids
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p));

  const handleAddBundle = (recipe: RecipeDefinition) => {
    const linked = resolveProducts(recipe.featuredProductIds);
    let added = false;
    linked.forEach((p) => {
      const inCartQty = cart
        .filter((item) => item.product.id === p.id)
        .reduce((sum, item) => sum + item.quantity, 0);
      if (p.stock > inCartQty) {
        onAddToCart(p);
        added = true;
      }
    });
    if (added) {
      triggerHaptic('success');
      setAddedBundleId(recipe.id);
      setTimeout(() => setAddedBundleId(null), 1800);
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
            className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white leading-tight"
          >
            {lang === 'th'
              ? 'สูตรอาหารเช้าทำเองง่ายๆ จากน้ำเต้าหู้ & ปาท่องโก๋'
              : 'Creative Home Breakfasts with Soy Milk & Pa Thong Ko'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'th'
              ? 'หยิบเมนูโปรดจากร้านวันชัยไปต่อยอดเป็นมื้อเช้าจานพิเศษที่บ้าน กดดูวัตถุดิบหรือสั่งจากแคตตาล็อกได้ทันที'
              : 'Turn freshly brewed Wanchai soy milk and crisp oil-spun Pa Thong Ko into chef-inspired morning dishes at home—with direct links to shop every ingredient.'}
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
          const ingredients = lang === 'th' ? recipe.ingredientsTh : recipe.ingredientsEn;
          const steps = lang === 'th' ? recipe.stepsTh : recipe.stepsEn;

          return (
            <article
              key={recipe.id}
              className="liquid-glass-card rounded-3xl overflow-hidden flex flex-col justify-between transition-all duration-200 hover:shadow-xl"
            >
              {/* Dish Photography */}
              <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-950 overflow-hidden">
                <img
                  src={recipe.image}
                  alt={lang === 'th' ? recipe.titleTh : recipe.titleEn}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent pointer-events-none" />
                <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-3 text-white">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3 text-[11px] font-bold text-amber-200 tabular-nums mb-1">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {recipe.prepMinutes} {lang === 'th' ? 'นาที' : 'min'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {recipe.servings} {lang === 'th' ? 'เสิร์ฟ' : 'serving'}
                      </span>
                    </div>
                    <h3 className={`font-black leading-tight text-white drop-shadow-sm ${isSimple ? 'text-xl' : 'text-lg'}`}>
                      {lang === 'th' ? recipe.titleTh : recipe.titleEn}
                    </h3>
                  </div>
                </div>
              </div>

              {/* Recipe Content & Direct Catalog Links */}
              <div className="p-5 sm:p-6 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-4">
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {lang === 'th' ? recipe.subtitleTh : recipe.subtitleEn}
                  </p>

                  {/* Featured Wanchai Catalog Ingredients (Direct Links to Catalog & Quick Add) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-rose-500" />
                        <span>
                          {lang === 'th' ? 'วัตถุดิบจากหน้าร้านวันชัย' : 'Shop Recipe Ingredients'}
                        </span>
                      </span>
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
                            className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-50/90 dark:bg-slate-950/70 border border-slate-200/70 dark:border-white/10"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                onBrowseCatalogProduct(product);
                              }}
                              className="flex items-center gap-2.5 min-w-0 flex-1 text-left group cursor-pointer"
                              title={lang === 'th' ? 'ไปที่สินค้านี้ในเมนู' : 'View in product catalog'}
                            >
                              <img
                                src={product.image}
                                alt={lang === 'th' ? product.nameTh : product.nameEn}
                                className="w-10 h-10 rounded-xl object-cover flex-shrink-0 bg-white"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-extrabold text-slate-800 dark:text-white truncate group-hover:text-rose-500 transition-colors flex items-center gap-1">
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
                                      : lang === 'th' ? 'ดูในแคตตาล็อก' : 'View in Catalog'}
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
                            ? lang === 'th' ? 'ซ่อนวิธีทำ & ส่วนผสม' : 'Hide Ingredients & Steps'
                            : lang === 'th' ? 'ดูส่วนผสม & ขั้นตอนทำทีละขั้น' : 'View Ingredients & Method'}
                        </span>
                      </span>
                      <span className="text-[11px] text-rose-500 font-black tabular-nums">
                        {steps.length} {lang === 'th' ? 'ขั้นตอน' : 'steps'}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-3 p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-950/75 border border-slate-200/70 dark:border-white/10 space-y-4">
                        <div className="space-y-1.5">
                          <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {lang === 'th' ? 'ส่วนผสมทั้งหมด' : 'Full Ingredients'}
                          </h4>
                          <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                            {ingredients.map((ing, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <span className="text-rose-500 font-black">•</span>
                                <span>{ing}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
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
                      </div>
                    )}
                  </div>
                </div>

                {/* Bundle Add to Cart Footer */}
                <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddBundle(recipe)}
                    className={`flex-1 min-h-[42px] px-4 py-2.5 rounded-2xl font-black text-xs flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer shadow-md ${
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
                          {lang === 'th' ? 'สั่งวัตถุดิบครบชุดใน 1 คลิก' : 'Order All Recipe Items'}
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
