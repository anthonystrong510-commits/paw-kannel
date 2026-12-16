import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Copy,
  Database,
  ExternalLink,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  LogOut,
  Menu,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { auth, googleProvider, OWNER_ADMIN_EMAIL } from '../firebase';
import { STUDIO_GALLERY_IMAGES } from '../data/starterCatalog';
import {
  addAdminUser,
  deleteAdoptionOption,
  deleteCategory,
  deletePuppy,
  deleteUploadedImage,
  listUploadedImages,
  removeAdminUser,
  saveAdoptionOption,
  saveCategory,
  savePuppy,
  saveStoreSettings,
  seedStarterCatalogToFirestore,
  uploadPuppyImage,
  type UploadedMediaItem,
} from '../services/kennelService';
import type {
  AdminUser,
  AdoptionOption,
  BreedCategory,
  Puppy,
  PuppyGender,
  PuppyStatus,
  SizeClass,
  StoreSettings,
} from '../types';
import {
  LIMITS,
  PUPPY_GENDERS,
  PUPPY_STATUSES,
  SIZE_CLASSES,
  toSafeId,
} from '../utils/validation';
import { buildWhatsAppLink, formatCurrency } from '../utils/whatsapp';
import { SafeImage } from '../components/SafeImage';

type AdminTab =
  | 'overview'
  | 'puppies'
  | 'categories'
  | 'options'
  | 'media'
  | 'whatsapp'
  | 'admins';

interface AdminPanelProps {
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  adminCheckLoading: boolean;
  hasLiveData: boolean;
  settings: StoreSettings;
  categories: BreedCategory[];
  adoptionOptions: AdoptionOption[];
  puppies: Puppy[];
  admins: AdminUser[];
  onRefreshData: () => Promise<void>;
  onNavigate: (path: string) => void;
}

const SIDEBAR_COLLAPSED_KEY = 'kingadmin_sidebar_collapsed';

