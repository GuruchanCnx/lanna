import { Language } from './translations';

export interface ToppingChoice {
  id: string;
  nameTh: string;
  nameEn: string;
}

export const TOPPING_CHOICES: ToppingChoice[] = [
  { id: 'topping-1', nameTh: 'แมงลัก', nameEn: 'Basil Seeds' },
  { id: 'topping-2', nameTh: 'สาคู', nameEn: 'Sago' },
  { id: 'topping-3', nameTh: 'ข้าวบาร์เลย์', nameEn: 'Barley' },
  { id: 'topping-4', nameTh: 'วุ้น', nameEn: 'Jelly' },
  { id: 'topping-5', nameTh: 'หน้าเต้าหู้', nameEn: 'Soybean Curd' },
  { id: 'topping-6', nameTh: 'ไข่มุก', nameEn: 'Boba Pearls' },
  { id: 'topping-7', nameTh: 'เต้าฮวย', nameEn: 'Tofu Pudding' },
  { id: 'topping-8', nameTh: 'เฉาก๊วย', nameEn: 'Grass Jelly' },
];

export function formatSelectedToppings(
  selectedIds: string[] | undefined,
  lang: Language
): string {
  if (!selectedIds || selectedIds.length === 0) return '';
  return selectedIds
    .map((id) => {
      const found = TOPPING_CHOICES.find((choice) => choice.id === id);
      if (!found) return id;
      return lang === 'th' ? found.nameTh : found.nameEn;
    })
    .join(', ');
}
