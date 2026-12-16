import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  DEFAULT_STORE_SETTINGS,
  STARTER_ADOPTION_OPTIONS,
  STARTER_CATEGORIES,
  STARTER_PUPPIES,
} from '../data/starterCatalog';
import type {
  AdminUser,
  AdoptionOption,
  BreedCategory,
  Puppy,
  StoreSettings,
} from '../types';
import { clampString, LIMITS, toSafeId } from '../utils/validation';

export async function fetchStoreSettings(): Promise<StoreSettings | null> {
  const path = 'settings/store';
  try {
    const snap = await getDoc(doc(db, 'settings', 'store'));
    if (!snap.exists()) return null;
    return { id: 'store', ...(snap.data() as Omit<StoreSettings, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveStoreSettings(
  input: Omit<StoreSettings, 'id' | 'updatedAt'>,
): Promise<void> {
  const path = 'settings/store';
  const payload = {
    storeName: clampString(input.storeName, LIMITS.storeName.max),
    tagline: clampString(input.tagline, LIMITS.tagline.max),
    whatsappNumber: clampString(input.whatsappNumber, LIMITS.whatsappNumber.max),
    whatsappGreeting: clampString(input.whatsappGreeting, LIMITS.whatsappGreeting.max),
    kennelCity: clampString(input.kennelCity, LIMITS.kennelCity.max),
    updatedAt: serverTimestamp(),
  };

  if (!LIMITS.phonePattern.test(payload.whatsappNumber)) {
    throw new Error('WhatsApp number must be 7-25 characters (digits, +, spaces, or dashes).');
  }

  try {
    await setDoc(doc(db, 'settings', 'store'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCategories(): Promise<BreedCategory[]> {
  const path = 'categories';
  try {
    const q = query(
      collection(db, path),
      where('sortOrder', '>=', 0),
      orderBy('sortOrder', 'asc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BreedCategory, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCategory(
  id: string | null,
  input: Omit<BreedCategory, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const slug = toSafeId(input.slug || input.name).slice(0, LIMITS.categorySlug.max);
  const docId = id && LIMITS.idPattern.test(id) ? id : slug;
  const path = `categories/${docId}`;

  const baseData = {
    name: clampString(input.name, LIMITS.categoryName.max),
    slug,
    description: clampString(input.description, LIMITS.categoryDescription.max),
    origin: clampString(input.origin, LIMITS.origin.max),
    temperament: clampString(input.temperament, LIMITS.temperament.max),
    coatType: clampString(input.coatType, LIMITS.coatType.max),
    sizeClass: input.sizeClass,
    sortOrder: Math.max(0, Math.min(999, Math.round(Number(input.sortOrder) || 0))),
  };

  try {
    if (id) {
      await updateDoc(doc(db, 'categories', docId), {
        ...baseData,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'categories', docId), {
        ...baseData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCategory(id: string): Promise<void> {
  const path = `categories/${id}`;
  try {
    await deleteDoc(doc(db, 'categories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAdoptionOptions(): Promise<AdoptionOption[]> {
  const path = 'adoptionOptions';
  try {
    const q = query(
      collection(db, path),
      where('sortOrder', '>=', 0),
      orderBy('sortOrder', 'asc'),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AdoptionOption, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAdoptionOption(
  id: string | null,
  input: Omit<AdoptionOption, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const docId = id && LIMITS.idPattern.test(id) ? id : toSafeId(input.title);
  const path = `adoptionOptions/${docId}`;

  const baseData = {
    title: clampString(input.title, LIMITS.optionTitle.max),
    subtitle: clampString(input.subtitle, LIMITS.optionSubtitle.max),
    priceAddOnUsd: Math.max(0, Math.min(10000, Math.round(Number(input.priceAddOnUsd) || 0))),
    sortOrder: Math.max(0, Math.min(999, Math.round(Number(input.sortOrder) || 0))),
  };

  try {
    if (id) {
      await updateDoc(doc(db, 'adoptionOptions', docId), {
        ...baseData,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'adoptionOptions', docId), {
        ...baseData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteAdoptionOption(id: string): Promise<void> {
  const path = `adoptionOptions/${id}`;
  try {
    await deleteDoc(doc(db, 'adoptionOptions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchPuppies(): Promise<Puppy[]> {
  const path = 'puppies';
  try {
    const q = query(
      collection(db, path),
      where('status', 'in', ['Available', 'Reserved', 'Adopted']),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Puppy, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function savePuppy(
  id: string | null,
  input: Omit<Puppy, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const docId =
    id && LIMITS.idPattern.test(id)
      ? id
      : `${toSafeId(input.name)}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `puppies/${docId}`;

  const cleanImageUrl = clampString(input.imageUrl, LIMITS.imageUrl.max);
  const cleanGallery = (input.galleryUrls || [])
    .map((u) => clampString(u, LIMITS.imageUrl.max))
    .filter((u) => u.length > 0)
    .slice(0, LIMITS.maxGalleryUrls);

  const galleryUrls = cleanGallery.length > 0 ? cleanGallery : [cleanImageUrl];

  const baseData = {
    name: clampString(input.name, LIMITS.puppyName.max),
    breedId: clampString(input.breedId, 128),
    breedName: clampString(input.breedName, LIMITS.categoryName.max),
    ageWeeks: Math.max(4, Math.min(52, Math.round(Number(input.ageWeeks) || 8))),
    gender: input.gender,
    color: clampString(input.color, LIMITS.color.max),
    weightLbs: Math.max(0.5, Math.min(120, Number((Number(input.weightLbs) || 5).toFixed(1)))),
    priceUsd: Math.max(100, Math.min(50000, Math.round(Number(input.priceUsd) || 1500))),
    status: input.status,
    featured: Boolean(input.featured),
    vaccinated: Boolean(input.vaccinated),
    microchipped: Boolean(input.microchipped),
    pedigreeRegistry: clampString(input.pedigreeRegistry, LIMITS.pedigreeRegistry.max),
    description: clampString(input.description, LIMITS.puppyDescription.max),
    imageUrl: cleanImageUrl,
    galleryUrls,
  };

  try {
    if (id) {
      await updateDoc(doc(db, 'puppies', docId), {
        ...baseData,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'puppies', docId), {
        ...baseData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deletePuppy(id: string): Promise<void> {
  const path = `puppies/${id}`;
  try {
    await deleteDoc(doc(db, 'puppies', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAdmins(): Promise<AdminUser[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, path), where('role', '==', 'admin'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AdminUser, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAdminUser(uid: string, email: string): Promise<void> {
  const cleanUid = uid.trim();
  if (!LIMITS.idPattern.test(cleanUid)) {
    throw new Error('Firebase UID contains invalid characters.');
  }
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      email: clampString(email.toLowerCase(), 120),
      role: 'admin',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminUser(uid: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function checkIsAdminUser(uid: string, email: string | null): Promise<boolean> {
  if (email && email.toLowerCase() === 'muokltd@gmail.com') {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function seedStarterCatalogToFirestore(): Promise<void> {
  try {
    const batch = writeBatch(db);

    batch.set(doc(db, 'settings', 'store'), {
      storeName: DEFAULT_STORE_SETTINGS.storeName,
      tagline: DEFAULT_STORE_SETTINGS.tagline,
      whatsappNumber: DEFAULT_STORE_SETTINGS.whatsappNumber,
      whatsappGreeting: DEFAULT_STORE_SETTINGS.whatsappGreeting,
      kennelCity: DEFAULT_STORE_SETTINGS.kennelCity,
      updatedAt: serverTimestamp(),
    });

    for (const cat of STARTER_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        origin: cat.origin,
        temperament: cat.temperament,
        coatType: cat.coatType,
        sizeClass: cat.sizeClass,
        sortOrder: cat.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const opt of STARTER_ADOPTION_OPTIONS) {
      batch.set(doc(db, 'adoptionOptions', opt.id), {
        title: opt.title,
        subtitle: opt.subtitle,
        priceAddOnUsd: opt.priceAddOnUsd,
        sortOrder: opt.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    const puppyBatch = writeBatch(db);
    for (const pup of STARTER_PUPPIES) {
      puppyBatch.set(doc(db, 'puppies', pup.id), {
        name: pup.name,
        breedId: pup.breedId,
        breedName: pup.breedName,
        ageWeeks: pup.ageWeeks,
        gender: pup.gender,
        color: pup.color,
        weightLbs: pup.weightLbs,
        priceUsd: pup.priceUsd,
        status: pup.status,
        featured: pup.featured,
        vaccinated: pup.vaccinated,
        microchipped: pup.microchipped,
        pedigreeRegistry: pup.pedigreeRegistry,
        description: pup.description,
        imageUrl: pup.imageUrl,
        galleryUrls: pup.galleryUrls,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await puppyBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'starterCatalogSeed');
  }
}

async function compressImageFileToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image.'));
      el.src = objectUrl;
    });

    const maxDim = 1280;
    let { width, height } = img;
    if (width > maxDim || height > maxDim) {
      const scale = Math.min(maxDim / width, maxDim / height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable.');
    ctx.drawImage(img, 0, 0, width, height);

    const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    return canvas.toDataURL(mime, 0.85);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadPuppyImage(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Please upload a JPEG, PNG, or WebP image.');
  }

  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in as administrator before uploading images.');
  }

  const idToken = await currentUser.getIdToken();
  const dataUrl = await compressImageFileToDataUrl(file);

  const response = await fetch('/api/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      filename: file.name,
      dataUrl,
    }),
  });

  if (!response.ok) {
    const errBody = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Image upload failed.');
  }

  const data = (await response.json()) as { url: string };
  return data.url;
}

export interface UploadedMediaItem {
  filename: string;
  url: string;
  sizeBytes: number;
  createdAtMs: number;
}

export async function listUploadedImages(): Promise<UploadedMediaItem[]> {
  const currentUser = auth.currentUser;
  if (!currentUser) return [];
  const idToken = await currentUser.getIdToken();
  const res = await fetch('/api/uploads', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as { files?: UploadedMediaItem[] };
  return data.files || [];
}

export async function deleteUploadedImage(filename: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('Authentication required.');
  const idToken = await currentUser.getIdToken();
  const res = await fetch(`/api/uploads/${encodeURIComponent(filename)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Failed to delete uploaded image.');
  }
}
