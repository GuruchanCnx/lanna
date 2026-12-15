import { Product, Order, UserProfile, IngredientItem, Category } from './types';
import patongkoImg from '../assets/images/patongko_crispy_1792924696894.jpg';
import soymilkImg from '../assets/images/soymilk_glass_1792924697614.jpg';
import freshmilkImg from '../assets/images/freshmilk_cup_1792924697554.jpg';
import gingerImg from '../assets/images/ginger_tea_tofu_1792924697834.jpg';
import toastImg from '../assets/images/toast_sweet_thai_1792924698365.jpg';
import bananaImg from '../assets/images/fruit_fresh_banana_1797300455651.jpg';
import papayaImg from '../assets/images/fruit_fresh_papaya_1797300454910.jpg';
import lemonImg from '../assets/images/fruit_fresh_lemon_1797300456672.jpg';

const ASSET_IMAGE_BY_FILENAME: Record<string, string> = {
  'patongko_crispy_1792924696894.jpg': patongkoImg,
  'soymilk_glass_1792924697614.jpg': soymilkImg,
  'freshmilk_cup_1792924697554.jpg': freshmilkImg,
  'ginger_tea_tofu_1792924697834.jpg': gingerImg,
  'toast_sweet_thai_1792924698365.jpg': toastImg,
  'fruit_fresh_banana_1797300455651.jpg': bananaImg,
  'fruit_fresh_papaya_1797300454910.jpg': papayaImg,
  'fruit_fresh_lemon_1797300456672.jpg': lemonImg,
};

function resolveBundledImage(path: string): string {
  if (!path) return patongkoImg;
  for (const [filename, resolvedUrl] of Object.entries(ASSET_IMAGE_BY_FILENAME)) {
    if (path.includes(filename)) return resolvedUrl;
  }
  return path;
}

