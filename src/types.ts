export type SizeClass = 'Toy' | 'Small' | 'Medium' | 'Large';
export type PuppyGender = 'Male' | 'Female';
export type PuppyStatus = 'Available' | 'Reserved' | 'Adopted';

export interface StoreSettings {
  id: 'store';
  storeName: string;
  tagline: string;
  whatsappNumber: string;
  whatsappGreeting: string;
  kennelCity: string;
  updatedAt?: unknown;
}

export interface BreedCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  origin: string;
  temperament: string;
  coatType: string;
  sizeClass: SizeClass;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdoptionOption {
  id: string;
  title: string;
  subtitle: string;
  priceAddOnUsd: number;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Puppy {
  id: string;
  name: string;
  breedId: string;
  breedName: string;
  ageWeeks: number;
  gender: PuppyGender;
  color: string;
  weightLbs: number;
  priceUsd: number;
  status: PuppyStatus;
  featured: boolean;
  vaccinated: boolean;
  microchipped: boolean;
  pedigreeRegistry: string;
  description: string;
  imageUrl: string;
  galleryUrls: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminUser {
  id: string;
  email: string;
  role: 'admin';
  createdAt?: unknown;
}
