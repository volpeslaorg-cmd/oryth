import type { BuildCategoryId, BuildItemId, Resources } from '../types';

export interface BuildCategoryInfo {
  id: BuildCategoryId;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  icon: string;
  color: string;
}

export interface BuildItemInfo {
  id: BuildItemId;
  category: BuildCategoryId;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  icon: string;
  cost: Resources;
}

export const BUILD_CATEGORIES: BuildCategoryInfo[] = [
  { id: 'plants', name: 'گیاهان', nameEn: 'Plants', description: 'جنگل‌ها و زیست‌بوم‌های طبیعی', descriptionEn: 'Forests and living natural regions', icon: 'leaf', color: '#62d995' },
  { id: 'infrastructure', name: 'زیرساخت', nameEn: 'Infrastructure', description: 'آبادی‌ها و شهرهای روشن', descriptionEn: 'Settlements and illuminated cities', icon: 'building', color: '#ffbd70' },
  { id: 'science', name: 'علم', nameEn: 'Science', description: 'آزمایشگاه‌ها و مراکز پژوهشی', descriptionEn: 'Laboratories and research facilities', icon: 'atom', color: '#69c5ff' },
  { id: 'exploration', name: 'کاوش', nameEn: 'Exploration', description: 'پایگاه‌ها و تجهیزات اکتشافی', descriptionEn: 'Outposts and exploration equipment', icon: 'compass', color: '#b99aff' },
];

export const BUILD_ITEMS: BuildItemInfo[] = [
  { id: 'grove', category: 'plants', name: 'بیشهٔ طبیعی', nameEn: 'Native Grove', description: 'گروهی از درختان و پوشش گیاهی بومی', descriptionEn: 'A clustered grove of native trees and ground cover', icon: 'forest', cost: { knowledge: 2, life: 4, energy: 2, matter: 3 } },
  { id: 'orchard', category: 'plants', name: 'باغ میوه', nameEn: 'Orchard', description: 'ردیف‌های منظم درختان میوه', descriptionEn: 'A carefully arranged orchard of fruit trees', icon: 'sprout', cost: { knowledge: 2, life: 5, energy: 2, matter: 3 } },
  { id: 'wetland', category: 'plants', name: 'تالاب', nameEn: 'Wetland', description: 'حوضچهٔ آب و پوشش گیاهی تالابی', descriptionEn: 'A shallow water basin surrounded by wetland plants', icon: 'waves', cost: { knowledge: 3, life: 5, energy: 3, matter: 2 } },
  { id: 'settlement', category: 'infrastructure', name: 'آبادی', nameEn: 'Settlement', description: 'خانه‌ها و مسیرهای یک سکونتگاه کوچک', descriptionEn: 'Homes and connected paths for a small settlement', icon: 'house', cost: { knowledge: 2, life: 2, energy: 4, matter: 6 } },
  { id: 'solar-grid', category: 'infrastructure', name: 'مزرعهٔ خورشیدی', nameEn: 'Solar Grid', description: 'پنل‌های خورشیدی و ایستگاه ذخیرهٔ انرژی', descriptionEn: 'Solar arrays with a compact energy storage station', icon: 'solarPanel', cost: { knowledge: 3, life: 1, energy: 3, matter: 6 } },
  { id: 'city-district', category: 'infrastructure', name: 'منطقهٔ شهری', nameEn: 'City District', description: 'بافت شهری چندبخشی با ساختمان‌های روشن', descriptionEn: 'A layered urban district with illuminated buildings', icon: 'skyline', cost: { knowledge: 4, life: 3, energy: 6, matter: 9 } },
  { id: 'laboratory', category: 'science', name: 'آزمایشگاه', nameEn: 'Laboratory', description: 'ساختمان پژوهشی با گنبد و تجهیزات آزمایش', descriptionEn: 'A research building with a dome and lab equipment', icon: 'flask', cost: { knowledge: 6, life: 1, energy: 4, matter: 4 } },
  { id: 'observatory', category: 'science', name: 'رصدخانه', nameEn: 'Observatory', description: 'گنبد رصد و تلسکوپ جهت‌دار', descriptionEn: 'An observatory dome with a directional telescope', icon: 'telescope', cost: { knowledge: 7, life: 1, energy: 4, matter: 5 } },
  { id: 'research-campus', category: 'science', name: 'پردیس علمی', nameEn: 'Research Campus', description: 'مجموعه‌ای از ساختمان‌های علمی متصل', descriptionEn: 'A connected campus of specialist research buildings', icon: 'research', cost: { knowledge: 8, life: 2, energy: 5, matter: 7 } },
  { id: 'outpost', category: 'exploration', name: 'پایگاه کاوش', nameEn: 'Exploration Outpost', description: 'پایگاه دورافتاده با ماژول اقامت و ارتباط', descriptionEn: 'A remote outpost with habitation and communications modules', icon: 'outpost', cost: { knowledge: 4, life: 2, energy: 5, matter: 5 } },
  { id: 'rover-base', category: 'exploration', name: 'ایستگاه مریخ‌نورد', nameEn: 'Rover Station', description: 'گاراژ کاوشگر، سکوی تعمیر و مسیر حرکت', descriptionEn: 'A rover garage, service platform and traverse route', icon: 'rover', cost: { knowledge: 5, life: 1, energy: 5, matter: 7 } },
  { id: 'orbital-relay', category: 'exploration', name: 'رلهٔ مداری', nameEn: 'Orbital Relay', description: 'آنتن ارتباطی و سکوی دریافت داده', descriptionEn: 'A communications relay with a data reception platform', icon: 'satellite', cost: { knowledge: 6, life: 1, energy: 6, matter: 5 } },
];

export function buildItem(itemId: BuildItemId): BuildItemInfo | undefined {
  return BUILD_ITEMS.find((item) => item.id === itemId);
}

export function buildCategory(categoryId: BuildCategoryId): BuildCategoryInfo | undefined {
  return BUILD_CATEGORIES.find((category) => category.id === categoryId);
}

export function buildCounts(builds: { category: BuildCategoryId; units: number }[]): Record<BuildCategoryId, number> {
  const counts: Record<BuildCategoryId, number> = { plants: 0, infrastructure: 0, science: 0, exploration: 0 };
  for (const build of builds) counts[build.category] += Math.max(0, build.units);
  return counts;
}