// Initial products from photograph: หายยา / วัวลาย ซอย 2
const INITIAL_PRODUCTS: Product[] = [
  // 1. ของทานเล่น / Snacks (ตัวละ 5 บาท, ชุดละ 30 บาท)
  {
    id: "snack-1",
    nameTh: "ปาท่องโก๋",
    nameEn: "Chinese Doughnut (Pa Thong Ko)",
    price: 5,
    category: "snacks",
    stock: 200,
    image: patongkoImg,
    descriptionTh: "ปาท่องโก๋ทอดกรอบสีทองตัวต่อตัว กรอบนอกนุ่มใน ไม่อมน้ำมัน (ตัวละ 5 บาท)",
    descriptionEn: "Traditional freshly fried Chinese doughnut / cruller, crispy outside and tender inside (5 THB / piece)",
    badge: "trending"
  },
  {
    id: "snack-2",
    nameTh: "ขนมปังสังขยา",
    nameEn: "Custard Bread Set",
    price: 30,
    category: "snacks",
    stock: 80,
    image: patongkoImg,
    descriptionTh: "ขนมปังนึ่งร้อนๆ นุ่มฟู เสิร์ฟพร้อมสังขยาใบเตยหอมละมุนสูตรโบราณ (ชุดละ 30 บาท)",
    descriptionEn: "Steamed soft fluffy bread served with authentic aromatic Thai pandan custard dip (30 THB / set)",
    badge: "trending"
  },

  // 2. ซอส / Sauces (10 - 20 บาท)
  {
    id: "sauce-1",
    nameTh: "นมข้นหวาน",
    nameEn: "Condensed Milk Dip",
    price: 10,
    category: "sauces",
    stock: 150,
    image: patongkoImg,
    descriptionTh: "นมข้นหวานคุณภาพดี หวานมันกลมกล่อม สำหรับจิ้มปาท่องโก๋หรือขนมปัง (10 บาท)",
    descriptionEn: "Rich sweetened condensed milk dipping sauce for Pa Thong Ko and toast (10 THB)"
  },
  {
    id: "sauce-2",
    nameTh: "สังขยา",
    nameEn: "Thai Custard Dip",
    price: 10,
    category: "sauces",
    stock: 120,
    image: patongkoImg,
    descriptionTh: "สังขยาใบเตยแท้เข้มข้น หอมกลิ่นใบเตยสด หวานกำลังดี (10 บาท)",
    descriptionEn: "Authentic Thai pandan custard dipping sauce, smooth and fragrant (10 THB)"
  },
  {
    id: "sauce-3",
    nameTh: "ช็อกโกแลต",
    nameEn: "Chocolate Sauce",
    price: 20,
    category: "sauces",
    stock: 90,
    image: patongkoImg,
    descriptionTh: "ซอสช็อกโกแลตเข้มข้น หอมมันกลมกล่อม (20 บาท)",
    descriptionEn: "Decadent rich chocolate dipping sauce (20 THB)"
  },
  {
    id: "sauce-4",
    nameTh: "สตรอเบอรี่",
    nameEn: "Strawberry Sauce",
    price: 20,
    category: "sauces",
    stock: 90,
    image: patongkoImg,
    descriptionTh: "ซอสสตรอเบอรี่ผลไม้ เปรี้ยวอมหวาน ชื่นใจ (20 บาท)",
    descriptionEn: "Sweet and tangy strawberry fruit dipping sauce (20 THB)"
  },

  // 3. น้ำเต้าหู้ / Soymilk (10 - 25 บาท)
  {
    id: "soymilk-1",
    nameTh: "น้ำเต้าหู้ธรรมดา",
    nameEn: "Plain Soymilk",
    price: 10,
    category: "soymilk",
    stock: 250,
    image: soymilkImg,
    descriptionTh: "น้ำเต้าหู้คั้นสดแท้ 100% หอมถั่วเหลืองธรรมชาติ รสกลมกล่อม (ร้อน 10 / เย็น 10)",
    descriptionEn: "Freshly pressed 100% pure homemade soymilk, natural and healthy (Hot 10 / Iced 10)",
    isBeverage: true,
    badge: "trending"
  },
  {
    id: "soymilk-2",
    nameTh: "เต้าหู้ทรงเครื่อง",
    nameEn: "Soymilk with Grains",
    price: 15,
    category: "soymilk",
    stock: 180,
    image: soymilkImg,
    descriptionTh: "น้ำเต้าหู้ใส่เครื่องธัญพืชรวมมิตร ทั้งลูกเดือย สาคู วุ้น แมงลัก (ร้อน 15 / เย็น 15)",
    descriptionEn: "Fresh soymilk loaded with assorted grains, barley, sago & basil seeds (Hot 15 / Iced 15)",
    isBeverage: true,
    badge: "trending"
  },
  {
    id: "soymilk-3",
    nameTh: "เต้าหู้นมสด",
    nameEn: "Soymilk with Fresh Milk",
    price: 15,
    category: "soymilk",
    stock: 150,
    image: soymilkImg,
    descriptionTh: "น้ำเต้าหู้ผสมนมสดแท้ หอมมันกลมกล่อม อร่อยละมุน (ร้อน 15 / เย็น 15)",
    descriptionEn: "Nutritious soymilk combined with fresh farm cow milk (Hot 15 / Iced 15)",
    isBeverage: true
  },
  {
    id: "soymilk-4",
    nameTh: "เต้าหู้งาดำ",
    nameEn: "Black Sesame Soymilk",
    price: 15,
    category: "soymilk",
    stock: 140,
    image: soymilkImg,
    descriptionTh: "น้ำเต้าหู้ผสมงาดำคั่วบดละเอียด หอมกรุ่น อุดมด้วยสารต้านอนุมูลอิสระ (ร้อน 15 / เย็น 15)",
    descriptionEn: "Soymilk infused with aromatic freshly roasted black sesame (Hot 15 / Iced 15)",
    isBeverage: true,
    badge: "trending"
  },
  {
    id: "soymilk-5",
    nameTh: "เต้าหู้ไมโล",
    nameEn: "Milo Soymilk",
    price: 15,
    category: "soymilk",
    stock: 120,
    image: soymilkImg,
    descriptionTh: "น้ำเต้าหู้ผสมไมโล รสช็อกโกแลตมอลต์ หวานมัน (ร้อน 15 / เย็น 15)",
    descriptionEn: "Soymilk blended with delicious chocolate malt Milo (Hot 15 / Iced 15)",
    isBeverage: true
  },
  {
    id: "soymilk-6",
    nameTh: "เต้าหู้โอวัลติน",
    nameEn: "Ovaltine Soymilk",
    price: 15,
    category: "soymilk",
    stock: 120,
    image: soymilkImg,
    descriptionTh: "น้ำเต้าหู้ผสมโอวัลติน หอมกลิ่นมอลต์ หวานมันกลมกล่อม (ร้อน 15 / เย็น 15)",
    descriptionEn: "Soymilk blended with sweet malt Ovaltine (Hot 15 / Iced 15)",
    isBeverage: true
  },
  {
    id: "soymilk-7",
    nameTh: "เต้าหู้ชาเขียว",
    nameEn: "Green Tea Soymilk",
    price: 15,
    category: "soymilk",
    stock: 120,
    image: soymilkImg,
    descriptionTh: "น้ำเต้าหู้ผสมชาเขียว หอมกลิ่นใบชาธรรมชาติ (ร้อน 15 / เย็น 15)",
    descriptionEn: "Soymilk mixed with refreshing authentic green tea (Hot 15 / Iced 15)",
    isBeverage: true
  },
  {
    id: "soymilk-8",
    nameTh: "เต้าหู้ชาเย็น",
    nameEn: "Thai Tea Soymilk",
    price: 15,
    category: "soymilk",
    stock: 130,
    image: soymilkImg,
    descriptionTh: "น้ำเต้าหู้ผสมชาไทยสีส้มเอกลักษณ์ หอมเข้มข้น (ร้อน 15 / เย็น 15)",
    descriptionEn: "Soymilk infused with rich, fragrant Thai tea (Hot 15 / Iced 15)",
    isBeverage: true
  },
  {
    id: "soymilk-9",
    nameTh: "เต้าหู้กาแฟ",
    nameEn: "Coffee Soymilk",
    price: 15,
    category: "soymilk",
    stock: 110,
    image: soymilkImg,
    descriptionTh: "น้ำเต้าหู้ผสมกาแฟคั่วหอมกรุ่น รสเข้มข้นกำลังดี (ร้อน 15 / เย็น 15)",
    descriptionEn: "Fresh soymilk blended with aromatic roasted coffee (Hot 15 / Iced 15)",
    isBeverage: true
  },
  {
    id: "soymilk-10",
    nameTh: "เต้าหู้เผือก",
    nameEn: "Taro Soymilk",
    price: 15,
    category: "soymilk",
    stock: 100,
    image: soymilkImg,
    descriptionTh: "น้ำเต้าหู้ผสมเผือกหอม หวานมันนุ่มละมุน (ร้อน 15 / เย็น 15)",
    descriptionEn: "Soymilk blended with sweet, creamy aromatic taro (Hot 15 / Iced 15)",
    isBeverage: true
  },
  {
    id: "soymilk-11",
    nameTh: "เต้าหู้โกโก้",
    nameEn: "Cocoa Soymilk",
    price: 15,
    category: "soymilk",
    stock: 120,
    image: soymilkImg,
    descriptionTh: "น้ำเต้าหู้ผสมโกโก้แท้เข้มข้น หวานมันกลมกล่อม (ร้อน 15 / เย็น 15)",
    descriptionEn: "Soymilk infused with rich dark cocoa powder (Hot 15 / Iced 15)",
    isBeverage: true
  },
  {
    id: "soymilk-12",
    nameTh: "เต้าหู้ใส่น้ำขิง",
    nameEn: "Soymilk with Ginger",
    price: 15,
    category: "soymilk",
    stock: 100,
    image: soymilkImg,
    descriptionTh: "น้ำเต้าหู้ผสมน้ำขิงแก่แท้ รสชาติเผ็ดร้อน ชุ่มคอ สบายท้อง (ร้อน 15 / เย็น 15)",
    descriptionEn: "Warm soymilk combined with spicy aged ginger tea (Hot 15 / Iced 15)",
    isBeverage: true
  },
  {
    id: "soymilk-13",
    nameTh: "เต้าหู้ใส่เต้าฮวย",
    nameEn: "Soymilk with Tofu Pudding",
    price: 15,
    category: "soymilk",
    stock: 110,
    image: soymilkImg,
    descriptionTh: "น้ำเต้าหู้ใส่เต้าฮวยเนื้อเนียนนุ่ม ละลายในปาก (ร้อน 15 / เย็น 15)",
    descriptionEn: "Fresh soymilk served with silky soft tofu pudding (Hot 15 / Iced 15)",
    isBeverage: true
  },
  {
    id: "soymilk-14",
    nameTh: "เต้าหู้บัวลอย",
    nameEn: "Soymilk with Sweet Taro Balls",
    price: 25,
    category: "soymilk",
    stock: 90,
    image: soymilkImg,
    descriptionTh: "น้ำเต้าหู้ใส่บัวลอยเผือกแป้งเหนียวนุ่ม หนึบหนับ เคี้ยวเพลิน (ร้อน 25 / เย็น 25)",
    descriptionEn: "Soymilk served with handcrafted chewy sweet taro balls (Hot 25 / Iced 25)",
    isBeverage: true,
    badge: "new"
  },

  // 4. นมสด / Fresh Milk (20 - 30 บาท)
  {
    id: "milk-1",
    nameTh: "นมสดต้ม",
    nameEn: "Boiled Fresh Milk",
    price: 20,
    category: "milk",
    stock: 180,
    image: freshmilkImg,
    descriptionTh: "นมโคสดแท้ 100% ต้มร้อนๆ หอมกลิ่นนมธรรมชาติ ไม่ผสมน้ำ (ร้อน 20 / เย็น 20)",
    descriptionEn: "100% pure fresh cow milk boiled fresh daily, rich and wholesome (Hot 20 / Iced 20)",
    isBeverage: true,
    badge: "trending"
  },
  {
    id: "milk-2",
    nameTh: "นมสดธรรมดา",
    nameEn: "Plain Fresh Milk",
    price: 20,
    category: "milk",
    stock: 160,
    image: freshmilkImg,
    descriptionTh: "นมสดแท้หวานมัน รสกลมกล่อมชื่นใจ (ร้อน 20 / เย็น 20)",
    descriptionEn: "Classic sweet and rich fresh milk (Hot 20 / Iced 20)",
    isBeverage: true
  },
  {
    id: "milk-3",
    nameTh: "นมสดทรงเครื่อง",
    nameEn: "Fresh Milk with Grains",
    price: 25,
    category: "milk",
    stock: 120,
    image: freshmilkImg,
    descriptionTh: "นมสดแท้ใส่เครื่องธัญพืชรวมมิตร ทั้งลูกเดือย วุ้น สาคู แมงลัก (ร้อน 25 / เย็น 25)",
    descriptionEn: "Fresh milk topped with barley, sago, jelly & basil seeds (Hot 25 / Iced 25)",
    isBeverage: true
  },
  {
    id: "milk-4",
    nameTh: "นมสดงาดำ",
    nameEn: "Black Sesame Fresh Milk",
    price: 25,
    category: "milk",
    stock: 100,
    image: freshmilkImg,
    descriptionTh: "นมสดผสมงาดำคั่วบด รสชาติหอมมันสุขภาพดี (ร้อน 25 / เย็น 25)",
    descriptionEn: "Fresh milk infused with finely ground roasted black sesame (Hot 25 / Iced 25)",
    isBeverage: true
  },
  {
    id: "milk-5",
    nameTh: "นมสดไมโล",
    nameEn: "Milo Fresh Milk",
    price: 25,
    category: "milk",
    stock: 130,
    image: freshmilkImg,
    descriptionTh: "นมสดแท้ชงไมโลช็อกโกแลตมอลต์ หวานมันเข้มข้น (ร้อน 25 / เย็น 25)",
    descriptionEn: "Fresh milk with chocolate malt Milo powder (Hot 25 / Iced 25)",
    isBeverage: true
  },
  {
    id: "milk-6",
    nameTh: "นมสดโอวัลติน",
    nameEn: "Ovaltine Fresh Milk",
    price: 25,
    category: "milk",
    stock: 130,
    image: freshmilkImg,
    descriptionTh: "นมสดแท้ผสมผงโอวัลติน หอมกลิ่นมอลต์ (ร้อน 25 / เย็น 25)",
    descriptionEn: "Fresh milk blended with classic sweet Ovaltine malt (Hot 25 / Iced 25)",
    isBeverage: true
  },
  {
    id: "milk-7",
    nameTh: "นมสดชาเขียว",
    nameEn: "Green Tea Fresh Milk",
    price: 25,
    category: "milk",
    stock: 120,
    image: freshmilkImg,
    descriptionTh: "ชาเขียวนมสดแท้ หอมกลิ่นใบชา นุ่มละมุน (ร้อน 25 / เย็น 25)",
    descriptionEn: "Green tea latte made with 100% fresh cow milk (Hot 25 / Iced 25)",
    isBeverage: true
  },
  {
    id: "milk-8",
    nameTh: "นมสดชาเย็น",
    nameEn: "Thai Tea Fresh Milk",
    price: 25,
    category: "milk",
    stock: 150,
    image: freshmilkImg,
    descriptionTh: "ชาไทยนมสดแท้ หอมใบชาไทยเข้มข้น หวานมัน (ร้อน 25 / เย็น 25)",
    descriptionEn: "Traditional aromatic Thai tea brewed with 100% fresh milk (Hot 25 / Iced 25)",
    isBeverage: true,
    badge: "trending"
  },
  {
    id: "milk-9",
    nameTh: "นมสดกาแฟ",
    nameEn: "Coffee Fresh Milk",
    price: 25,
    category: "milk",
    stock: 110,
    image: freshmilkImg,
    descriptionTh: "กาแฟนมนมสดแท้สไตล์ลาเต้ หอมเข้มข้น (ร้อน 25 / เย็น 25)",
    descriptionEn: "Fresh milk coffee latte, rich and invigorating (Hot 25 / Iced 25)",
    isBeverage: true
  },
  {
    id: "milk-10",
    nameTh: "นมสดเผือก",
    nameEn: "Taro Fresh Milk",
    price: 25,
    category: "milk",
    stock: 100,
    image: freshmilkImg,
    descriptionTh: "นมสดผสมเผือกหอม รสชาติหวานมันละมุนลิ้น (ร้อน 25 / เย็น 25)",
    descriptionEn: "Creamy fresh milk infused with fragrant sweet taro (Hot 25 / Iced 25)",
    isBeverage: true
  },
  {
    id: "milk-11",
    nameTh: "นมสดโกโก้",
    nameEn: "Cocoa Fresh Milk",
    price: 25,
    category: "milk",
    stock: 120,
    image: freshmilkImg,
    descriptionTh: "นมสดผสมผงโกโก้ดัตช์แท้ เข้มข้น หวานมันสะใจ (ร้อน 25 / เย็น 25)",
    descriptionEn: "Rich dark cocoa blended with wholesome fresh milk (Hot 25 / Iced 25)",
    isBeverage: true
  },
  {
    id: "milk-12",
    nameTh: "เต้าฮวยนมสด",
    nameEn: "Fresh Milk with Tofu Pudding",
    price: 25,
    category: "milk",
    stock: 110,
    image: freshmilkImg,
    descriptionTh: "เต้าฮวยถั่วเหลืองเนื้อเนียนละมุน ในนมสดแท้หวานหอม (ร้อน 25 / เย็น 25)",
    descriptionEn: "Silky soft tofu pudding swimming in cold or warm fresh milk (Hot 25 / Iced 25)",
    isBeverage: true
  },
  {
    id: "milk-13",
    nameTh: "เฉาก๊วยนมสด",
    nameEn: "Fresh Milk with Chinese Herb Jelly",
    price: 25,
    category: "milk",
    stock: 140,
    image: freshmilkImg,
    descriptionTh: "เฉาก๊วยแท้เนื้อหนึบหนับ เสิร์ฟในนมสดแท้หวานเย็นชื่นใจ (ร้อน 25 / เย็น 30)",
    descriptionEn: "Chewy grass jelly cubes in fresh milk with brown sugar (Hot 25 / Iced 30)",
    isBeverage: true,
    badge: "new"
  },

  // 5. เครื่องดื่มร้อน/เย็น / Hot/Cold Drinks (20 - 30 บาท)
  {
    id: "drink-1",
    nameTh: "ชาไทย",
    nameEn: "Thai Tea",
    price: 20,
    category: "drinks",
    stock: 180,
    image: freshmilkImg,
    descriptionTh: "ชาไทยสูตรโบราณช้างเผือก หอมเข้มข้น ชงสดใหม่ (ร้อน 20 / เย็น 25)",
    descriptionEn: "Authentic Thai tea brewed fresh with condensed milk (Hot 20 / Iced 25)",
    isBeverage: true
  },
  {
    id: "drink-2",
    nameTh: "ชาเขียว",
    nameEn: "Green Tea",
    price: 20,
    category: "drinks",
    stock: 150,
    image: freshmilkImg,
    descriptionTh: "ชาเขียวไทยหอมกรุ่น หวานมันกลมกล่อม (ร้อน 20 / เย็น 25)",
    descriptionEn: "Thai green tea latte, fragrant and sweet (Hot 20 / Iced 25)",
    isBeverage: true
  },
  {
    id: "drink-3",
    nameTh: "ไมโล",
    nameEn: "Milo",
    price: 20,
    category: "drinks",
    stock: 150,
    image: freshmilkImg,
    descriptionTh: "ไมโลรสช็อกโกแลตมอลต์ยอดนิยม หวานมันเข้มข้น (ร้อน 20 / เย็น 25)",
    descriptionEn: "Classic chocolate malt Milo drink (Hot 20 / Iced 25)",
    isBeverage: true
  },
  {
    id: "drink-4",
    nameTh: "โอวัลติน",
    nameEn: "Ovaltine",
    price: 20,
    category: "drinks",
    stock: 150,
    image: freshmilkImg,
    descriptionTh: "โอวัลตินรสเข้มข้น หวานมันกลมกล่อม (ร้อน 20 / เย็น 25)",
    descriptionEn: "Traditional Ovaltine malt beverage (Hot 20 / Iced 25)",
    isBeverage: true
  },
  {
    id: "drink-5",
    nameTh: "โกโก้",
    nameEn: "Cocoa",
    price: 20,
    category: "drinks",
    stock: 140,
    image: freshmilkImg,
    descriptionTh: "โกโก้แท้รสเข้มข้น หอมมันสะใจ (ร้อน 20 / เย็น 25)",
    descriptionEn: "Dark rich chocolate cocoa drink (Hot 20 / Iced 25)",
    isBeverage: true
  },
  {
    id: "drink-6",
    nameTh: "กาแฟ",
    nameEn: "Coffee",
    price: 25,
    category: "drinks",
    stock: 140,
    image: freshmilkImg,
    descriptionTh: "กาแฟโบราณคั่วเข้มข้น หอมกรุ่น ปลุกพลัง (ร้อน 25 / เย็น 30)",
    descriptionEn: "Traditional Thai roasted dark coffee (Hot 25 / Iced 30)",
    isBeverage: true
  },

  // 6. น้ำขิง / Ginger Drinks (10 - 25 บาท)
  {
    id: "ginger-1",
    nameTh: "น้ำขิง",
    nameEn: "Ginger Tea",
    price: 10,
    category: "ginger",
    stock: 150,
    image: gingerImg,
    descriptionTh: "น้ำขิงแก่ต้มสดแท้ รสชาติเผ็ดร้อน ชุ่มคอ สบายท้อง (10 บาท)",
    descriptionEn: "Pure spicy hot ginger tea brewed from aged ginger roots (10 THB)",
    isBeverage: true
  },
  {
    id: "ginger-2",
    nameTh: "น้ำขิงทรงเครื่อง",
    nameEn: "Ginger Tea with Assorted Garnishes",
    price: 15,
    category: "ginger",
    stock: 120,
    image: gingerImg,
    descriptionTh: "น้ำขิงแก่เผ็ดร้อน ใส่ธัญพืช ลูกเดือย สาคู วุ้น (15 บาท)",
    descriptionEn: "Spicy ginger tea loaded with barley, sago, and grains (15 THB)",
    isBeverage: true
  },
  {
    id: "ginger-3",
    nameTh: "เต้าฮวยน้ำขิง",
    nameEn: "Tofu Pudding in Ginger Syrup",
    price: 15,
    category: "ginger",
    stock: 140,
    image: gingerImg,
    descriptionTh: "เต้าฮวยถั่วเหลืองเนื้อเนียนนุ่มละมุน เสิร์ฟในน้ำขิงแก่รสเผ็ดร้อน (15 บาท)",
    descriptionEn: "Silky soft tofu pudding (Douhua) in hot spicy ginger syrup (15 THB)",
    badge: "trending"
  },
  {
    id: "ginger-4",
    nameTh: "เต้าฮวยน้ำขิงทรงเครื่อง",
    nameEn: "Tofu Pudding in Ginger Syrup with Grains",
    price: 20,
    category: "ginger",
    stock: 110,
    image: gingerImg,
    descriptionTh: "เต้าฮวยน้ำขิงพร้อมเครื่องธัญพืชแน่นๆ ทั้งลูกเดือย สาคู วุ้น เมล็ดแมงลัก (20 บาท)",
    descriptionEn: "Silky tofu pudding in ginger syrup loaded with assorted healthy grains (20 THB)"
  },
  {
    id: "ginger-5",
    nameTh: "บัวลอยน้ำขิง",
    nameEn: "Sweet Taro Balls in Ginger Syrup",
    price: 25,
    category: "ginger",
    stock: 100,
    image: gingerImg,
    descriptionTh: "บัวลอยเผือกแป้งเหนียวนุ่มหนึบหนับ เสิร์ฟในน้ำขิงแก่ร้อนๆ (25 บาท)",
    descriptionEn: "Chewy sweet taro balls served in aromatic hot ginger syrup (25 THB)",
    badge: "new"
  },

  // 7. ปังปิ้ง / Toast (20 - 25 บาท)
  {
    id: "toast-1",
    nameTh: "เนยนมน้ำตาล",
    nameEn: "Butter Milk & Sugar Toast",
    price: 20,
    category: "toast",
    stock: 120,
    image: toastImg,
    descriptionTh: "ขนมปังปิ้งเตาถ่านกรอบนอกนุ่มใน ทาเนยชุ่มฉ่ำ ราดนมข้นหวานและน้ำตาลทราย (20 บาท)",
    descriptionEn: "Classic crispy grilled bread brushed with rich butter, sweet condensed milk & sugar (20 THB)",
    badge: "trending"
  },
  {
    id: "toast-2",
    nameTh: "เนยนมโอวัลติน",
    nameEn: "Butter Milk Ovaltine Toast",
    price: 25,
    category: "toast",
    stock: 100,
    image: toastImg,
    descriptionTh: "ขนมปังปิ้งทาเนย ราดนมข้นและโรยผงโอวัลตินพูนๆ กรุบกรอบ (25 บาท)",
    descriptionEn: "Buttered toast drizzled with condensed milk & generous Ovaltine powder (25 THB)",
    badge: "new"
  },
  {
    id: "toast-3",
    nameTh: "เนยนมไมโล",
    nameEn: "Butter Milk Milo Toast",
    price: 25,
    category: "toast",
    stock: 100,
    image: toastImg,
    descriptionTh: "ขนมปังปิ้งทาเนย ราดนมข้นและโรยผงไมโลมอลต์หอมหวาน (25 บาท)",
    descriptionEn: "Buttered toast topped with sweet condensed milk & Milo malt powder (25 THB)"
  },
  {
    id: "toast-4",
    nameTh: "เนยนมโกโก้",
    nameEn: "Butter Milk Cocoa Toast",
    price: 25,
    category: "toast",
    stock: 90,
    image: toastImg,
    descriptionTh: "ขนมปังปิ้งทาเนย ราดนมข้นและผงโกโก้เข้มข้น หอมมัน (25 บาท)",
    descriptionEn: "Buttered toast with condensed milk and rich dark cocoa powder (25 THB)"
  },
  {
    id: "toast-5",
    nameTh: "เนยนมสตรอเบอรี่",
    nameEn: "Butter Milk Strawberry Toast",
    price: 25,
    category: "toast",
    stock: 90,
    image: toastImg,
    descriptionTh: "ขนมปังปิ้งทาเนย ราดแยมสตรอเบอรี่ฉ่ำๆ เปรี้ยวอมหวาน (25 บาท)",
    descriptionEn: "Crispy buttered toast with sweet-tangy strawberry jam spread (25 THB)"
  },
  {
    id: "toast-6",
    nameTh: "เนยนมบลูเบอรี่",
    nameEn: "Butter Milk Blueberry Toast",
    price: 25,
    category: "toast",
    stock: 90,
    image: toastImg,
    descriptionTh: "ขนมปังปิ้งทาเนย ราดแยมบลูเบอรี่เข้มข้น หอมผลไม้เบอร์รี่ (25 บาท)",
    descriptionEn: "Crispy buttered toast drizzled with rich blueberry spread (25 THB)"
  },
  {
    id: "toast-7",
    nameTh: "เนยนมช็อกโกแลต",
    nameEn: "Butter Milk Chocolate Toast",
    price: 25,
    category: "toast",
    stock: 90,
    image: toastImg,
    descriptionTh: "ขนมปังปิ้งทาเนย ราดซอสช็อกโกแลตเข้มข้นเยิ้มๆ (25 บาท)",
    descriptionEn: "Crispy buttered toast covered with decadent chocolate fudge (25 THB)"
  },

  // 8. ท็อปปิ้ง / Toppings (+ เครื่องเพิ่ม 5 บาท / Add extra toppings +5 THB)
  {
    id: "topping-1",
    nameTh: "แมงลัก",
    nameEn: "Basil Seeds",
    price: 5,
    category: "toppings",
    stock: 200,
    image: gingerImg,
    descriptionTh: "เมล็ดแมงลักแช่น้ำ พองตัวนุ่มกรุบ มีกากใยสูง ดีต่อระบบขับถ่าย (+5 บาท)",
    descriptionEn: "Plump basil seeds, rich in fiber and refreshing (+5 THB)"
  },
  {
    id: "topping-2",
    nameTh: "สาคู",
    nameEn: "Sago",
    price: 5,
    category: "toppings",
    stock: 200,
    image: gingerImg,
    descriptionTh: "เม็ดสาคูต้มสุกใส เม็ดนุ่มหนึบหนับ เคี้ยวเพลิน (+5 บาท)",
    descriptionEn: "Tender and chewy translucent sago pearls (+5 THB)"
  },
  {
    id: "topping-3",
    nameTh: "ข้าวบาร์เลย์",
    nameEn: "Barley",
    price: 5,
    category: "toppings",
    stock: 180,
    image: gingerImg,
    descriptionTh: "ข้าวบาร์เลย์ต้มสุก เม็ดนุ่มมัน มีคุณค่าทางโภชนาการสูง (+5 บาท)",
    descriptionEn: "Cooked wholesome pearl barley grains (+5 THB)"
  },
  {
    id: "topping-4",
    nameTh: "วุ้น",
    nameEn: "Jelly",
    price: 5,
    category: "toppings",
    stock: 180,
    image: gingerImg,
    descriptionTh: "วุ้นใสเคี้ยวกรุบกรอบ เพิ่มรสสัมผัสชื่นใจ (+5 บาท)",
    descriptionEn: "Clear crisp agar jelly cubes (+5 THB)"
  },
  {
    id: "topping-5",
    nameTh: "หน้าเต้าหู้",
    nameEn: "Soybean Curd",
    price: 5,
    category: "toppings",
    stock: 150,
    image: gingerImg,
    descriptionTh: "ฟองเต้าหู้สด แผ่นบางนุ่ม หอมมันโปรตีนสูง (+5 บาท)",
    descriptionEn: "Fresh delicate soybean curd skin sheet (+5 THB)"
  },
  {
    id: "topping-6",
    nameTh: "ไข่มุก",
    nameEn: "Tapioca Pearls (Boba)",
    price: 5,
    category: "toppings",
    stock: 180,
    image: gingerImg,
    descriptionTh: "ไข่มุกสีดำเหนียวนุ่ม หนึบหนับ เคี้ยวเพลิน (+5 บาท)",
    descriptionEn: "Chewy sweet black tapioca boba pearls (+5 THB)"
  },
  {
    id: "topping-7",
    nameTh: "เต้าฮวย",
    nameEn: "Tofu Pudding",
    price: 5,
    category: "toppings",
    stock: 160,
    image: gingerImg,
    descriptionTh: "เต้าฮวยถั่วเหลืองเนื้อเนียนละมุนลิ้น ละลายในปาก (+5 บาท)",
    descriptionEn: "Silky soft soybean tofu pudding scoop (+5 THB)"
  },
  {
    id: "topping-8",
    nameTh: "เฉาก๊วย",
    nameEn: "Chinese Herb Jelly",
    price: 5,
    category: "toppings",
    stock: 170,
    image: gingerImg,
    descriptionTh: "เฉาก๊วยแท้เนื้อเด้งหนึบ หอมสมุนไพรจีน ช่วยคลายร้อน (+5 บาท)",
    descriptionEn: "Cooling chewy authentic grass jelly cubes (+5 THB)"
  },

  // 9. ผลไม้สด / Fresh Fruit (กล้วย มะละกอ มะนาว)
  {
    id: "fruit-1",
    nameTh: "กล้วยหอมทองสด (Banana)",
    nameEn: "Fresh Golden Banana",
    price: 15,
    category: "fruit",
    stock: 80,
    image: bananaImg,
    descriptionTh: "กล้วยหอมทองสุกกำลังดี หวานหอมธรรมชาติ เหมาะทานคู่น้ำเต้าหู้มื้อเช้า (ผลละ 15 บาท)",
    descriptionEn: "Ripe sweet Thai golden banana, natural morning energy boost beside warm soymilk (15 THB)",
    badge: "trending"
  },
  {
    id: "fruit-2",
    nameTh: "มะละกอสุกพร้อมทาน (Papaya)",
    nameEn: "Fresh Ripe Papaya",
    price: 25,
    category: "fruit",
    stock: 50,
    image: papayaImg,
    descriptionTh: "มะละกอสุกเนื้อสีส้มฉ่ำ หั่นชิ้นพอดีคำ หวานสดชื่นช่วยย่อยสบายท้อง (กล่องละ 25 บาท)",
    descriptionEn: "Chilled sweet orange Thai papaya slices, juicy and soothing for morning digestion (25 THB)",
    badge: "new"
  },
  {
    id: "fruit-3",
    nameTh: "มะนาวสด / เลมอน (Lemon)",
    nameEn: "Fresh Lemon",
    price: 10,
    category: "fruit",
    stock: 100,
    image: lemonImg,
    descriptionTh: "มะนาวและเลมอนสดคัดลูกสวย หอมสดชื่น วิตามินซีสูง เหมาะบีบใส่น้ำเต้าหู้หรือชาเย็น (ลูกละ 10 บาท)",
    descriptionEn: "Bright zesty fresh lemon, packed with Vitamin C to brighten teas or soy milk (10 THB)"
  }
];

