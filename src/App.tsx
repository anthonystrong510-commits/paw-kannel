import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from './firebase';
import { DEFAULT_STORE_SETTINGS } from './data/starterCatalog';
import {
  checkIsAdminUser,
  fetchAdmins,
  fetchAdoptionOptions,
  fetchCategories,
  fetchPuppies,
  fetchStoreSettings,
} from './services/kennelService';
import type {
  AdminUser,
  AdoptionOption,
  BreedCategory,
  Puppy,
  StoreSettings,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Storefront } from './pages/Storefront';
import { AdminPanel } from './pages/AdminPanel';

function normalizePath(pathname: string): string {
  const clean = pathname.replace(/\/+$/, '');
  return clean === '' ? '/' : clean;
}

export default function App() {
  const [route, setRoute] = useState<string>(() =>
    normalizePath(window.location.pathname),
  );
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckLoading, setAdminCheckLoading] = useState(false);

  const [loadingData, setLoadingData] = useState(true);
  const [liveSettings, setLiveSettings] = useState<StoreSettings | null>(null);
  const [liveCategories, setLiveCategories] = useState<BreedCategory[]>([]);
  const [liveAdoptionOptions, setLiveAdoptionOptions] = useState<AdoptionOption[]>([]);
  const [livePuppies, setLivePuppies] = useState<Puppy[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);

  const navigate = useCallback((path: string) => {
    const normalized = normalizePath(path);
    if (window.location.pathname !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setRoute(normalized);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser || !nextUser.emailVerified) {
        setIsAdmin(false);
        setAdmins([]);
        return;
      }

      setAdminCheckLoading(true);
      try {
        const adminStatus = await checkIsAdminUser(nextUser.uid, nextUser.email);
        setIsAdmin(adminStatus);
      } finally {
        setAdminCheckLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const loadCatalog = useCallback(async () => {
    setLoadingData(true);
    try {
      const [fetchedSettings, fetchedCats, fetchedOpts, fetchedPuppies] = await Promise.all([
        fetchStoreSettings(),
        fetchCategories(),
        fetchAdoptionOptions(),
        fetchPuppies(),
      ]);

      setLiveSettings(fetchedSettings);
      setLiveCategories(fetchedCats);
      setLiveAdoptionOptions(fetchedOpts);
      setLivePuppies(fetchedPuppies);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    if (authReady && isAdmin && route.startsWith('/kingadmin')) {
      void fetchAdmins()
        .then(setAdmins)
        .catch(() => setAdmins([]));
    }
  }, [authReady, isAdmin, route]);

  const handleRefreshData = useCallback(async () => {
    await loadCatalog();
    if (authReady && isAdmin) {
      const list = await fetchAdmins().catch(() => []);
      setAdmins(list);
    }
  }, [loadCatalog, authReady, isAdmin]);

  const hasLiveData =
    Boolean(liveSettings) ||
    liveCategories.length > 0 ||
    liveAdoptionOptions.length > 0 ||
    livePuppies.length > 0;

  const activeSettings = liveSettings || DEFAULT_STORE_SETTINGS;
  const isAdminRoute = route === '/kingadmin' || route.startsWith('/kingadmin/');

  return (
    <ErrorBoundary>
      {isAdminRoute ? (
        <AdminPanel
          authReady={authReady}
          user={user}
          isAdmin={isAdmin}
          adminCheckLoading={adminCheckLoading}
          hasLiveData={hasLiveData}
          settings={activeSettings}
          categories={liveCategories}
          adoptionOptions={liveAdoptionOptions}
          puppies={livePuppies}
          admins={admins}
          onRefreshData={handleRefreshData}
          onNavigate={navigate}
        />
      ) : (
        <Storefront
          settings={activeSettings}
          categories={liveCategories}
          adoptionOptions={liveAdoptionOptions}
          puppies={livePuppies}
          loading={loadingData}
          onNavigate={navigate}
        />
      )}
    </ErrorBoundary>
  );
}
