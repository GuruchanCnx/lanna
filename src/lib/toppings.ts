import { Language } from './translations';
import { CartItem } from './types';

export interface ToppingChoice {
  id: string;
  nameTh: string;
  nameEn: string;
  price: number;
}

export const DEFAULT_MIX_TOPPING_PRICE = 5;

export const TOPPING_CHOICES: ToppingChoice[] = [
  { id: 'topping-1', nameTh: 'แมงลัก', nameEn: 'Basil Seeds', price: 5 },
  { id: 'topping-2', nameTh: 'สาคู', nameEn: 'Sago', price: 5 },
  { id: 'topping-3', nameTh: 'ข้าวบาร์เลย์', nameEn: 'Barley', price: 5 },
  { id: 'topping-4', nameTh: 'วุ้น', nameEn: 'Jelly', price: 5 },
  { id: 'topping-5', nameTh: 'หน้าเต้าหู้', nameEn: 'Soybean Curd', price: 5 },
  { id: 'topping-6', nameTh: 'ไข่มุก', nameEn: 'Boba Pearls', price: 5 },
  { id: 'topping-7', nameTh: 'เต้าฮวย', nameEn: 'Tofu Pudding', price: 5 },
  { id: 'topping-8', nameTh: 'เฉาก๊วย', nameEn: 'Grass Jelly', price: 5 },
];

export function calculateToppingsSurcharge(
  options?: Pick<NonNullable<CartItem['options']>, 'toppings' | 'selectedToppings'>
): number {
  if (!options || options.toppings !== 'with') return 0;
  if (!options.selectedToppings || options.selectedToppings.length === 0) {
    return DEFAULT_MIX_TOPPING_PRICE;
  }
  return options.selectedToppings.reduce((sum, id) => {
    const found = TOPPING_CHOICES.find((choice) => choice.id === id);
    return sum + (found ? found.price : DEFAULT_MIX_TOPPING_PRICE);
  }, 0);
}

export function getBeverageUnitPrice(
  basePrice: number,
  options?: Pick<NonNullable<CartItem['options']>, 'toppings' | 'selectedToppings'>
): number {
  return basePrice + calculateToppingsSurcharge(options);
}

export function getCartItemUnitPrice(item: CartItem): number {
  return item.product.price + calculateToppingsSurcharge(item.options);
}

export function formatSelectedToppings(
  selectedIds: string[] | undefined,
  lang: Language,
  includePrices = false
): string {
  if (!selectedIds || selectedIds.length === 0) return '';
  return selectedIds
    .map((id) => {
      const found = TOPPING_CHOICES.find((choice) => choice.id === id);
      if (!found) return id;
      const label = lang === 'th' ? found.nameTh : found.nameEn;
      return includePrices ? `${label} (+฿${found.price})` : label;
    })
    .join(', ');
}
