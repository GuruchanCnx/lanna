export type Category = 
  | 'snacks' 
  | 'soymilk' 
  | 'milk' 
  | 'drinks' 
  | 'ginger' 
  | 'toast' 
  | 'sauces' 
  | 'toppings' 
  | 'fruit'
  | 'donuts'
  | 'beverages'
  | 'desserts';

export interface Product {
  id: string;
  nameTh: string;
  nameEn: string;
  price: number;
  category: Category;
  stock: number;
  image: string;
  descriptionTh?: string;
  descriptionEn?: string;
  isBeverage?: boolean;
  badge?: 'new' | 'trending';
}

export interface CartItem {
  product: Product;
  quantity: number;
  vesselDiscount: boolean; // if true, saves 2 Baht
  options?: {
    temperature?: 'hot' | 'cold';
    toppings?: 'none' | 'with';
    selectedToppings?: string[];
  };
}

export interface OrderFeedback {
  rating: number; // 1 to 5 stars
  comment?: string;
  createdAt: string;
}

export interface Order {
  id: string;
  userId: string;
  userEmail: string;
  items: {
    productId: string;
    nameTh: string;
    nameEn: string;
    price: number;
    quantity: number;
    vesselDiscount: boolean;
    options?: {
      temperature?: 'hot' | 'cold';
      toppings?: 'none' | 'with';
      selectedToppings?: string[];
    };
  }[];
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: 'promptpay' | 'cash';
  paymentSlip?: string; // image string or mock file name
  status: 'pending' | 'preparing' | 'ready' | 'completed';
  createdAt: string;
  specialInstructions?: string; // Allergy info, less sweet, no sugar, etc.
  feedback?: OrderFeedback;
}

export type AuthProvider = 'email' | 'google' | 'apple' | 'line' | 'facebook';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  isAdmin: boolean;
  provider: AuthProvider;
  loyaltyPoints?: number;
}

export type IngredientCategory =
  | 'beans_milk'
  | 'flour_oil'
  | 'sweetener_herb'
  | 'toppings'
  | 'packaging';

export interface IngredientItem {
  id: string;
  nameTh: string;
  nameEn: string;
  category: IngredientCategory;
  quantity: number;
  unitTh: string;
  unitEn: string;
  minThreshold: number;
  targetCapacity: number;
  linkedCategories: Category[];
  updatedAt: string;
}