const DEFAULT_USER: UserProfile = {
  uid: "admin-demo-id",
  email: "admin@wanchaisoymilk.com",
  displayName: "Admin Chiang Mai",
  photoURL: "/images/patongko-soy.png",
  isAdmin: true,
  provider: "email"
};

export interface StockConflict {
  productId: string;
  nameTh: string;
  nameEn: string;
  requested: number;
  available: number;
}

const INITIAL_INGREDIENTS: IngredientItem[] = [
  {
    id: 'ing-soybeans',
    nameTh: 'ถั่วเหลืองดอย Non-GMO',
    nameEn: 'Highlands Non-GMO Soybeans',
    category: 'beans_milk',
    quantity: 28,
    unitTh: 'กก.',
    unitEn: 'kg',
    minThreshold: 10,
    targetCapacity: 50,
    linkedCategories: ['soymilk', 'ginger', 'beverages'],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'ing-flour-yeast',
    nameTh: 'แป้งสาลี & เชื้อหมักปาท่องโก๋',
    nameEn: 'Artisan Pa Thong Ko Flour & Yeast',
    category: 'flour_oil',
    quantity: 22,
    unitTh: 'กก.',
    unitEn: 'kg',
    minThreshold: 8,
    targetCapacity: 40,
    linkedCategories: ['snacks', 'donuts', 'toast'],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'ing-rice-bran-oil',
    nameTh: 'น้ำมันรำข้าวบริสุทธิ์ 100%',
    nameEn: '100% Rice Bran Frying Oil',
    category: 'flour_oil',
    quantity: 9,
    unitTh: 'ลิตร',
    unitEn: 'L',
    minThreshold: 10,
    targetCapacity: 35,
    linkedCategories: ['snacks', 'donuts'],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'ing-fresh-milk',
    nameTh: 'นมโคสดพาสเจอร์ไรส์เชียงใหม่',
    nameEn: 'Chiang Mai Fresh Dairy Milk',
    category: 'beans_milk',
    quantity: 18,
    unitTh: 'ลิตร',
    unitEn: 'L',
    minThreshold: 8,
    targetCapacity: 30,
    linkedCategories: ['milk', 'drinks', 'toast'],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'ing-pandan-sugar',
    nameTh: 'ใบเตยหอม & น้ำตาลมะพร้าว',
    nameEn: 'Fresh Pandan & Coconut Sugar',
    category: 'sweetener_herb',
    quantity: 14,
    unitTh: 'กก.',
    unitEn: 'kg',
    minThreshold: 6,
    targetCapacity: 25,
    linkedCategories: ['sauces', 'desserts', 'soymilk'],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'ing-ginger-sesame',
    nameTh: 'ขิงแก่ & งาดำคั่วบดสด',
    nameEn: 'Aged Ginger & Roasted Black Sesame',
    category: 'sweetener_herb',
    quantity: 11,
    unitTh: 'กก.',
    unitEn: 'kg',
    minThreshold: 5,
    targetCapacity: 20,
    linkedCategories: ['ginger', 'soymilk'],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'ing-boba-toppings',
    nameTh: 'ไข่มุก เม็ดแมงลัก & ถั่วแดงเครื่องเคียง',
    nameEn: 'Boba Pearls, Basil Seeds & Red Bean Toppings',
    category: 'toppings',
    quantity: 3,
    unitTh: 'กก.',
    unitEn: 'kg',
    minThreshold: 4,
    targetCapacity: 15,
    linkedCategories: ['toppings', 'soymilk', 'milk', 'drinks'],
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'ing-eco-cups',
    nameTh: 'แก้วรักษ์โลก & ถุงกระดาษหูหิ้ว',
    nameEn: 'Eco Bio-Cups & Kraft Takeaway Bags',
    category: 'packaging',
    quantity: 160,
    unitTh: 'ใบ',
    unitEn: 'pcs',
    minThreshold: 50,
    targetCapacity: 300,
    linkedCategories: ['soymilk', 'milk', 'drinks', 'ginger', 'snacks', 'toast', 'fruit'],
    updatedAt: new Date().toISOString(),
  },
];