export function AdminPanel({
  authReady,
  user,
  isAdmin,
  adminCheckLoading,
  hasLiveData,
  settings,
  categories,
  adoptionOptions,
  puppies,
  admins,
  onRefreshData,
  onNavigate,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarFilter, setSidebarFilter] = useState('');

  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [busyAction, setBusyAction] = useState(false);

  // Media library state
  const [uploadedMedia, setUploadedMedia] = useState<UploadedMediaItem[]>([]);
  const [uploadingLibrary, setUploadingLibrary] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  // Puppy list filters & editor state
  const [puppySearch, setPuppySearch] = useState('');
  const [puppyStatusFilter, setPuppyStatusFilter] = useState<'all' | PuppyStatus>('all');
  const [confirmDeletePuppyId, setConfirmDeletePuppyId] = useState<string | null>(null);
  const [editingPuppyId, setEditingPuppyId] = useState<string | null>(null);
  const [puppyModalOpen, setPuppyModalOpen] = useState(false);
  const [uploadingMain, setUploadingMain] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);

  const [puppyForm, setPuppyForm] = useState<{
    name: string;
    breedId: string;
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
  }>({
    name: '',
    breedId: categories[0]?.id || '',
    ageWeeks: 10,
    gender: 'Male',
    color: 'English Cream',
    weightLbs: 6.5,
    priceUsd: 2800,
    status: 'Available',
    featured: false,
    vaccinated: true,
    microchipped: true,
    pedigreeRegistry: 'AKC Registered',
    description: '',
    imageUrl: STUDIO_GALLERY_IMAGES[0].url,
    galleryUrls: [STUDIO_GALLERY_IMAGES[0].url],
  });

  // Category editor state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);
  const [catForm, setCatForm] = useState<{
    name: string;
    slug: string;
    description: string;
    origin: string;
    temperament: string;
    coatType: string;
    sizeClass: SizeClass;
    sortOrder: number;
  }>({
    name: '',
    slug: '',
    description: '',
    origin: '',
    temperament: '',
    coatType: '',
    sizeClass: 'Small',
    sortOrder: categories.length + 1,
  });

  // Adoption option editor state
  const [editingOptionId, setEditingOptionId] = useState<string | null>(null);
  const [confirmDeleteOptId, setConfirmDeleteOptId] = useState<string | null>(null);
  const [optionForm, setOptionForm] = useState({
    title: '',
    subtitle: '',
    priceAddOnUsd: 0,
    sortOrder: adoptionOptions.length + 1,
  });

  // Store & WhatsApp settings form state
  const [settingsForm, setSettingsForm] = useState({
    storeName: settings.storeName,
    tagline: settings.tagline,
    whatsappNumber: settings.whatsappNumber,
    whatsappGreeting: settings.whatsappGreeting,
    kennelCity: settings.kennelCity,
  });

  useEffect(() => {
    setSettingsForm({
      storeName: settings.storeName,
      tagline: settings.tagline,
      whatsappNumber: settings.whatsappNumber,
      whatsappGreeting: settings.whatsappGreeting,
      kennelCity: settings.kennelCity,
    });
  }, [settings]);

  // Admin team form state
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');

  const refreshMedia = async () => {
    const items = await listUploadedImages();
    setUploadedMedia(items);
  };

  useEffect(() => {
    if (authReady && isAdmin) {
      void refreshMedia();
    }
  }, [authReady, isAdmin]);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };

  const showSuccess = (text: string) => setNotice({ type: 'success', text });
  const showError = (err: unknown) => {
    const text = err instanceof Error ? err.message : 'Operation failed.';
    setNotice({ type: 'error', text });
  };

  const handleGoogleSignIn = async () => {
    setNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      showError(err);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const filteredPuppies = useMemo(() => {
    const q = puppySearch.trim().toLowerCase();
    return puppies.filter((p) => {
      if (puppyStatusFilter !== 'all' && p.status !== puppyStatusFilter) return false;
      if (q && !`${p.name} ${p.breedName} ${p.color}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [puppies, puppySearch, puppyStatusFilter]);

  const openNewPuppyModal = () => {
    if (categories.length === 0) {
      setNotice({
        type: 'error',
        text: 'Create at least one Breed Category (or publish the starter catalog) before adding a puppy.',
      });
      setActiveTab('categories');
      return;
    }
    setEditingPuppyId(null);
    setPuppyForm({
      name: '',
      breedId: categories[0]?.id || '',
      ageWeeks: 10,
      gender: 'Male',
      color: '',
      weightLbs: 6.5,
      priceUsd: 2800,
      status: 'Available',
      featured: false,
      vaccinated: true,
      microchipped: true,
      pedigreeRegistry: 'AKC Registered',
      description: '',
      imageUrl: STUDIO_GALLERY_IMAGES[0].url,
      galleryUrls: [STUDIO_GALLERY_IMAGES[0].url],
    });
    setPuppyModalOpen(true);
  };

  const openEditPuppyModal = (pup: Puppy) => {
    setEditingPuppyId(pup.id);
    setPuppyForm({
      name: pup.name,
      breedId: pup.breedId,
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
      galleryUrls: pup.galleryUrls?.length ? pup.galleryUrls : [pup.imageUrl],
    });
    setPuppyModalOpen(true);
  };

  const handleMainImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMain(true);
    setNotice(null);
    try {
      const url = await uploadPuppyImage(file);
      setPuppyForm((prev) => ({
        ...prev,
        imageUrl: url,
        galleryUrls: prev.galleryUrls.includes(url)
          ? prev.galleryUrls
          : [url, ...prev.galleryUrls].slice(0, LIMITS.maxGalleryUrls),
      }));
      await refreshMedia();
      showSuccess('Primary puppy photo uploaded.');
    } catch (err) {
      showError(err);
    } finally {
      setUploadingMain(false);
      e.target.value = '';
    }
  };

  const handleGalleryImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (puppyForm.galleryUrls.length >= LIMITS.maxGalleryUrls) {
      showError(new Error(`Maximum ${LIMITS.maxGalleryUrls} gallery images allowed.`));
      return;
    }
    setUploadingGallery(true);
    setNotice(null);
    try {
      const url = await uploadPuppyImage(file);
      setPuppyForm((prev) => ({
        ...prev,
        galleryUrls: [...prev.galleryUrls, url].slice(0, LIMITS.maxGalleryUrls),
      }));
      await refreshMedia();
      showSuccess('Gallery image uploaded.');
    } catch (err) {
      showError(err);
    } finally {
      setUploadingGallery(false);
      e.target.value = '';
    }
  };

  const handleMediaLibraryUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingLibrary(true);
    setNotice(null);
    try {
      for (const file of Array.from(files)) {
        await uploadPuppyImage(file);
      }
      await refreshMedia();
      showSuccess(`Uploaded ${files.length} image(s) to Media Library.`);
    } catch (err) {
      showError(err);
    } finally {
      setUploadingLibrary(false);
      e.target.value = '';
    }
  };

  const handleDeleteMediaFile = async (filename: string) => {
    setBusyAction(true);
    setNotice(null);
    try {
      await deleteUploadedImage(filename);
      await refreshMedia();
      showSuccess('Uploaded image removed from server.');
    } catch (err) {
      showError(err);
    } finally {
      setBusyAction(false);
    }
  };

  const handleCopyMediaUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 1500);
    } catch {
      setCopiedUrl(null);
    }
  };

  const handleSavePuppy = async (e: FormEvent) => {
    e.preventDefault();
    const matchedBreed = categories.find((c) => c.id === puppyForm.breedId);
    if (!matchedBreed) {
      showError(new Error('Please select a valid breed category.'));
      return;
    }
    if (!puppyForm.imageUrl.trim()) {
      showError(new Error('Please upload or choose a primary puppy photo.'));
      return;
    }
    if (puppyForm.description.trim().length < LIMITS.puppyDescription.min) {
      showError(new Error('Description must be at least 10 characters.'));
      return;
    }

    setBusyAction(true);
    setNotice(null);
    try {
      await savePuppy(editingPuppyId, {
        ...puppyForm,
        breedName: matchedBreed.name,
      });
      await onRefreshData();
      setPuppyModalOpen(false);
      showSuccess(editingPuppyId ? 'Puppy listing updated.' : 'New puppy added to storefront.');
    } catch (err) {
      showError(err);
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeletePuppy = async (id: string) => {
    setBusyAction(true);
    setNotice(null);
    try {
      await deletePuppy(id);
      setConfirmDeletePuppyId(null);
      await onRefreshData();
      showSuccess('Puppy listing removed.');
    } catch (err) {
      showError(err);
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (catForm.description.trim().length < LIMITS.categoryDescription.min) {
      showError(new Error('Breed description must be at least 5 characters.'));
      return;
    }
    setBusyAction(true);
    setNotice(null);
    try {
      await saveCategory(editingCatId, {
        ...catForm,
        slug: toSafeId(catForm.slug || catForm.name),
      });
      await onRefreshData();
      setEditingCatId(null);
      setCatForm({
        name: '',
        slug: '',
        description: '',
        origin: '',
        temperament: '',
        coatType: '',
        sizeClass: 'Small',
        sortOrder: categories.length + 1,
      });
      showSuccess(editingCatId ? 'Breed category updated.' : 'Breed category created.');
    } catch (err) {
      showError(err);
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteCategory = async (cat: BreedCategory) => {
    const linkedPuppies = puppies.filter((p) => p.breedId === cat.id);
    if (linkedPuppies.length > 0) {
      showError(
        new Error(
          `Cannot delete "${cat.name}" while ${linkedPuppies.length} puppy listing(s) reference this breed. Reassign or remove them first.`,
        ),
      );
      setConfirmDeleteCatId(null);
      return;
    }
    setBusyAction(true);
    setNotice(null);
    try {
      await deleteCategory(cat.id);
      setConfirmDeleteCatId(null);
      await onRefreshData();
      showSuccess('Breed category deleted.');
    } catch (err) {
      showError(err);
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveOption = async (e: FormEvent) => {
    e.preventDefault();
    setBusyAction(true);
    setNotice(null);
    try {
      await saveAdoptionOption(editingOptionId, optionForm);
      await onRefreshData();
      setEditingOptionId(null);
      setOptionForm({
        title: '',
        subtitle: '',
        priceAddOnUsd: 0,
        sortOrder: adoptionOptions.length + 1,
      });
      showSuccess(editingOptionId ? 'Adoption option updated.' : 'Adoption option added.');
    } catch (err) {
      showError(err);
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteOption = async (id: string) => {
    setBusyAction(true);
    setNotice(null);
    try {
      await deleteAdoptionOption(id);
      setConfirmDeleteOptId(null);
      await onRefreshData();
      showSuccess('Adoption option deleted.');
    } catch (err) {
      showError(err);
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setBusyAction(true);
    setNotice(null);
    try {
      await saveStoreSettings(settingsForm);
      await onRefreshData();
      showSuccess('WhatsApp number and storefront settings saved.');
    } catch (err) {
      showError(err);
    } finally {
      setBusyAction(false);
    }
  };

  const handleSeedStarter = async () => {
    setBusyAction(true);
    setNotice(null);
    try {
      await seedStarterCatalogToFirestore();
      await onRefreshData();
      showSuccess(
        'Published 6 breeds, 6 puppies, 4 adoption options, and store settings to live Firestore.',
      );
    } catch (err) {
      showError(err);
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setBusyAction(true);
    setNotice(null);
    try {
      await addAdminUser(newAdminUid, newAdminEmail);
      setNewAdminUid('');
      setNewAdminEmail('');
      await onRefreshData();
      showSuccess('Administrator added.');
    } catch (err) {
      showError(err);
    } finally {
      setBusyAction(false);
    }
  };

  const handleRemoveAdmin = async (uid: string) => {
    setBusyAction(true);
    setNotice(null);
    try {
      await removeAdminUser(uid);
      await onRefreshData();
      showSuccess('Administrator removed.');
    } catch (err) {
      showError(err);
    } finally {
      setBusyAction(false);
    }
  };

  // Auth loading state
  if (!authReady || adminCheckLoading) {
    return (
      <div className="min-h-screen bg-[#f6f5f1] flex items-center justify-center p-6">
        <div className="bg-white border border-[#e3e0d8] rounded-xl px-8 py-6 text-sm text-[#525b55]">
          Verifying kennel administrator session...
        </div>
      </div>
    );
  }

  // Signed-out gate
  if (!user) {
    return (
      <div className="min-h-screen bg-[#f6f5f1] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#e3e0d8] rounded-xl p-8">
          <div className="flex items-center gap-2.5 mb-3">
            <img
              src="/src/assets/images/briarwood_kennels_logo_1797457474571.jpg"
              alt=""
              aria-hidden="true"
              className="w-8 h-8 object-contain mix-blend-multiply shrink-0"
            />
            <span className="text-xs font-medium text-[#14532d]">
              Paw Kennel Administration
            </span>
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#161b18] mb-2">
            Sign in to /kingadmin
          </h1>
          <p className="text-sm text-[#525b55] leading-relaxed mb-6">
            Manage puppies, upload photos, organize breed categories, configure adoption options, and update your WhatsApp concierge number.
          </p>

          {notice && (
            <div className="mb-4 p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
              {notice.text}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="w-full px-5 py-3 text-sm font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] transition-colors whitespace-nowrap"
            >
              Continue with Google Admin Account
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-[#2c342f] bg-[#faf9f6] border border-[#d6d2c8] rounded-lg hover:border-[#161b18] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Return to Public Storefront</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Signed-in but not authorized admin
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#f6f5f1] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#e3e0d8] rounded-xl p-8">
          <div className="text-xs font-medium text-[#92400e] mb-2">
            Restricted Console
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#161b18] mb-2">
            Administrator access required
          </h1>
          <p className="text-sm text-[#525b55] leading-relaxed mb-4">
            You are currently signed in as{' '}
            <span className="font-semibold text-[#161b18]">{user.email}</span>, which is not listed as an authorized kennel administrator.
          </p>
          <p className="text-xs text-[#69726c] mb-6">
            Owner account: <span className="font-mono-tabular">{OWNER_ADMIN_EMAIL}</span>. Ask the primary owner to add your UID (<span className="font-mono-tabular">{user.uid}</span>) in Admin Access.
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSignOut}
              className="flex-1 px-4 py-2.5 text-xs font-semibold text-white bg-[#161b18] rounded-lg hover:bg-[#2c342f] transition-colors whitespace-nowrap"
            >
              Sign Out
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="flex-1 px-4 py-2.5 text-xs font-semibold text-[#161b18] bg-[#faf9f6] border border-[#d6d2c8] rounded-lg hover:border-[#161b18] transition-colors whitespace-nowrap"
            >
              Back to Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navGroups: Array<{
    group: string;
    items: Array<{ id: AdminTab; label: string; count?: number; icon: typeof Layers }>;
  }> = [
    {
      group: 'Kennel Catalog',
      items: [
        { id: 'overview', label: 'Overview', icon: Database },
        { id: 'puppies', label: 'Puppies', count: puppies.length, icon: Layers },
        {
          id: 'categories',
          label: 'Breed Categories',
          count: categories.length,
          icon: SlidersHorizontal,
        },
        {
          id: 'options',
          label: 'Adoption Options',
          count: adoptionOptions.length,
          icon: Check,
        },
      ],
    },
    {
      group: 'Media & Concierge',
      items: [
        {
          id: 'media',
          label: 'Media Library',
          count: uploadedMedia.length + STUDIO_GALLERY_IMAGES.length,
          icon: ImageIcon,
        },
        { id: 'whatsapp', label: 'WhatsApp & Store', icon: MessageCircle },
      ],
    },
    {
      group: 'Governance',
      items: [{ id: 'admins', label: 'Admin Access', count: admins.length + 1, icon: Users }],
    },
  ];

  const filterTerm = sidebarFilter.trim().toLowerCase();
  const visibleNavGroups = navGroups
    .map((g) => ({
      ...g,
      items: filterTerm
        ? g.items.filter((it) => it.label.toLowerCase().includes(filterTerm))
        : g.items,
    }))
    .filter((g) => g.items.length > 0);

  const availableCount = puppies.filter((p) => p.status === 'Available').length;
  const previewSettings: StoreSettings = {
    id: 'store',
    ...settingsForm,
  };
  const testWhatsAppUrl = buildWhatsAppLink({
    settings: previewSettings,
    puppy: puppies[0] || null,
    selectedOption: adoptionOptions[0] || null,
  });

  const handleSelectNav = (id: AdminTab) => {
    setActiveTab(id);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = (isMobileDrawer: boolean) => {
    const compact = !isMobileDrawer && sidebarCollapsed;
    return (
      <div className="flex flex-col h-full">
        <div className="px-4 h-16 border-b border-[#e3e0d8] flex items-center justify-between gap-2 shrink-0">
          {!compact && (
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-2 font-display text-lg font-semibold text-[#161b18] whitespace-nowrap truncate"
            >
              <img
                src="/src/assets/images/briarwood_kennels_logo_1797457474571.jpg"
                alt=""
                aria-hidden="true"
                className="w-7 h-7 object-contain mix-blend-multiply shrink-0"
              />
              <span className="truncate">{settings.storeName}</span>
            </button>
          )}
          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="p-2 text-[#525b55] hover:text-[#161b18] rounded-lg hover:bg-[#f4f2ec]"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
              title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-2 text-[#525b55] hover:text-[#161b18] rounded-lg hover:bg-[#f4f2ec] mx-auto lg:mx-0"
            >
              {compact ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {!compact && (
          <div className="px-3 pt-3">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[#69726c] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={sidebarFilter}
                onChange={(e) => setSidebarFilter(e.target.value)}
                placeholder="Jump to section..."
                aria-label="Filter admin sections"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#faf9f6] border border-[#e3e0d8] rounded-lg focus:outline-none focus:border-[#14532d]"
              />
            </div>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto p-3 space-y-5" aria-label="Admin sections">
          {visibleNavGroups.map((group) => (
            <div key={group.group}>
              {!compact && (
                <div className="px-2.5 pb-1.5 text-[11px] font-semibold text-[#69726c]">
                  {group.group}
                </div>
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectNav(item.id)}
                      title={compact ? item.label : undefined}
                      aria-label={item.label}
                      className={`w-full flex items-center ${
                        compact ? 'justify-center px-2' : 'justify-between px-3'
                      } py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#14532d] text-white'
                          : 'text-[#4d5650] hover:bg-[#f4f2ec] hover:text-[#161b18]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        {!compact && <span className="truncate">{item.label}</span>}
                      </span>
                      {!compact && typeof item.count === 'number' && (
                        <span
                          className={`font-mono-tabular text-[11px] ml-2 ${
                            active ? 'text-white/85' : 'text-[#69726c]'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-[#e3e0d8] shrink-0 space-y-2">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            title={compact ? 'View Storefront' : undefined}
            className={`w-full inline-flex items-center ${
              compact ? 'justify-center px-2' : 'justify-start px-3'
            } gap-2 py-2 text-xs font-medium text-[#161b18] bg-[#faf9f6] border border-[#e3e0d8] rounded-lg hover:border-[#14532d] transition-colors whitespace-nowrap`}
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {!compact && <span>View Storefront</span>}
          </button>

          {!compact && (
            <div className="px-2 pt-1 text-xs">
              <div className="text-[11px] text-[#69726c]">Signed in as</div>
              <div className="font-medium text-[#161b18] truncate">{user.email}</div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#f6f5f1] text-[#161b18] flex">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col bg-white border-r border-[#e3e0d8] shrink-0 sticky top-0 h-screen transition-all duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-[#161b18]/50 backdrop-blur-xs flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="w-72 max-w-[85vw] bg-white h-full border-r border-[#e3e0d8] shadow-xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#e3e0d8] px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden p-2 text-[#161b18] border border-[#e3e0d8] rounded-lg hover:bg-[#f4f2ec]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs text-[#525b55] flex items-center gap-2 truncate">
              <span>{settings.storeName}</span>
              <span aria-hidden="true">/</span>
              <span>kingadmin</span>
              <span aria-hidden="true">/</span>
              <span className="font-semibold text-[#161b18] capitalize">{activeTab}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#161b18] bg-[#faf9f6] border border-[#d6d2c8] rounded-lg hover:border-[#161b18] transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>View Storefront</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#525b55] hover:text-[#161b18] rounded-lg hover:bg-[#f4f2ec] transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        <main className="p-6 max-w-6xl w-full mx-auto space-y-6">
          {notice && (
            <div
              role="status"
              className={`px-4 py-3 rounded-lg border text-xs flex items-center justify-between gap-4 ${
                notice.type === 'success'
                  ? 'bg-[#f3f7f4] border-[#b7d6c0] text-[#14532d]'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Dismiss message"
                className="p-1 hover:opacity-70"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {!hasLiveData && (
            <div className="bg-white border border-[#e3e0d8] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#161b18]">
                  Your Live Storefront Catalog is Empty
                </h2>
                <p className="text-sm text-[#525b55] mt-1 max-w-2xl">
                  Add your own breeds and puppies manually, or import our 6-puppy starter showcase directly into your live database so you can edit, replace photos, or delete any item.
                </p>
              </div>
              <button
                type="button"
                disabled={busyAction}
                onClick={handleSeedStarter}
                className="px-5 py-3 text-xs font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {busyAction ? 'Importing...' : 'Import 6 Showcase Puppies & Breeds'}
              </button>
            </div>
          )}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#e3e0d8] rounded-xl p-5">
                  <div className="text-xs text-[#69726c]">Total Puppies</div>
                  <div className="font-mono-tabular text-2xl font-semibold text-[#161b18] mt-1">
                    {puppies.length}
                  </div>
                </div>
                <div className="bg-white border border-[#e3e0d8] rounded-xl p-5">
                  <div className="text-xs text-[#69726c]">Available Now</div>
                  <div className="font-mono-tabular text-2xl font-semibold text-[#14532d] mt-1">
                    {availableCount}
                  </div>
                </div>
                <div className="bg-white border border-[#e3e0d8] rounded-xl p-5">
                  <div className="text-xs text-[#69726c]">Breed Categories</div>
                  <div className="font-mono-tabular text-2xl font-semibold text-[#161b18] mt-1">
                    {categories.length}
                  </div>
                </div>
                <div className="bg-white border border-[#e3e0d8] rounded-xl p-5">
                  <div className="text-xs text-[#69726c]">WhatsApp Number</div>
                  <div className="font-mono-tabular text-base font-semibold text-[#161b18] mt-2 truncate">
                    {settings.whatsappNumber}
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#e3e0d8] rounded-xl p-6">
                <h2 className="font-display text-lg font-semibold text-[#161b18] mb-4">
                  Quick Management Actions
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('puppies');
                      openNewPuppyModal();
                    }}
                    className="text-left p-4 border border-[#e3e0d8] rounded-lg hover:border-[#14532d] transition-colors"
                  >
                    <Plus className="w-4 h-4 text-[#14532d] mb-2" aria-hidden="true" />
                    <div className="text-sm font-semibold text-[#161b18]">Add a Puppy</div>
                    <div className="text-xs text-[#525b55] mt-0.5">
                      Upload photos, set price, and publish to storefront.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('categories')}
                    className="text-left p-4 border border-[#e3e0d8] rounded-lg hover:border-[#14532d] transition-colors"
                  >
                    <SlidersHorizontal className="w-4 h-4 text-[#14532d] mb-2" aria-hidden="true" />
                    <div className="text-sm font-semibold text-[#161b18]">Manage Breeds</div>
                    <div className="text-xs text-[#525b55] mt-0.5">
                      Add breed categories, origins, and temperaments.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('whatsapp')}
                    className="text-left p-4 border border-[#e3e0d8] rounded-lg hover:border-[#14532d] transition-colors"
                  >
                    <Settings className="w-4 h-4 text-[#14532d] mb-2" aria-hidden="true" />
                    <div className="text-sm font-semibold text-[#161b18]">Update WhatsApp Number</div>
                    <div className="text-xs text-[#525b55] mt-0.5">
                      Configure the live WhatsApp handoff number & greeting.
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PUPPIES TAB */}
          {activeTab === 'puppies' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative w-64">
                    <Search
                      className="w-4 h-4 text-[#69726c] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={puppySearch}
                      onChange={(e) => setPuppySearch(e.target.value)}
                      placeholder="Filter puppies..."
                      className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                    />
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-[#eae7df] rounded-lg">
                    {(['all', 'Available', 'Reserved', 'Adopted'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setPuppyStatusFilter(st)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          puppyStatusFilter === st
                            ? 'bg-white text-[#161b18]'
                            : 'text-[#525b55] hover:text-[#161b18]'
                        }`}
                      >
                        {st === 'all' ? 'All' : st}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={openNewPuppyModal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Add Puppy</span>
                </button>
              </div>

              <div className="bg-white border border-[#e3e0d8] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#faf9f6] border-b border-[#e3e0d8] text-[#525b55]">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Puppy</th>
                        <th className="py-3 px-4 font-semibold">Breed</th>
                        <th className="py-3 px-4 font-semibold text-right">Age</th>
                        <th className="py-3 px-4 font-semibold text-right">Weight</th>
                        <th className="py-3 px-4 font-semibold text-right">Price</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-4 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ece9e1]">
                      {filteredPuppies.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-[#525b55]">
                            No puppies in database yet. Click &ldquo;Add Puppy&rdquo; or import the starter showcase above.
                          </td>
                        </tr>
                      ) : (
                        filteredPuppies.map((pup) => (
                          <tr key={pup.id} className="hover:bg-[#faf9f6]/80 transition-colors">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <div className="w-11 h-9 rounded-md overflow-hidden border border-[#e3e0d8] bg-[#f2efe8] shrink-0">
                                  <SafeImage
                                    src={pup.imageUrl}
                                    alt={pup.name}
                                    titleFallback={pup.name}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div>
                                  <div className="font-semibold text-[#161b18]">{pup.name}</div>
                                  <div className="text-[11px] text-[#69726c]">
                                    {pup.gender} · {pup.color}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-[#2c342f]">{pup.breedName}</td>
                            <td className="py-3 px-4 text-right font-mono-tabular">
                              {pup.ageWeeks}w
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular">
                              {pup.weightLbs} lbs
                            </td>
                            <td className="py-3 px-4 text-right font-mono-tabular font-semibold">
                              {formatCurrency(pup.priceUsd)}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`font-medium ${
                                  pup.status === 'Available'
                                    ? 'text-[#14532d]'
                                    : pup.status === 'Reserved'
                                      ? 'text-[#92400e]'
                                      : 'text-[#69726c]'
                                }`}
                              >
                                {pup.status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              {confirmDeletePuppyId === pup.id ? (
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={busyAction}
                                    onClick={() => handleDeletePuppy(pup.id)}
                                    className="px-2.5 py-1 text-[11px] font-semibold text-white bg-red-700 rounded hover:bg-red-800 whitespace-nowrap"
                                  >
                                    Confirm Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeletePuppyId(null)}
                                    className="px-2 py-1 text-[11px] text-[#525b55] hover:text-[#161b18]"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditPuppyModal(pup)}
                                    aria-label={`Edit ${pup.name}`}
                                    className="p-1.5 text-[#525b55] hover:text-[#161b18] rounded hover:bg-[#f0ede5]"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeletePuppyId(pup.id)}
                                    aria-label={`Delete ${pup.name}`}
                                    className="p-1.5 text-[#525b55] hover:text-red-700 rounded hover:bg-red-50"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* BREED CATEGORIES TAB */}
          {activeTab === 'categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSaveCategory}
                className="lg:col-span-5 bg-white border border-[#e3e0d8] rounded-xl p-6 space-y-4 self-start"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-semibold text-[#161b18]">
                    {editingCatId ? 'Edit Breed Category' : 'Add Breed Category'}
                  </h2>
                  {editingCatId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(null);
                        setCatForm({
                          name: '',
                          slug: '',
                          description: '',
                          origin: '',
                          temperament: '',
                          coatType: '',
                          sizeClass: 'Small',
                          sortOrder: categories.length + 1,
                        });
                      }}
                      className="text-xs text-[#525b55] hover:text-[#161b18]"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Breed Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={LIMITS.categoryName.min}
                    maxLength={LIMITS.categoryName.max}
                    value={catForm.name}
                    onChange={(e) =>
                      setCatForm((p) => ({
                        ...p,
                        name: e.target.value,
                        slug: editingCatId ? p.slug : toSafeId(e.target.value),
                      }))
                    }
                    placeholder="e.g. Cavalier King Charles"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#2c342f] mb-1">
                      URL Slug
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.categorySlug.max}
                      value={catForm.slug}
                      onChange={(e) =>
                        setCatForm((p) => ({ ...p, slug: toSafeId(e.target.value) }))
                      }
                      className="w-full px-3 py-2 text-xs font-mono-tabular bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#2c342f] mb-1">
                      Size Class
                    </label>
                    <select
                      value={catForm.sizeClass}
                      onChange={(e) =>
                        setCatForm((p) => ({ ...p, sizeClass: e.target.value as SizeClass }))
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                    >
                      {SIZE_CLASSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#2c342f] mb-1">
                      Origin
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.origin.max}
                      value={catForm.origin}
                      onChange={(e) => setCatForm((p) => ({ ...p, origin: e.target.value }))}
                      placeholder="e.g. United Kingdom"
                      className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#2c342f] mb-1">
                      Sort Order
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={catForm.sortOrder}
                      onChange={(e) =>
                        setCatForm((p) => ({ ...p, sortOrder: Number(e.target.value) }))
                      }
                      className="w-full px-3 py-2 text-xs font-mono-tabular bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Temperament
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.temperament.max}
                    value={catForm.temperament}
                    onChange={(e) =>
                      setCatForm((p) => ({ ...p, temperament: e.target.value }))
                    }
                    placeholder="e.g. Gentle, social, adaptable"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Coat Type
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.coatType.max}
                    value={catForm.coatType}
                    onChange={(e) => setCatForm((p) => ({ ...p, coatType: e.target.value }))}
                    placeholder="e.g. Silky medium-length coat"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    required
                    minLength={LIMITS.categoryDescription.min}
                    maxLength={LIMITS.categoryDescription.max}
                    value={catForm.description}
                    onChange={(e) =>
                      setCatForm((p) => ({ ...p, description: e.target.value }))
                    }
                    placeholder="Brief editorial summary of this breed program..."
                    className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busyAction}
                  className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {editingCatId ? 'Save Breed Changes' : 'Create Breed Category'}
                </button>
              </form>

              <div className="lg:col-span-7 bg-white border border-[#e3e0d8] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#e3e0d8] flex items-center justify-between">
                  <h2 className="font-display text-lg font-semibold text-[#161b18]">
                    Active Breed Categories
                  </h2>
                  <span className="font-mono-tabular text-xs text-[#69726c]">
                    {categories.length} total
                  </span>
                </div>
                <div className="divide-y divide-[#ece9e1]">
                  {categories.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#525b55]">
                      No breed categories yet. Create your first breed category on the left.
                    </div>
                  ) : (
                    categories.map((cat) => (
                      <div
                        key={cat.id}
                        className="p-4 flex items-start justify-between gap-4 hover:bg-[#faf9f6]/60"
                      >
                        <div>
                          <div className="flex items-center gap-2 text-xs text-[#69726c]">
                            <span className="font-mono-tabular">#{cat.sortOrder}</span>
                            <span aria-hidden="true">·</span>
                            <span>{cat.sizeClass}</span>
                            <span aria-hidden="true">·</span>
                            <span>{cat.origin}</span>
                          </div>
                          <div className="text-sm font-semibold text-[#161b18] mt-0.5">
                            {cat.name}
                          </div>
                          <p className="text-xs text-[#525b55] mt-1">{cat.description}</p>
                        </div>

                        <div className="shrink-0">
                          {confirmDeleteCatId === cat.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(cat)}
                                className="px-2.5 py-1 text-[11px] font-semibold text-white bg-red-700 rounded hover:bg-red-800 whitespace-nowrap"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCatId(null)}
                                className="px-2 py-1 text-[11px] text-[#525b55]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCatId(cat.id);
                                  setCatForm({
                                    name: cat.name,
                                    slug: cat.slug,
                                    description: cat.description,
                                    origin: cat.origin,
                                    temperament: cat.temperament,
                                    coatType: cat.coatType,
                                    sizeClass: cat.sizeClass,
                                    sortOrder: cat.sortOrder,
                                  });
                                }}
                                aria-label={`Edit ${cat.name}`}
                                className="p-1.5 text-[#525b55] hover:text-[#161b18] rounded hover:bg-[#f0ede5]"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCatId(cat.id)}
                                aria-label={`Delete ${cat.name}`}
                                className="p-1.5 text-[#525b55] hover:text-red-700 rounded hover:bg-red-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ADOPTION OPTIONS TAB */}
          {activeTab === 'options' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSaveOption}
                className="lg:col-span-5 bg-white border border-[#e3e0d8] rounded-xl p-6 space-y-4 self-start"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-semibold text-[#161b18]">
                    {editingOptionId ? 'Edit Adoption Option' : 'Add Adoption Option'}
                  </h2>
                  {editingOptionId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingOptionId(null);
                        setOptionForm({
                          title: '',
                          subtitle: '',
                          priceAddOnUsd: 0,
                          sortOrder: adoptionOptions.length + 1,
                        });
                      }}
                      className="text-xs text-[#525b55]"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Option Title
                  </label>
                  <input
                    type="text"
                    required
                    minLength={LIMITS.optionTitle.min}
                    maxLength={LIMITS.optionTitle.max}
                    value={optionForm.title}
                    onChange={(e) =>
                      setOptionForm((p) => ({ ...p, title: e.target.value }))
                    }
                    placeholder="e.g. In-Cabin Flight Nanny"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Option Subtitle
                  </label>
                  <input
                    type="text"
                    required
                    minLength={LIMITS.optionSubtitle.min}
                    maxLength={LIMITS.optionSubtitle.max}
                    value={optionForm.subtitle}
                    onChange={(e) =>
                      setOptionForm((p) => ({ ...p, subtitle: e.target.value }))
                    }
                    placeholder="e.g. Accompanied in-cabin delivery to your airport."
                    className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#2c342f] mb-1">
                      Add-On Price (USD)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={optionForm.priceAddOnUsd}
                      onChange={(e) =>
                        setOptionForm((p) => ({
                          ...p,
                          priceAddOnUsd: Number(e.target.value),
                        }))
                      }
                      className="w-full px-3 py-2 text-xs font-mono-tabular bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#2c342f] mb-1">
                      Sort Order
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={optionForm.sortOrder}
                      onChange={(e) =>
                        setOptionForm((p) => ({
                          ...p,
                          sortOrder: Number(e.target.value),
                        }))
                      }
                      className="w-full px-3 py-2 text-xs font-mono-tabular bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busyAction}
                  className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {editingOptionId ? 'Update Option' : 'Create Adoption Option'}
                </button>
              </form>

              <div className="lg:col-span-7 bg-white border border-[#e3e0d8] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#e3e0d8]">
                  <h2 className="font-display text-lg font-semibold text-[#161b18]">
                    Selectable Storefront & WhatsApp Options
                  </h2>
                  <p className="text-xs text-[#525b55] mt-0.5">
                    Buyers select one of these options on the storefront, and the chosen package is automatically included in their WhatsApp message.
                  </p>
                </div>
                <div className="divide-y divide-[#ece9e1]">
                  {adoptionOptions.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#525b55]">
                      No adoption options created yet. Add one on the left.
                    </div>
                  ) : (
                    adoptionOptions.map((opt) => (
                      <div
                        key={opt.id}
                        className="p-4 flex items-center justify-between gap-4 hover:bg-[#faf9f6]/60"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#161b18]">
                            {opt.title}
                          </div>
                          <div className="text-xs text-[#525b55] mt-0.5">{opt.subtitle}</div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono-tabular text-xs font-semibold text-[#161b18]">
                            {opt.priceAddOnUsd > 0
                              ? `+${formatCurrency(opt.priceAddOnUsd)}`
                              : 'Included'}
                          </span>
                          {confirmDeleteOptId === opt.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleDeleteOption(opt.id)}
                                className="px-2 py-1 text-[11px] font-semibold text-white bg-red-700 rounded"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteOptId(null)}
                                className="text-[11px] text-[#525b55]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingOptionId(opt.id);
                                  setOptionForm({
                                    title: opt.title,
                                    subtitle: opt.subtitle,
                                    priceAddOnUsd: opt.priceAddOnUsd,
                                    sortOrder: opt.sortOrder,
                                  });
                                }}
                                aria-label={`Edit ${opt.title}`}
                                className="p-1.5 text-[#525b55] hover:text-[#161b18] rounded hover:bg-[#f0ede5]"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteOptId(opt.id)}
                                aria-label={`Delete ${opt.title}`}
                                className="p-1.5 text-[#525b55] hover:text-red-700 rounded hover:bg-red-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* MEDIA LIBRARY TAB */}
          {activeTab === 'media' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#e3e0d8] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#161b18]">
                    Puppy Media Library
                  </h2>
                  <p className="text-xs text-[#525b55] mt-1">
                    Upload photos from your computer and copy URLs for any puppy profile, or pick from the built-in studio portraits.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] cursor-pointer transition-colors whitespace-nowrap shrink-0">
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>{uploadingLibrary ? 'Uploading...' : 'Upload Photos'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={handleMediaLibraryUpload}
                    disabled={uploadingLibrary}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="bg-white border border-[#e3e0d8] rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#161b18]">
                    Uploaded Photos ({uploadedMedia.length})
                  </h3>
                </div>
                {uploadedMedia.length === 0 ? (
                  <p className="text-xs text-[#525b55]">
                    No custom uploads yet. Upload JPEG, PNG, or WebP images above.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                    {uploadedMedia.map((item) => (
                      <div
                        key={item.filename}
                        className="border border-[#e3e0d8] rounded-lg overflow-hidden bg-[#faf9f6]"
                      >
                        <div className="aspect-[4/3] bg-[#f2efe8]">
                          <SafeImage
                            src={item.url}
                            alt={item.filename}
                            titleFallback={item.filename}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-2.5 flex items-center justify-between gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() => handleCopyMediaUrl(item.url)}
                            className="inline-flex items-center gap-1 font-medium text-[#14532d] hover:underline"
                          >
                            {copiedUrl === item.url ? (
                              <>
                                <Check className="w-3 h-3" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy URL</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMediaFile(item.filename)}
                            aria-label={`Delete ${item.filename}`}
                            className="p-1 text-[#525b55] hover:text-red-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-[#e3e0d8] rounded-xl p-6 space-y-4">
                <h3 className="text-sm font-semibold text-[#161b18]">
                  Studio Portraits ({STUDIO_GALLERY_IMAGES.length})
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
                  {STUDIO_GALLERY_IMAGES.map((item) => (
                    <div
                      key={item.url}
                      className="border border-[#e3e0d8] rounded-lg overflow-hidden bg-[#faf9f6]"
                    >
                      <div className="aspect-[4/3] bg-[#f2efe8]">
                        <img
                          src={item.url}
                          alt={item.label}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-2 text-[11px]">
                        <div className="truncate font-medium text-[#161b18] mb-1">
                          {item.label}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyMediaUrl(item.url)}
                          className="inline-flex items-center gap-1 text-[#14532d] hover:underline"
                        >
                          {copiedUrl === item.url ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy URL</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* WHATSAPP & STORE TAB */}
          {activeTab === 'whatsapp' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSaveSettings}
                className="lg:col-span-7 bg-white border border-[#e3e0d8] rounded-xl p-6 space-y-4"
              >
                <h2 className="font-display text-xl font-semibold text-[#161b18]">
                  WhatsApp Concierge & Storefront Settings
                </h2>

                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    WhatsApp Phone Number (Include Country Code)
                  </label>
                  <input
                    type="text"
                    required
                    minLength={LIMITS.whatsappNumber.min}
                    maxLength={LIMITS.whatsappNumber.max}
                    value={settingsForm.whatsappNumber}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, whatsappNumber: e.target.value }))
                    }
                    placeholder="e.g. +14155550194 or +447700900123"
                    className="w-full px-3 py-2.5 text-sm font-mono-tabular bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                  />
                  <p className="text-[11px] text-[#69726c] mt-1">
                    Used directly in every storefront &ldquo;WhatsApp&rdquo; button (`https://wa.me/...`).
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Default WhatsApp Greeting Prefix
                  </label>
                  <textarea
                    rows={2}
                    required
                    maxLength={LIMITS.whatsappGreeting.max}
                    value={settingsForm.whatsappGreeting}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, whatsappGreeting: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#2c342f] mb-1">
                      Kennel / Brand Name
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.storeName.max}
                      value={settingsForm.storeName}
                      onChange={(e) =>
                        setSettingsForm((p) => ({ ...p, storeName: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#2c342f] mb-1">
                      Kennel City / Region
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.kennelCity.max}
                      value={settingsForm.kennelCity}
                      onChange={(e) =>
                        setSettingsForm((p) => ({ ...p, kennelCity: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Storefront Hero Tagline
                  </label>
                  <textarea
                    rows={2}
                    required
                    maxLength={LIMITS.tagline.max}
                    value={settingsForm.tagline}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, tagline: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busyAction}
                  className="px-5 py-2.5 text-xs font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  Save WhatsApp & Store Settings
                </button>
              </form>

              <div className="lg:col-span-5 bg-white border border-[#e3e0d8] rounded-xl p-6 space-y-4 self-start">
                <h3 className="font-display text-lg font-semibold text-[#161b18]">
                  Live WhatsApp Handoff Preview
                </h3>
                <p className="text-xs text-[#525b55] leading-relaxed">
                  When a visitor selects a puppy and an adoption option, clicking WhatsApp opens this exact pre-populated chat link:
                </p>
                <div className="p-3 bg-[#faf9f6] border border-[#e3e0d8] rounded-lg text-[11px] font-mono-tabular break-all text-[#2c342f] max-h-40 overflow-y-auto">
                  {testWhatsAppUrl}
                </div>
                <a
                  href={testWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Test Live WhatsApp Link</span>
                </a>
              </div>
            </div>
          )}

          {/* ADMINS TAB */}
          {activeTab === 'admins' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleAddAdmin}
                className="lg:col-span-5 bg-white border border-[#e3e0d8] rounded-xl p-6 space-y-4 self-start"
              >
                <h2 className="font-display text-lg font-semibold text-[#161b18]">
                  Authorize Additional Admin
                </h2>
                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Firebase User UID
                  </label>
                  <input
                    type="text"
                    required
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    placeholder="Paste Firebase Auth UID"
                    className="w-full px-3 py-2 text-xs font-mono-tabular bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Google Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="colleague@example.com"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] transition-colors disabled:opacity-50"
                >
                  Grant /kingadmin Access
                </button>
              </form>

              <div className="lg:col-span-7 bg-white border border-[#e3e0d8] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#e3e0d8] flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#14532d]" aria-hidden="true" />
                  <h2 className="font-display text-lg font-semibold text-[#161b18]">
                    Authorized Administrators
                  </h2>
                </div>
                <div className="divide-y divide-[#ece9e1]">
                  <div className="p-4 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-[#161b18]">
                        {OWNER_ADMIN_EMAIL}
                      </div>
                      <div className="text-xs text-[#69726c]">Primary Kennel Owner</div>
                    </div>
                    <span className="text-xs font-medium text-[#14532d]">Owner</span>
                  </div>
                  {admins.map((adm) => (
                    <div key={adm.id} className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-medium text-[#161b18]">{adm.email}</div>
                        <div className="text-[11px] font-mono-tabular text-[#69726c]">
                          UID: {adm.id}
                        </div>
                      </div>
                      {adm.id !== user.uid && (
                        <button
                          type="button"
                          onClick={() => handleRemoveAdmin(adm.id)}
                          className="p-1.5 text-[#525b55] hover:text-red-700 rounded hover:bg-red-50"
                          aria-label={`Remove ${adm.email}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ADD / EDIT PUPPY MODAL */}
      {puppyModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#161b18]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-puppy-modal-title"
        >
          <form
            onSubmit={handleSavePuppy}
            className="bg-white border border-[#e3e0d8] rounded-xl max-w-3xl w-full overflow-hidden my-auto shadow-xl"
          >
            <div className="px-6 py-4 border-b border-[#e3e0d8] flex items-center justify-between">
              <h2
                id="admin-puppy-modal-title"
                className="font-display text-xl font-semibold text-[#161b18]"
              >
                {editingPuppyId ? `Edit ${puppyForm.name}` : 'Add New Puppy'}
              </h2>
              <button
                type="button"
                onClick={() => setPuppyModalOpen(false)}
                className="p-1.5 text-[#525b55] hover:text-[#161b18] rounded-lg"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Puppy Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={LIMITS.puppyName.min}
                    maxLength={LIMITS.puppyName.max}
                    value={puppyForm.name}
                    onChange={(e) => setPuppyForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Winston"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Breed Category
                  </label>
                  <select
                    required
                    value={puppyForm.breedId}
                    onChange={(e) => setPuppyForm((p) => ({ ...p, breedId: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Age (Weeks)
                  </label>
                  <input
                    type="number"
                    min={4}
                    max={52}
                    required
                    value={puppyForm.ageWeeks}
                    onChange={(e) =>
                      setPuppyForm((p) => ({ ...p, ageWeeks: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-xs font-mono-tabular bg-white border border-[#d6d2c8] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Gender
                  </label>
                  <select
                    value={puppyForm.gender}
                    onChange={(e) =>
                      setPuppyForm((p) => ({ ...p, gender: e.target.value as PuppyGender }))
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg"
                  >
                    {PUPPY_GENDERS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Weight (lbs)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0.5}
                    max={120}
                    required
                    value={puppyForm.weightLbs}
                    onChange={(e) =>
                      setPuppyForm((p) => ({ ...p, weightLbs: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-xs font-mono-tabular bg-white border border-[#d6d2c8] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Price (USD)
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={50000}
                    required
                    value={puppyForm.priceUsd}
                    onChange={(e) =>
                      setPuppyForm((p) => ({ ...p, priceUsd: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-xs font-mono-tabular bg-white border border-[#d6d2c8] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Coat Color
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.color.max}
                    value={puppyForm.color}
                    onChange={(e) => setPuppyForm((p) => ({ ...p, color: e.target.value }))}
                    placeholder="e.g. English Cream"
                    className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Pedigree Registry
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.pedigreeRegistry.max}
                    value={puppyForm.pedigreeRegistry}
                    onChange={(e) =>
                      setPuppyForm((p) => ({ ...p, pedigreeRegistry: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2c342f] mb-1">
                    Availability Status
                  </label>
                  <select
                    value={puppyForm.status}
                    onChange={(e) =>
                      setPuppyForm((p) => ({ ...p, status: e.target.value as PuppyStatus }))
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg"
                  >
                    {PUPPY_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 text-xs text-[#2c342f]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={puppyForm.featured}
                    onChange={(e) =>
                      setPuppyForm((p) => ({ ...p, featured: e.target.checked }))
                    }
                    className="accent-[#14532d]"
                  />
                  <span>Featured on Hero</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={puppyForm.vaccinated}
                    onChange={(e) =>
                      setPuppyForm((p) => ({ ...p, vaccinated: e.target.checked }))
                    }
                    className="accent-[#14532d]"
                  />
                  <span>Vaccinated</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={puppyForm.microchipped}
                    onChange={(e) =>
                      setPuppyForm((p) => ({ ...p, microchipped: e.target.checked }))
                    }
                    className="accent-[#14532d]"
                  />
                  <span>Microchipped</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2c342f] mb-1">
                  Puppy Bio & Temperament Description
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={LIMITS.puppyDescription.min}
                  maxLength={LIMITS.puppyDescription.max}
                  value={puppyForm.description}
                  onChange={(e) =>
                    setPuppyForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="Describe temperament, socialization, and parents..."
                  className="w-full px-3 py-2 text-xs bg-white border border-[#d6d2c8] rounded-lg focus:outline-none focus:border-[#14532d]"
                />
              </div>

              {/* Primary Image Upload & Studio Selector */}
              <div className="border-t border-[#e3e0d8] pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="text-xs font-semibold text-[#161b18]">
                    Primary Puppy Image
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#14532d] bg-[#f3f7f4] border border-[#b7d6c0] rounded-lg cursor-pointer hover:bg-[#e5efe8] transition-colors">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{uploadingMain ? 'Uploading...' : 'Upload Photo from Device'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleMainImageUpload}
                      disabled={uploadingMain}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-4 aspect-[4/3] rounded-lg overflow-hidden border border-[#e3e0d8] bg-[#f2efe8]">
                    <SafeImage
                      src={puppyForm.imageUrl}
                      alt="Primary preview"
                      titleFallback={puppyForm.name || 'Preview'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="sm:col-span-8 space-y-2.5">
                    <input
                      type="text"
                      required
                      maxLength={LIMITS.imageUrl.max}
                      value={puppyForm.imageUrl}
                      onChange={(e) =>
                        setPuppyForm((p) => ({ ...p, imageUrl: e.target.value }))
                      }
                      placeholder="/uploads/... or https://..."
                      className="w-full px-3 py-2 text-xs font-mono-tabular bg-white border border-[#d6d2c8] rounded-lg"
                    />
                    <div className="text-[11px] text-[#69726c]">
                      Or select a studio or uploaded portrait:
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {[
                        ...uploadedMedia.map((u) => ({ label: u.filename, url: u.url })),
                        ...STUDIO_GALLERY_IMAGES,
                      ].map((item) => (
                        <button
                          key={item.url}
                          type="button"
                          onClick={() =>
                            setPuppyForm((p) => ({
                              ...p,
                              imageUrl: item.url,
                              galleryUrls: p.galleryUrls.includes(item.url)
                                ? p.galleryUrls
                                : [item.url, ...p.galleryUrls].slice(0, LIMITS.maxGalleryUrls),
                            }))
                          }
                          title={item.label}
                          className={`w-12 h-10 rounded border overflow-hidden shrink-0 ${
                            puppyForm.imageUrl === item.url
                              ? 'border-[#14532d] ring-2 ring-[#14532d]/20'
                              : 'border-[#e3e0d8]'
                          }`}
                        >
                          <img
                            src={item.url}
                            alt={item.label}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Additional Gallery Photos */}
                <div className="pt-2">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-[#2c342f]">
                      Gallery Images ({puppyForm.galleryUrls.length}/{LIMITS.maxGalleryUrls})
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#14532d] cursor-pointer hover:underline">
                      <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{uploadingGallery ? 'Uploading...' : 'Add Gallery Image'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleGalleryImageUpload}
                        disabled={
                          uploadingGallery ||
                          puppyForm.galleryUrls.length >= LIMITS.maxGalleryUrls
                        }
                        className="sr-only"
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {puppyForm.galleryUrls.map((gUrl, idx) => (
                      <div
                        key={`${gUrl}-${idx}`}
                        className="relative w-16 h-12 rounded border border-[#e3e0d8] overflow-hidden group"
                      >
                        <SafeImage
                          src={gUrl}
                          alt={`Gallery ${idx + 1}`}
                          titleFallback="Photo"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPuppyForm((p) => ({
                              ...p,
                              galleryUrls: p.galleryUrls.filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="Remove gallery photo"
                          className="absolute top-0.5 right-0.5 bg-black/70 text-white rounded p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#e3e0d8] bg-[#faf9f6] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPuppyModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-[#525b55] hover:text-[#161b18]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction || uploadingMain || uploadingGallery}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] transition-colors disabled:opacity-50"
              >
                {busyAction
                  ? 'Saving...'
                  : editingPuppyId
                    ? 'Save Puppy Changes'
                    : 'Publish Puppy'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
