import type { PuppyGender, PuppyStatus, SizeClass } from '../types';

export const LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  slugPattern: /^[a-z0-9-]+$/,
  phonePattern: /^[0-9+\-\s()]{7,25}$/,
  storeName: { min: 2, max: 80 },
  tagline: { min: 2, max: 180 },
  whatsappNumber: { min: 7, max: 25 },
  whatsappGreeting: { min: 2, max: 300 },
  kennelCity: { min: 2, max: 100 },
  categoryName: { min: 2, max: 60 },
  categorySlug: { min: 2, max: 60 },
  categoryDescription: { min: 5, max: 350 },
  origin: { min: 2, max: 60 },
  temperament: { min: 2, max: 120 },
  coatType: { min: 2, max: 60 },
  optionTitle: { min: 2, max: 80 },
  optionSubtitle: { min: 2, max: 180 },
  puppyName: { min: 2, max: 60 },
  color: { min: 2, max: 50 },
  pedigreeRegistry: { min: 2, max: 60 },
  puppyDescription: { min: 10, max: 800 },
  imageUrl: { min: 1, max: 500 },
  maxGalleryUrls: 5,
} as const;

export const SIZE_CLASSES: SizeClass[] = ['Toy', 'Small', 'Medium', 'Large'];
export const PUPPY_GENDERS: PuppyGender[] = ['Male', 'Female'];
export const PUPPY_STATUSES: PuppyStatus[] = ['Available', 'Reserved', 'Adopted'];

export function toSafeId(raw: string): string {
  const normalized = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return normalized || `item-${Date.now()}`;
}

export function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}