// Initialize LocalStorage Database Simulator
class FirebaseFirestoreSimulator {
  private products: Product[] = [];
  private orders: Order[] = [];
  private ingredients: IngredientItem[] = [];
  private currentUser: UserProfile | null = null;
  private isMigrated: boolean = false;
  private migrationLogs: string[] = [];
  private firestoreLogs: { timestamp: string; action: string; code: string }[] = [];

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    const storedProducts = localStorage.getItem('fs_products');
    const menuVersion = localStorage.getItem('fs_menu_photograph_version');
    let forceRefresh = false;

    // Migrate menu catalog to wanchai_fruit_menu_v4 (replaces 'bags' with 'fruit')
    let migratedFromExisting = false;
    if (!menuVersion || menuVersion !== 'wanchai_fruit_menu_v4' || !storedProducts) {
      if (storedProducts) {
        try {
          const parsed = JSON.parse(storedProducts) as Product[];
          if (Array.isArray(parsed) && parsed.some((p) => p.id === 'snack-1')) {
            const withoutBags = parsed
              .filter((p) => (p.category as string) !== 'bags' && !p.id.startsWith('bag-'))
              .map((p) => ({
                ...p,
                image: resolveBundledImage(p.image),
              }));
            const fruitDefaults = INITIAL_PRODUCTS.filter((p) => p.category === 'fruit');
            fruitDefaults.forEach((fp) => {
              if (!withoutBags.some((existing) => existing.id === fp.id)) {
                withoutBags.push(fp);
              }
            });
            this.products = withoutBags;
            this.saveProducts();
            migratedFromExisting = true;
          }
        } catch {
          forceRefresh = true;
        }
      }
      if (!migratedFromExisting) {
        forceRefresh = true;
      }
      try {
        localStorage.setItem('fs_menu_photograph_version', 'wanchai_fruit_menu_v4');
      } catch {
        // ignore
      }
    } else {
      try {
        const parsed = JSON.parse(storedProducts);
        const hasSnack = parsed.some((p: any) => p.id === 'snack-1');
        if (!hasSnack) forceRefresh = true;
      } catch {
        forceRefresh = true;
      }
    }

    if (!migratedFromExisting) {
      if (storedProducts && !forceRefresh) {
        const parsedProducts = JSON.parse(storedProducts) as Product[];
        // Migrate raw /src/assets/images/... paths to Vite-bundled asset URLs and drop removed bags
        this.products = parsedProducts
          .filter((p) => (p.category as string) !== 'bags' && !p.id.startsWith('bag-'))
          .map((p) => ({
            ...p,
            image: resolveBundledImage(p.image),
          }));
        this.saveProducts();
      } else {
        this.products = INITIAL_PRODUCTS;
        this.saveProducts();
      }
    }

    const storedOrders = localStorage.getItem('fs_orders');
    this.orders = storedOrders ? JSON.parse(storedOrders) : [];

    try {
      const storedIngredients = localStorage.getItem('fs_ingredients');
      if (storedIngredients) {
        const parsedIng = JSON.parse(storedIngredients) as IngredientItem[];
        this.ingredients = Array.isArray(parsedIng) && parsedIng.length > 0 ? parsedIng : INITIAL_INGREDIENTS;
      } else {
        this.ingredients = INITIAL_INGREDIENTS;
        this.saveIngredients();
      }
    } catch {
      this.ingredients = INITIAL_INGREDIENTS;
      this.saveIngredients();
    }

    const storedUser = localStorage.getItem('fs_current_user');
    this.currentUser = storedUser ? JSON.parse(storedUser) : null;

    const storedMigrated = localStorage.getItem('fs_is_migrated');
    this.isMigrated = storedMigrated ? JSON.parse(storedMigrated) : false;

    try {
      const storedMigLogs = localStorage.getItem('fs_migration_logs');
      this.migrationLogs = storedMigLogs ? JSON.parse(storedMigLogs).slice(-15) : [];
    } catch {
      this.migrationLogs = [];
    }

    try {
      const storedFsLogs = localStorage.getItem('fs_firestore_logs');
      this.firestoreLogs = storedFsLogs ? JSON.parse(storedFsLogs).slice(0, 20) : [];
    } catch {
      this.firestoreLogs = [];
      try {
        localStorage.removeItem('fs_firestore_logs');
      } catch {
        // ignore
      }
    }
  }

  private sanitizeDataForLog(data: any): any {
    if (!data || typeof data !== 'object') return data;
    if (Array.isArray(data)) return data.map(d => this.sanitizeDataForLog(d));
    const res: Record<string, any> = {};
    for (const [k, v] of Object.entries(data)) {
      if (typeof v === 'string' && v.startsWith('data:image/')) {
        res[k] = `data:image/... (${Math.round(v.length / 1024)} KB image truncated)`;
      } else if (typeof v === 'string' && v.length > 200) {
        res[k] = `${v.substring(0, 200)}... [truncated]`;
      } else if (typeof v === 'object' && v !== null) {
        res[k] = this.sanitizeDataForLog(v);
      } else {
        res[k] = v;
      }
    }
    return res;
  }

  private safeStorageSet(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.warn(`[Storage] Quota exceeded for key: ${key}. Freeing non-essential logs.`);
      try {
        localStorage.removeItem('fs_firestore_logs');
        localStorage.removeItem('fs_migration_logs');
        localStorage.setItem(key, value);
      } catch {
        console.warn(`[Storage] Still exceeded quota for key: ${key}. Changes kept in-memory.`);
      }
    }
  }

  private saveProducts() {
    this.safeStorageSet('fs_products', JSON.stringify(this.products));
  }

  private saveOrders() {
    this.safeStorageSet('fs_orders', JSON.stringify(this.orders));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('fs-data-updated', { detail: { collection: 'orders' } }));
    }
  }

  private saveIngredients() {
    this.safeStorageSet('fs_ingredients', JSON.stringify(this.ingredients));
  }

  private saveUser() {
    if (this.currentUser) {
      this.safeStorageSet('fs_current_user', JSON.stringify(this.currentUser));
    } else {
      try {
        localStorage.removeItem('fs_current_user');
      } catch {
        // ignore
      }
    }
  }

  private saveMigrationState() {
    this.safeStorageSet('fs_is_migrated', JSON.stringify(this.isMigrated));
    this.safeStorageSet('fs_migration_logs', JSON.stringify(this.migrationLogs.slice(-15)));
  }

  private logFirestoreOp(action: string, code: string) {
    const timestamp = new Date().toLocaleTimeString();
    this.firestoreLogs.unshift({ timestamp, action, code });
    if (this.firestoreLogs.length > 20) this.firestoreLogs.pop();
    try {
      const persistedLogs = this.firestoreLogs.slice(0, 8);
      localStorage.setItem('fs_firestore_logs', JSON.stringify(persistedLogs));
    } catch {
      try {
        localStorage.removeItem('fs_firestore_logs');
      } catch {
        // ignore
      }
    }
  }

  private notifyCollection(collection: 'products' | 'orders' | 'ingredients') {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('fs-data-updated', { detail: { collection } }));
    }
  }

  // FIRESTORE-LIKE API
  public collection(name: string) {
    const self = this;
    return {
      get: async () => {
        self.logFirestoreOp(`getDocs(collection(db, "${name}"))`, `const querySnapshot = await getDocs(collection(db, "${name}"));`);
        if (name === 'products') return self.products;
        if (name === 'orders') return self.orders;
        if (name === 'ingredients') return self.ingredients;
        return [];
      },
      add: async (data: any) => {
        const id =
          name === 'ingredients'
            ? `ing-${Date.now().toString(36)}`
            : Math.random().toString(36).substring(2, 9);
        const newItem = { id, ...data };
        const cleanForLog = self.sanitizeDataForLog(data);
        self.logFirestoreOp(
          `addDoc(collection(db, "${name}"), data)`,
          `const docRef = await addDoc(collection(db, "${name}"), ${JSON.stringify(cleanForLog, null, 2)});`
        );
        if (name === 'products') {
          self.products.push(newItem);
          self.saveProducts();
          self.notifyCollection('products');
        } else if (name === 'orders') {
          self.orders.unshift(newItem);
          self.saveOrders();
          self.notifyCollection('orders');
        } else if (name === 'ingredients') {
          self.ingredients.push(newItem as IngredientItem);
          self.saveIngredients();
          self.notifyCollection('ingredients');
        }
        return newItem;
      },
      doc: (docId: string) => {
        return {
          set: async (data: any) => {
            const cleanForLog = self.sanitizeDataForLog(data);
            self.logFirestoreOp(
              `setDoc(doc(db, "${name}", "${docId}"), data)`,
              `await setDoc(doc(db, "${name}", "${docId}"), ${JSON.stringify(cleanForLog, null, 2)});`
            );
            if (name === 'products') {
              const idx = self.products.findIndex(p => p.id === docId);
              if (idx !== -1) {
                self.products[idx] = { ...self.products[idx], ...data };
              } else {
                self.products.push({ id: docId, ...data } as Product);
              }
              self.saveProducts();
              self.notifyCollection('products');
            } else if (name === 'orders') {
              const idx = self.orders.findIndex(o => o.id === docId);
              if (idx !== -1) {
                self.orders[idx] = { ...self.orders[idx], ...data };
              } else {
                self.orders.push({ id: docId, ...data } as Order);
              }
              self.saveOrders();
              self.notifyCollection('orders');
            } else if (name === 'ingredients') {
              const idx = self.ingredients.findIndex(i => i.id === docId);
              if (idx !== -1) {
                self.ingredients[idx] = { ...self.ingredients[idx], ...data, updatedAt: new Date().toISOString() };
              } else {
                self.ingredients.push({ id: docId, ...data, updatedAt: new Date().toISOString() } as IngredientItem);
              }
              self.saveIngredients();
              self.notifyCollection('ingredients');
            }
            return { success: true };
          },
          delete: async () => {
            self.logFirestoreOp(
              `deleteDoc(doc(db, "${name}", "${docId}"))`,
              `await deleteDoc(doc(db, "${name}", "${docId}"));`
            );
            if (name === 'products') {
              self.products = self.products.filter(p => p.id !== docId);
              self.saveProducts();
              self.notifyCollection('products');
            } else if (name === 'orders') {
              self.orders = self.orders.filter(o => o.id !== docId);
              self.saveOrders();
              self.notifyCollection('orders');
            } else if (name === 'ingredients') {
              self.ingredients = self.ingredients.filter(i => i.id !== docId);
              self.saveIngredients();
              self.notifyCollection('ingredients');
            }
            return { success: true };
          }
        };
      }
    };
  }

  // STOCK MANAGEMENT APIS (Atomic Validation, Deduction, Restock & Restore)
  public validateCartStock(
    items: { product?: Product; productId?: string; quantity: number }[]
  ): { ok: boolean; conflicts: StockConflict[] } {
    const requestedByProduct = new Map<string, number>();
    items.forEach((item) => {
      const pid = item.product?.id || item.productId;
      if (!pid) return;
      requestedByProduct.set(pid, (requestedByProduct.get(pid) || 0) + item.quantity);
    });

    const conflicts: StockConflict[] = [];
    requestedByProduct.forEach((requested, productId) => {
      if (productId.startsWith('special-')) return;
      const prod = this.products.find((p) => p.id === productId);
      const available = prod ? Math.max(0, prod.stock) : 0;
      if (!prod || available < requested) {
        conflicts.push({
          productId,
          nameTh: prod?.nameTh || productId,
          nameEn: prod?.nameEn || productId,
          requested,
          available,
        });
      }
    });

    return { ok: conflicts.length === 0, conflicts };
  }

  public async deductStockForOrder(
    items: { productId: string; quantity: number }[]
  ): Promise<{ ok: boolean; conflicts: StockConflict[] }> {
    const validation = this.validateCartStock(items);
    if (!validation.ok) {
      return validation;
    }

    const deductions = new Map<string, number>();
    items.forEach((item) => {
      deductions.set(
        item.productId,
        (deductions.get(item.productId) || 0) + item.quantity
      );
    });

    this.products = this.products.map((p) => {
      const dec = deductions.get(p.id);
      if (!dec) return p;
      return { ...p, stock: Math.max(0, p.stock - dec) };
    });
    this.saveProducts();
    this.notifyCollection('products');

    // Also deduct proportional raw ingredient inventory per ordered category
    const categoryUsage = new Map<Category, number>();
    items.forEach((item) => {
      const prod = this.products.find((p) => p.id === item.productId);
      const cat: Category = prod?.category || (item.productId.startsWith('special-') ? 'soymilk' : 'snacks');
      categoryUsage.set(cat, (categoryUsage.get(cat) || 0) + item.quantity);
    });

    if (categoryUsage.size > 0 && this.ingredients.length > 0) {
      let ingChanged = false;
      this.ingredients = this.ingredients.map((ing) => {
        let matchedQty = 0;
        ing.linkedCategories.forEach((cat) => {
          matchedQty += categoryUsage.get(cat) || 0;
        });
        if (matchedQty <= 0) return ing;
        ingChanged = true;
        // Packaging decrements 1 pc per unit; bulk ingredients decrement ~0.12 kg/L per unit (rounded to 1 decimal)
        const rate = ing.category === 'packaging' ? 1 : 0.15;
        const nextQty = Math.max(0, Number((ing.quantity - matchedQty * rate).toFixed(1)));
        return { ...ing, quantity: nextQty, updatedAt: new Date().toISOString() };
      });
      if (ingChanged) {
        this.saveIngredients();
        this.notifyCollection('ingredients');
      }
    }

    this.logFirestoreOp(
      `runTransaction(stockDeduction, ${deductions.size} SKUs)`,
      `await runTransaction(db, async (tx) => { /* decremented ${deductions.size} product docs */ });`
    );

    return { ok: true, conflicts: [] };
  }

  public async restockIngredient(
    ingredientId: string,
    amount: number,
    mode: 'delta' | 'set' = 'delta'
  ): Promise<IngredientItem | null> {
    const idx = this.ingredients.findIndex((i) => i.id === ingredientId);
    if (idx === -1) return null;

    const currentQty = this.ingredients[idx].quantity;
    const rawNext = mode === 'set' ? amount : currentQty + amount;
    const nextQty = Math.max(0, Number(rawNext.toFixed(1)));

    this.ingredients[idx] = {
      ...this.ingredients[idx],
      quantity: nextQty,
      updatedAt: new Date().toISOString(),
    };
    this.saveIngredients();
    this.notifyCollection('ingredients');

    this.logFirestoreOp(
      `updateDoc(doc(db, "ingredients", "${ingredientId}"), { quantity: ${nextQty} })`,
      `await updateDoc(doc(db, "ingredients", "${ingredientId}"), { quantity: ${nextQty} });`
    );

    return this.ingredients[idx];
  }

  public async refillAllLowIngredients(): Promise<number> {
    let refilledCount = 0;
    const nowIso = new Date().toISOString();
    this.ingredients = this.ingredients.map((ing) => {
      if (ing.quantity <= ing.minThreshold) {
        refilledCount += 1;
        return {
          ...ing,
          quantity: Math.max(ing.targetCapacity, ing.quantity),
          updatedAt: nowIso,
        };
      }
      return ing;
    });

    if (refilledCount > 0) {
      this.saveIngredients();
      this.notifyCollection('ingredients');
      this.logFirestoreOp(
        `writeBatch(refillLowIngredients: ${refilledCount} items)`,
        `await batch.commit(); // Refilled ${refilledCount} ingredients to target capacity`
      );
    }

    return refilledCount;
  }

  public async restockProduct(
    productId: string,
    amount: number,
    mode: 'delta' | 'set' = 'delta'
  ): Promise<Product | null> {
    const idx = this.products.findIndex((p) => p.id === productId);
    if (idx === -1) return null;

    const currentStock = this.products[idx].stock;
    const nextStock =
      mode === 'set'
        ? Math.max(0, Math.round(amount))
        : Math.max(0, currentStock + Math.round(amount));

    this.products[idx] = { ...this.products[idx], stock: nextStock };
    this.saveProducts();
    this.notifyCollection('products');

    this.logFirestoreOp(
      `updateDoc(doc(db, "products", "${productId}"), { stock: ${nextStock} })`,
      `await updateDoc(doc(db, "products", "${productId}"), { stock: ${nextStock} });`
    );

    return this.products[idx];
  }

  public async bulkRestockLowStock(
    threshold: number = 15,
    targetStock: number = 100
  ): Promise<number> {
    let updatedCount = 0;
    this.products = this.products.map((p) => {
      if (p.stock <= threshold) {
        updatedCount += 1;
        return { ...p, stock: Math.max(targetStock, p.stock) };
      }
      return p;
    });

    if (updatedCount > 0) {
      this.saveProducts();
      this.notifyCollection('products');
      this.logFirestoreOp(
        `writeBatch(restockLowStock: ${updatedCount} items -> ${targetStock})`,
        `await batch.commit(); // Restocked ${updatedCount} products to ${targetStock} units`
      );
    }

    return updatedCount;
  }

  public async restoreStockForOrder(orderId: string): Promise<boolean> {
    const order = this.orders.find((o) => o.id === orderId);
    if (!order) return false;

    const restores = new Map<string, number>();
    order.items.forEach((it) => {
      restores.set(it.productId, (restores.get(it.productId) || 0) + it.quantity);
    });

    this.products = this.products.map((p) => {
      const inc = restores.get(p.id);
      return inc ? { ...p, stock: p.stock + inc } : p;
    });
    this.saveProducts();
    this.notifyCollection('products');

    this.logFirestoreOp(
      `restoreStock(order "${orderId}")`,
      `await runTransaction(db, async (tx) => { /* restored stock for order ${orderId} */ });`
    );
    return true;
  }

  private seedSixMonthDemoOrdersIfEmpty(user: UserProfile) {
    const existingForUser = this.orders.filter((o) => o.userId === user.uid);
    if (existingForUser.length > 0) return;

    const now = new Date();
    const makeDateInMonthOffset = (monthsAgo: number, day: number, hour: number) => {
      const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, day, hour, 15, 0);
      return d.toISOString();
    };

    const sampleOrders: Order[] = [
      {
        id: `${user.uid.slice(0, 4)}-m5-1`,
        userId: user.uid,
        userEmail: user.email,
        items: [
          {
            productId: 'soymilk-1',
            nameTh: 'น้ำเต้าหู้ธรรมดา',
            nameEn: 'Plain Soymilk',
            price: 10,
            quantity: 2,
            vesselDiscount: true,
            options: { temperature: 'hot', toppings: 'none' },
          },
          {
            productId: 'snack-1',
            nameTh: 'ปาท่องโก๋',
            nameEn: 'Chinese Doughnut (Pa Thong Ko)',
            price: 5,
            quantity: 4,
            vesselDiscount: false,
          },
        ],
        subtotal: 40,
        discount: 4,
        total: 36,
        paymentMethod: 'promptpay',
        status: 'completed',
        createdAt: makeDateInMonthOffset(5, 12, 8),
      },
      {
        id: `${user.uid.slice(0, 4)}-m4-1`,
        userId: user.uid,
        userEmail: user.email,
        items: [
          {
            productId: 'soymilk-2',
            nameTh: 'เต้าหู้ทรงเครื่อง',
            nameEn: 'Soymilk with Grains',
            price: 15,
            quantity: 2,
            vesselDiscount: false,
            options: { temperature: 'hot', toppings: 'with' },
          },
          {
            productId: 'snack-2',
            nameTh: 'ขนมปังสังขยา',
            nameEn: 'Custard Bread Set',
            price: 30,
            quantity: 1,
            vesselDiscount: false,
          },
        ],
        subtotal: 60,
        discount: 0,
        total: 60,
        paymentMethod: 'cash',
        status: 'completed',
        createdAt: makeDateInMonthOffset(4, 9, 7),
      },
      {
        id: `${user.uid.slice(0, 4)}-m4-2`,
        userId: user.uid,
        userEmail: user.email,
        items: [
          {
            productId: 'ginger-3',
            nameTh: 'เต้าฮวยน้ำขิง',
            nameEn: 'Tofu Pudding in Ginger Syrup',
            price: 15,
            quantity: 2,
            vesselDiscount: false,
          },
        ],
        subtotal: 30,
        discount: 0,
        total: 30,
        paymentMethod: 'promptpay',
        status: 'completed',
        createdAt: makeDateInMonthOffset(4, 21, 18),
      },
      {
        id: `${user.uid.slice(0, 4)}-m3-1`,
        userId: user.uid,
        userEmail: user.email,
        items: [
          {
            productId: 'soymilk-4',
            nameTh: 'เต้าหู้งาดำ',
            nameEn: 'Black Sesame Soymilk',
            price: 15,
            quantity: 2,
            vesselDiscount: true,
            options: { temperature: 'hot', toppings: 'with' },
          },
          {
            productId: 'toast-1',
            nameTh: 'เนยนมน้ำตาล',
            nameEn: 'Butter Milk & Sugar Toast',
            price: 20,
            quantity: 1,
            vesselDiscount: false,
          },
        ],
        subtotal: 50,
        discount: 4,
        total: 46,
        paymentMethod: 'promptpay',
        status: 'completed',
        createdAt: makeDateInMonthOffset(3, 14, 19),
      },
      {
        id: `${user.uid.slice(0, 4)}-m2-1`,
        userId: user.uid,
        userEmail: user.email,
        items: [
          {
            productId: 'soymilk-2',
            nameTh: 'เต้าหู้ทรงเครื่อง',
            nameEn: 'Soymilk with Grains',
            price: 15,
            quantity: 2,
            vesselDiscount: true,
            options: { temperature: 'cold', toppings: 'with' },
          },
          {
            productId: 'snack-1',
            nameTh: 'ปาท่องโก๋',
            nameEn: 'Chinese Doughnut (Pa Thong Ko)',
            price: 5,
            quantity: 6,
            vesselDiscount: false,
          },
        ],
        subtotal: 60,
        discount: 4,
        total: 56,
        paymentMethod: 'promptpay',
        status: 'completed',
        createdAt: makeDateInMonthOffset(2, 6, 8),
      },
      {
        id: `${user.uid.slice(0, 4)}-m2-2`,
        userId: user.uid,
        userEmail: user.email,
        items: [
          {
            productId: 'milk-8',
            nameTh: 'นมสดชาเย็น',
            nameEn: 'Thai Tea Fresh Milk',
            price: 25,
            quantity: 2,
            vesselDiscount: false,
            options: { temperature: 'cold', toppings: 'none' },
          },
        ],
        subtotal: 50,
        discount: 0,
        total: 50,
        paymentMethod: 'cash',
        status: 'completed',
        createdAt: makeDateInMonthOffset(2, 17, 17),
      },
      {
        id: `${user.uid.slice(0, 4)}-m2-3`,
        userId: user.uid,
        userEmail: user.email,
        items: [
          {
            productId: 'fruit-2',
            nameTh: 'มะละกอสุกพร้อมทาน (Papaya)',
            nameEn: 'Fresh Ripe Papaya',
            price: 25,
            quantity: 2,
            vesselDiscount: false,
          },
          {
            productId: 'fruit-1',
            nameTh: 'กล้วยหอมทองสด (Banana)',
            nameEn: 'Fresh Golden Banana',
            price: 15,
            quantity: 2,
            vesselDiscount: false,
          },
        ],
        subtotal: 80,
        discount: 0,
        total: 80,
        paymentMethod: 'promptpay',
        status: 'completed',
        createdAt: makeDateInMonthOffset(2, 24, 9),
      },
      {
        id: `${user.uid.slice(0, 4)}-m1-1`,
        userId: user.uid,
        userEmail: user.email,
        items: [
          {
            productId: 'soymilk-4',
            nameTh: 'เต้าหู้งาดำ',
            nameEn: 'Black Sesame Soymilk',
            price: 15,
            quantity: 3,
            vesselDiscount: true,
            options: { temperature: 'hot', toppings: 'with' },
          },
          {
            productId: 'snack-1',
            nameTh: 'ปาท่องโก๋',
            nameEn: 'Chinese Doughnut (Pa Thong Ko)',
            price: 5,
            quantity: 5,
            vesselDiscount: false,
          },
        ],
        subtotal: 70,
        discount: 6,
        total: 64,
        paymentMethod: 'promptpay',
        status: 'completed',
        createdAt: makeDateInMonthOffset(1, 5, 7),
      },
      {
        id: `${user.uid.slice(0, 4)}-m1-2`,
        userId: user.uid,
        userEmail: user.email,
        items: [
          {
            productId: 'toast-7',
            nameTh: 'เนยนมช็อกโกแลต',
            nameEn: 'Butter Milk Chocolate Toast',
            price: 25,
            quantity: 2,
            vesselDiscount: false,
          },
        ],
        subtotal: 50,
        discount: 0,
        total: 50,
        paymentMethod: 'cash',
        status: 'completed',
        createdAt: makeDateInMonthOffset(1, 18, 20),
      },
      {
        id: `${user.uid.slice(0, 4)}-m0-1`,
        userId: user.uid,
        userEmail: user.email,
        items: [
          {
            productId: 'soymilk-2',
            nameTh: 'เต้าหู้ทรงเครื่อง',
            nameEn: 'Soymilk with Grains',
            price: 15,
            quantity: 2,
            vesselDiscount: true,
            options: { temperature: 'hot', toppings: 'with' },
          },
          {
            productId: 'snack-2',
            nameTh: 'ขนมปังสังขยา',
            nameEn: 'Custard Bread Set',
            price: 30,
            quantity: 1,
            vesselDiscount: false,
          },
        ],
        subtotal: 60,
        discount: 4,
        total: 56,
        paymentMethod: 'promptpay',
        status: 'completed',
        createdAt: new Date(now.getTime() - 1000 * 60 * 60 * 24 * 2).toISOString(),
      },
    ];

    const todayStr = now.toDateString();
    const hasTodayOrder = this.orders.some(
      (o) => new Date(o.createdAt).toDateString() === todayStr
    );

    if (!hasTodayOrder) {
      const makeTodayTime = (targetHour: number, targetMin: number) => {
        const candidate = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          targetHour,
          targetMin,
          0
        );
        if (candidate.getTime() > now.getTime()) {
          return new Date(Math.max(
            new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 5).getTime(),
            now.getTime() - (targetHour * 7 + targetMin) * 60000
          )).toISOString();
        }
        return candidate.toISOString();
      };

      sampleOrders.push(
        {
          id: `${user.uid.slice(0, 4)}-today-1`,
          userId: user.uid,
          userEmail: 'walkin.wualai@local.th',
          items: [
            {
              productId: 'soymilk-1',
              nameTh: 'น้ำเต้าหู้ธรรมดา',
              nameEn: 'Plain Soymilk',
              price: 10,
              quantity: 2,
              vesselDiscount: false,
              options: { temperature: 'hot', toppings: 'none' },
            },
            {
              productId: 'snack-1',
              nameTh: 'ปาท่องโก๋',
              nameEn: 'Chinese Doughnut (Pa Thong Ko)',
              price: 5,
              quantity: 4,
              vesselDiscount: false,
            },
          ],
          subtotal: 40,
          discount: 0,
          total: 40,
          paymentMethod: 'cash',
          status: 'completed',
          createdAt: makeTodayTime(7, 15),
        },
        {
          id: `${user.uid.slice(0, 4)}-today-2`,
          userId: user.uid,
          userEmail: 'morning.local@chiangmai.th',
          items: [
            {
              productId: 'soymilk-2',
              nameTh: 'เต้าหู้ทรงเครื่อง',
              nameEn: 'Soymilk with Grains',
              price: 20,
              quantity: 3,
              vesselDiscount: true,
              options: { temperature: 'hot', toppings: 'with' },
            },
            {
              productId: 'snack-2',
              nameTh: 'ขนมปังสังขยา',
              nameEn: 'Custard Bread Set',
              price: 30,
              quantity: 1,
              vesselDiscount: false,
            },
          ],
          subtotal: 90,
          discount: 6,
          total: 84,
          paymentMethod: 'promptpay',
          status: 'completed',
          createdAt: makeTodayTime(8, 12),
        },
        {
          id: `${user.uid.slice(0, 4)}-today-3`,
          userId: user.uid,
          userEmail: user.email,
          items: [
            {
              productId: 'soymilk-4',
              nameTh: 'เต้าหู้งาดำ',
              nameEn: 'Black Sesame Soymilk',
              price: 20,
              quantity: 2,
              vesselDiscount: false,
              options: { temperature: 'hot', toppings: 'with' },
            },
            {
              productId: 'ginger-3',
              nameTh: 'เต้าฮวยน้ำขิง',
              nameEn: 'Tofu Pudding in Ginger Syrup',
              price: 15,
              quantity: 2,
              vesselDiscount: false,
            },
          ],
          subtotal: 70,
          discount: 0,
          total: 70,
          paymentMethod: 'promptpay',
          status: 'completed',
          createdAt: makeTodayTime(8, 42),
        },
        {
          id: `${user.uid.slice(0, 4)}-today-4`,
          userId: user.uid,
          userEmail: 'cyclist.haiya@gmail.com',
          items: [
            {
              productId: 'milk-8',
              nameTh: 'นมสดชาเย็น',
              nameEn: 'Thai Tea Fresh Milk',
              price: 25,
              quantity: 2,
              vesselDiscount: true,
              options: { temperature: 'cold', toppings: 'none' },
            },
          ],
          subtotal: 50,
          discount: 4,
          total: 46,
          paymentMethod: 'promptpay',
          status: 'ready',
          createdAt: makeTodayTime(9, 18),
        }
      );
    }

    this.orders = [...sampleOrders.reverse(), ...this.orders];
    this.saveOrders();
  }

  // MOCK AUTHENTICATION (02Auth)
  public getCurrentUser(): UserProfile | null {
    return this.currentUser;
  }

  public async loginWithEmail(email: string, _pass: string): Promise<UserProfile> {
    const normalized = email.trim().toLowerCase();
    const isDemoAdmin =
      normalized === 'admin@wanchaisoymilk.com' ||
      normalized === 'admin@haiyasoymilk.com' ||
      normalized === 'banheruka@gmail.com' ||
      normalized.includes('admin');
    const user: UserProfile = {
      uid: isDemoAdmin ? "admin-demo-id" : "user_" + email.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12),
      email: email,
      displayName: isDemoAdmin ? "Admin Chiang Mai" : email.split('@')[0],
      photoURL: "/images/patongko-soy.png",
      isAdmin: isDemoAdmin,
      provider: 'email'
    };
    this.currentUser = user;
    this.seedSixMonthDemoOrdersIfEmpty(user);
    this.saveUser();
    this.logFirestoreOp(`Auth: Login (${email})`, `await signInWithEmailAndPassword(auth, "${email}", "******");`);
    return user;
  }

  public async loginWithGoogle(): Promise<UserProfile> {
    const user: UserProfile = {
      uid: "google-demo-traveler",
      email: "lanna.traveler@gmail.com",
      displayName: "Lanna Traveler",
      photoURL: "/images/patongko-soy.png",
      isAdmin: false,
      provider: 'google'
    };
    this.currentUser = user;
    this.seedSixMonthDemoOrdersIfEmpty(user);
    this.saveUser();
    this.logFirestoreOp(`Auth: Google Login`, `await signInWithPopup(auth, new GoogleAuthProvider());`);
    return user;
  }

  public async loginWithApple(): Promise<UserProfile> {
    const user: UserProfile = {
      uid: "apple-demo-local",
      email: "chiangmai.local@apple.com",
      displayName: "Lanna Local",
      photoURL: "/images/patongko-soy.png",
      isAdmin: false,
      provider: 'apple'
    };
    this.currentUser = user;
    this.seedSixMonthDemoOrdersIfEmpty(user);
    this.saveUser();
    this.logFirestoreOp(`Auth: Apple Login`, `await signInWithPopup(auth, new OAuthProvider('apple.com'));`);
    return user;
  }

  public async loginWithLINE(): Promise<UserProfile> {
    const user: UserProfile = {
      uid: "line-demo-friend",
      email: "chiangmai.friend@line.me",
      displayName: "LINE Member Chiang Mai",
      photoURL: "/images/patongko-soy.png",
      isAdmin: false,
      provider: 'line'
    };
    this.currentUser = user;
    this.seedSixMonthDemoOrdersIfEmpty(user);
    this.saveUser();
    this.logFirestoreOp(`Auth: LINE OAuth Login`, `await signInWithPopup(auth, new OAuthProvider('line.me'));`);
    return user;
  }

  public async loginWithFacebook(): Promise<UserProfile> {
    const user: UserProfile = {
      uid: "facebook-demo-foodie",
      email: "wualai.foodie@facebook.com",
      displayName: "Chiang Mai Foodie",
      photoURL: "/images/patongko-soy.png",
      isAdmin: false,
      provider: 'facebook'
    };
    this.currentUser = user;
    this.seedSixMonthDemoOrdersIfEmpty(user);
    this.saveUser();
    this.logFirestoreOp(`Auth: Facebook OAuth Login`, `await signInWithPopup(auth, new FacebookAuthProvider());`);
    return user;
  }

  public async quickAdminDemo(): Promise<UserProfile> {
    this.currentUser = DEFAULT_USER;
    this.seedSixMonthDemoOrdersIfEmpty(DEFAULT_USER);
    this.saveUser();
    this.logFirestoreOp(`Auth: Admin Demo Access`, `// Quick Bypass Auth for demo administration\nconst user = await signInWithEmailAndPassword(auth, "admin@wanchaisoymilk.com", "admin123");`);
    return DEFAULT_USER;
  }

  public async logout(): Promise<void> {
    this.currentUser = null;
    this.saveUser();
    this.logFirestoreOp(`Auth: Logout`, `await signOut(auth);`);
  }

  public async signUpWithEmail(email: string, pass: string, displayName?: string): Promise<UserProfile> {
    const user = await this.loginWithEmail(email, pass);
    if (displayName && displayName.trim() && !user.isAdmin) {
      user.displayName = displayName.trim();
      this.currentUser = user;
      this.saveUser();
    }
    this.logFirestoreOp(`Auth: Sign Up (${email})`, `await createUserWithEmailAndPassword(auth, "${email}", "******");`);
    return user;
  }

  public async resetPassword(email: string): Promise<boolean> {
    this.logFirestoreOp(`Auth: Reset Password (${email})`, `await sendPasswordResetEmail(auth, "${email}");`);
    return true;
  }

  // SUPABASE TO FIREBASE FIRESTORE MIGRATION TOOL SIMULATOR
  public isDatabaseMigrated(): boolean {
    return this.isMigrated;
  }

  public getMigrationLogs(): string[] {
    return this.migrationLogs;
  }

  public getFirestoreLogs() {
    return this.firestoreLogs;
  }

  public clearFirestoreLogs() {
    this.firestoreLogs = [];
    localStorage.removeItem('fs_firestore_logs');
  }

  public async runMigration(onLog: (log: string) => void): Promise<void> {
    this.migrationLogs = [];
    this.isMigrated = false;
    this.saveMigrationState();

    const addLog = (msg: string) => {
      const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
      const formatted = `[${timestamp}] ${msg}`;
      this.migrationLogs.push(formatted);
      onLog(formatted);
    };

    addLog("🚀 Starting migration from Supabase PostgreSQL to Firebase Firestore (NoSQL)...");
    await new Promise(r => setTimeout(r, 600));

    addLog("🔌 Connecting to Supabase API & verifying table structures...");
    await new Promise(r => setTimeout(r, 500));
    addLog("✅ Supabase Tables found: 'products' (20 rows), 'orders' (14 rows), 'profiles' (8 rows)");

    addLog("🔌 Connecting to Firebase Firestore instance...");
    await new Promise(r => setTimeout(r, 500));
    addLog("✅ Firebase connection established. Project ID: 'wanchai-soy-milk-firestore'");

    // Step 1: Migrate Products Table to Products Collection
    addLog("📦 Step 1/3: Migrating Table 'products' -> Collection 'products'...");
    await new Promise(r => setTimeout(r, 800));
    INITIAL_PRODUCTS.forEach(p => {
      addLog(`   ↪ Translating relational row [id: ${p.id}] to nested JSON Document...`);
    });
    this.products = [...INITIAL_PRODUCTS];
    this.saveProducts();
    addLog("✅ Step 1/3 Complete: 20 products migrated successfully with nested metadata.");

    // Step 2: Migrate Orders Table to Orders Collection
    addLog("📦 Step 2/3: Migrating Table 'orders' -> Collection 'orders'...");
    await new Promise(r => setTimeout(r, 800));
    addLog("   ↪ Resolving relational foreign key 'user_id' into Firestore nested user references...");
    addLog("   ↪ Converting SQL timestamp columns to Firestore Timestamp fields...");
    
    // Create some initial mock orders
    this.orders = [
      {
        id: "order-101",
        userId: "user-99",
        userEmail: "somchai.chiangmai@gmail.com",
        items: [
          {
            productId: "bev-1",
            nameTh: "น้ำเต้าหู้ (ร้อน, ใส่เครื่อง)",
            nameEn: "Soy Milk (Hot, With Toppings)",
            price: 15,
            quantity: 2,
            vesselDiscount: true,
            options: { temperature: 'hot', toppings: 'with' }
          },
          {
            productId: "donut-4",
            nameTh: "ปาท่องโก๋จิ้มสังขยาใบเตย",
            nameEn: "Chinese Donuts with Pandan Sauce",
            price: 25,
            quantity: 1,
            vesselDiscount: false
          }
        ],
        subtotal: 55,
        discount: 4, // 2 cups discount
        total: 51,
        paymentMethod: "promptpay",
        status: "ready",
        createdAt: new Date(Date.now() - 3600000 * 2).toISOString()
      },
      {
        id: "order-102",
        userId: "user-88",
        userEmail: "grandma.pim@yahoo.com",
        items: [
          {
            productId: "des-1",
            nameTh: "เต้าฮวยน้ำขิง",
            nameEn: "Tofu Pudding",
            price: 25,
            quantity: 1,
            vesselDiscount: false
          },
          {
            productId: "fruit-2",
            nameTh: "มะละกอสุกพร้อมทาน (Papaya)",
            nameEn: "Fresh Ripe Papaya",
            price: 25,
            quantity: 2,
            vesselDiscount: false
          }
        ],
        subtotal: 75,
        discount: 0,
        total: 75,
        paymentMethod: "cash",
        status: "completed",
        createdAt: new Date(Date.now() - 3600000 * 24).toISOString()
      }
    ];
    this.saveOrders();
    addLog("✅ Step 2/3 Complete: Relational order mappings flattened and migrated to Firestore 'orders' collection.");

    // Step 3: Set up Security Rules and Indexes
    addLog("🔧 Step 3/3: Deploying Firebase Firestore Security Rules & Composite Indexes...");
    await new Promise(r => setTimeout(r, 600));
    addLog("   ↪ Creating index 'orders: userId Asc, createdAt Desc'...");
    addLog("   ↪ Creating index 'products: category Asc, price Asc'...");
    addLog("   ↪ Setting Firestore Security Rules: 'allow read: if true; allow write: if request.auth != null && request.auth.token.admin == true;'");

    addLog("🎉 Verification phase: Comparing checksum count of Supabase vs Firebase Firestore...");
    await new Promise(r => setTimeout(r, 500));
    addLog("📊 Checksum MATCHED. Data Integrity: 100% Correct. Latency: 42ms.");

    this.isMigrated = true;
    this.saveMigrationState();
    addLog("🏆 DATABASE MIGRATION SUCCESSFUL! The application is now fully running on Firebase Firestore.");
  }
}

export const db = new FirebaseFirestoreSimulator();
export default db;
