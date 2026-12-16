import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  HeartHandshake,
  MessageCircle,
  Plane,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type { AdoptionOption, BreedCategory, Puppy, StoreSettings } from '../types';
import { buildWhatsAppLink, formatCurrency } from '../utils/whatsapp';
import { Navbar } from '../components/Navbar';
import { SafeImage } from '../components/SafeImage';
import { PuppyDetailModal } from '../components/PuppyDetailModal';

interface StorefrontProps {
  settings: StoreSettings;
  categories: BreedCategory[];
  adoptionOptions: AdoptionOption[];
  puppies: Puppy[];
  loading: boolean;
  onNavigate: (path: string) => void;
}

export function Storefront({
  settings,
  categories,
  adoptionOptions,
  puppies,
  loading,
  onNavigate,
}: StorefrontProps) {
  const [selectedBreedId, setSelectedBreedId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Available' | 'Reserved'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOptionId, setSelectedOptionId] = useState<string>(
    adoptionOptions[0]?.id || '',
  );
  const [activePuppy, setActivePuppy] = useState<Puppy | null>(null);

  const activeOption = useMemo(() => {
    return (
      adoptionOptions.find((o) => o.id === selectedOptionId) ||
      adoptionOptions[0] ||
      null
    );
  }, [adoptionOptions, selectedOptionId]);

  const filteredPuppies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return puppies.filter((pup) => {
      if (selectedBreedId !== 'all' && pup.breedId !== selectedBreedId) return false;
      if (statusFilter !== 'all' && pup.status !== statusFilter) return false;
      if (q) {
        const hay = `${pup.name} ${pup.breedName} ${pup.color} ${pup.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [puppies, selectedBreedId, statusFilter, searchQuery]);

  const heroImageUrl =
    puppies.find((p) => p.featured)?.imageUrl ||
    '/src/assets/images/hero_golden_retriever_puppy_1797419676513.jpg';

  const handleSelectBreedAndScroll = (breedId: string) => {
    setSelectedBreedId(breedId);
    const el = document.getElementById('puppies');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6] text-[#161b18]">
      <Navbar settings={settings} onNavigate={onNavigate} />

      <main className="flex-1">
        {/* Section 1: Storefront Hero */}
        <section className="max-w-[1200px] mx-auto px-6 pt-10 pb-12 lg:pt-14 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center py-2">
              <div className="text-xs font-medium text-[#525b55] tracking-wide mb-4">
                {settings.kennelCity} <span aria-hidden="true">·</span> Verified Health-Tested Lineage
              </div>
              <h1 className="font-display text-[clamp(2.25rem,4vw,3.6rem)] font-semibold leading-[1.08] tracking-tight text-[#161b18] text-balance max-w-xl mb-5">
                Raised by hand for calm family life.
              </h1>
              <p className="text-base text-[#4d5650] leading-relaxed max-w-[58ch] mb-8">
                {settings.tagline}
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <a
                  href="#puppies"
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Browse Available Puppies</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>
                <a
                  href={buildWhatsAppLink({ settings, selectedOption: activeOption })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#161b18] bg-white border border-[#d6d2c8] rounded-lg hover:border-[#161b18] transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4 text-[#14532d]" aria-hidden="true" />
                  <span>Speak on WhatsApp</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl overflow-hidden border border-[#e3e0d8] bg-[#f2efe8] h-[340px] lg:h-full lg:min-h-[420px]">
                <SafeImage
                  src={heroImageUrl}
                  alt={`Featured puppy portrait at ${settings.storeName}`}
                  titleFallback={settings.storeName}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 4-Column Commitments Strip */}
          <div className="mt-12 border-y border-[#e3e0d8] py-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#14532d] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="text-sm font-semibold text-[#161b18]">Vet Certified Health</div>
                <div className="text-xs text-[#525b55] mt-0.5">Full exam, vaccination log, and 2-year genetic guarantee.</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Award className="w-5 h-5 text-[#14532d] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="text-sm font-semibold text-[#161b18]">Pedigree Registry</div>
                <div className="text-xs text-[#525b55] mt-0.5">Documented AKC and champion bloodline parentage.</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MessageCircle className="w-5 h-5 text-[#14532d] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="text-sm font-semibold text-[#161b18]">Direct WhatsApp Care</div>
                <div className="text-xs text-[#525b55] mt-0.5">Live video calls and lifetime breeder guidance.</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Plane className="w-5 h-5 text-[#14532d] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="text-sm font-semibold text-[#161b18]">Nanny & Courier Delivery</div>
                <div className="text-xs text-[#525b55] mt-0.5">Private kennel pickup or accompanied nationwide travel.</div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Filterable Puppies & Option Configurator */}
        <section id="puppies" className="max-w-[1200px] mx-auto px-6 py-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <h2 className="font-display text-3xl font-semibold text-[#161b18] text-balance">
                Available Puppies
              </h2>
              <p className="text-sm text-[#525b55] mt-1.5">
                Choose your preferred adoption package below—every WhatsApp inquiry carries your selected puppy and option automatically.
              </p>
            </div>

            <div className="relative w-full md:w-72">
              <Search
                className="w-4 h-4 text-[#69726c] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, breed, or coat..."
                aria-label="Search puppies"
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#d6d2c8] rounded-lg text-[#161b18] focus:outline-none focus:border-[#14532d]"
              />
            </div>
          </div>

          {/* Adoption Option Bar (Synced with WhatsApp Buttons) */}
          {adoptionOptions.length > 0 && (
            <div className="bg-white border border-[#e3e0d8] rounded-xl p-4 mb-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#2c342f] shrink-0">
                  <SlidersHorizontal className="w-4 h-4 text-[#14532d]" aria-hidden="true" />
                  <span>Selected Adoption Option:</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {adoptionOptions.map((opt) => {
                    const active = activeOption?.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedOptionId(opt.id)}
                        className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#14532d] text-white border-[#14532d]'
                            : 'bg-[#faf9f6] text-[#2c342f] border-[#e3e0d8] hover:border-[#b7b2a6]'
                        }`}
                      >
                        <span>{opt.title}</span>
                        <span className="ml-1.5 font-mono-tabular opacity-85">
                          {opt.priceAddOnUsd > 0 ? `+${formatCurrency(opt.priceAddOnUsd)}` : 'Included'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Breed & Status Filter Controls */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#f0ede5] rounded-lg">
              <button
                type="button"
                onClick={() => setSelectedBreedId('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  selectedBreedId === 'all'
                    ? 'bg-white text-[#161b18] shadow-xs'
                    : 'text-[#525b55] hover:text-[#161b18]'
                }`}
              >
                All Breeds
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedBreedId(cat.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    selectedBreedId === cat.id
                      ? 'bg-white text-[#161b18] shadow-xs'
                      : 'text-[#525b55] hover:text-[#161b18]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#f0ede5] rounded-lg self-start">
              {(['all', 'Available', 'Reserved'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === status
                      ? 'bg-white text-[#161b18] shadow-xs'
                      : 'text-[#525b55] hover:text-[#161b18]'
                  }`}
                >
                  {status === 'all' ? 'All Statuses' : status}
                </button>
              ))}
            </div>
          </div>

          {/* 3-Column Puppy Grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-white border border-[#e3e0d8] rounded-xl overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-[#edeae2]" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-1/2 bg-[#edeae2] rounded" />
                    <div className="h-5 w-2/3 bg-[#edeae2] rounded" />
                    <div className="h-10 w-full bg-[#edeae2] rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : puppies.length === 0 ? (
            <div className="bg-white border border-[#e3e0d8] rounded-xl p-12 text-center">
              <h3 className="font-display text-xl font-semibold text-[#161b18] mb-2">
                No puppies currently listed
              </h3>
              <p className="text-sm text-[#525b55] max-w-md mx-auto mb-6">
                Our upcoming litters are being prepared. Message our kennel team directly on WhatsApp for upcoming availability and reservations.
              </p>
              <a
                href={buildWhatsAppLink({ settings })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Inquire on WhatsApp</span>
              </a>
            </div>
          ) : filteredPuppies.length === 0 ? (
            <div className="bg-white border border-[#e3e0d8] rounded-xl p-12 text-center">
              <h3 className="font-display text-xl font-semibold text-[#161b18] mb-2">
                No puppies match this filter
              </h3>
              <p className="text-sm text-[#525b55] mb-6">
                Reset your breed or search filters, or contact our kennel directly on WhatsApp for upcoming litters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedBreedId('all');
                  setStatusFilter('all');
                  setSearchQuery('');
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] transition-colors whitespace-nowrap"
              >
                Show All Puppies
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {filteredPuppies.map((puppy) => {
                const totalWithOption =
                  puppy.priceUsd + (activeOption?.priceAddOnUsd || 0);
                const cardWaUrl = buildWhatsAppLink({
                  settings,
                  puppy,
                  selectedOption: activeOption,
                });

                return (
                  <article
                    key={puppy.id}
                    className="group bg-white border border-[#e3e0d8] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <button
                      type="button"
                      onClick={() => setActivePuppy(puppy)}
                      className="aspect-[4/3] w-full overflow-hidden bg-[#f2efe8] block text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532d]"
                    >
                      <SafeImage
                        src={puppy.imageUrl}
                        alt={`${puppy.name}, ${puppy.breedName} puppy`}
                        titleFallback={puppy.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    </button>

                    <div className="p-5 flex-1 flex flex-col">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#69726c] mb-1.5">
                        <span className="truncate">
                          {puppy.breedName} · {puppy.ageWeeks}w · {puppy.gender}
                        </span>
                        <span
                          className={`shrink-0 font-medium ${
                            puppy.status === 'Available'
                              ? 'text-[#14532d]'
                              : puppy.status === 'Reserved'
                                ? 'text-[#92400e]'
                                : 'text-[#525b55]'
                          }`}
                        >
                          {puppy.status}
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between gap-3 mb-2">
                        <h3 className="font-display text-xl font-semibold text-[#161b18] truncate">
                          {puppy.name}
                        </h3>
                        <span className="font-mono-tabular text-base font-semibold text-[#161b18] shrink-0">
                          {formatCurrency(puppy.priceUsd)}
                        </span>
                      </div>

                      <p className="text-sm text-[#525b55] leading-relaxed line-clamp-2 mb-4">
                        {puppy.description}
                      </p>

                      <div className="mt-auto pt-4 border-t border-[#ece9e1] space-y-3">
                        {activeOption && (
                          <div className="flex items-center justify-between text-xs text-[#525b55]">
                            <span className="truncate pr-2">
                              With {activeOption.title}
                            </span>
                            <span className="font-mono-tabular font-semibold text-[#161b18] shrink-0">
                              {formatCurrency(totalWithOption)}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setActivePuppy(puppy)}
                            className="flex-1 px-3.5 py-2.5 text-xs font-semibold text-[#161b18] bg-[#faf9f6] border border-[#d6d2c8] rounded-lg hover:border-[#161b18] transition-colors whitespace-nowrap"
                          >
                            Select Options
                          </button>
                          <a
                            href={cardWaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] transition-colors whitespace-nowrap"
                          >
                            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>WhatsApp</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 3: Breed Categories Directory */}
        <section id="breeds" className="max-w-[1200px] mx-auto px-6 py-12 border-t border-[#e3e0d8]">
          <div className="max-w-xl mb-8">
            <h2 className="font-display text-3xl font-semibold text-[#161b18] text-balance">
              Breed Categories
            </h2>
            <p className="text-sm text-[#525b55] mt-1.5 leading-relaxed">
              Explore temperament, coat care, and sizing across our active breeding programs. Select a breed to view available litters.
            </p>
          </div>

          {categories.length === 0 ? (
            <div className="bg-white border border-[#e3e0d8] rounded-xl p-8 text-sm text-[#525b55]">
              Our breed directory is currently being updated. Reach out on WhatsApp for details on current and upcoming litters.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {categories.map((cat) => {
                const count = puppies.filter(
                  (p) => p.breedId === cat.id && p.status === 'Available',
                ).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectBreedAndScroll(cat.id)}
                    className="text-left bg-white border border-[#e3e0d8] rounded-xl p-6 hover:border-[#14532d] transition-colors flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-[#69726c] mb-2">
                        <span>
                          {cat.origin} <span aria-hidden="true">·</span> {cat.sizeClass}
                        </span>
                        <span className="font-mono-tabular text-[#14532d] font-medium">
                          {count} available
                        </span>
                      </div>
                      <h3 className="font-display text-xl font-semibold text-[#161b18] mb-2">
                        {cat.name}
                      </h3>
                      <p className="text-sm text-[#525b55] leading-relaxed mb-3">
                        {cat.description}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[#ece9e1] text-xs text-[#4d5650]">
                      <span className="font-medium text-[#161b18]">Temperament:</span>{' '}
                      {cat.temperament}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 4: Care Standard & Direct Concierge */}
        <section id="care-standard" className="max-w-[1200px] mx-auto px-6 py-12 border-t border-[#e3e0d8]">
          <div className="bg-white border border-[#e3e0d8] rounded-xl p-8 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8">
              <div className="flex items-center gap-2 text-xs font-medium text-[#14532d] mb-2">
                <HeartHandshake className="w-4 h-4" aria-hidden="true" />
                <span>Our Socialization & Placement Promise</span>
              </div>
              <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#161b18] text-balance mb-3">
                Every inquiry connects directly with our kennel team.
              </h2>
              <p className="text-sm text-[#525b55] leading-relaxed max-w-2xl">
                We match families through direct conversation—never automated checkout carts. Select your puppy and preferred handover option, then message us on WhatsApp for live video introductions, veterinary certificates, and travel arrangements.
              </p>
            </div>
            <div className="lg:col-span-4 flex lg:justify-end">
              <a
                href={buildWhatsAppLink({ settings, selectedOption: activeOption })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] transition-colors whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>Message {settings.storeName}</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e3e0d8] bg-white">
        <div className="max-w-[1200px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#525b55]">
          <div className="flex items-center gap-2.5 flex-wrap">
            <img
              src="/src/assets/images/briarwood_kennels_logo_1797457474571.jpg"
              alt=""
              aria-hidden="true"
              className="w-6 h-6 object-contain mix-blend-multiply shrink-0"
            />
            <span className="font-semibold text-[#161b18]">{settings.storeName}</span>
            <span aria-hidden="true">·</span>
            <span>{settings.kennelCity}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{settings.whatsappNumber}</span>
          </div>
          <div className="flex items-center gap-6">
            <a
              href="#puppies"
              className="hover:text-[#161b18] transition-colors whitespace-nowrap"
            >
              Available Puppies
            </a>
            <a
              href="#breeds"
              className="hover:text-[#161b18] transition-colors whitespace-nowrap"
            >
              Breed Directory
            </a>
            <a
              href={buildWhatsAppLink({ settings })}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#161b18] transition-colors whitespace-nowrap"
            >
              WhatsApp Concierge
            </a>
          </div>
        </div>
      </footer>

      {activePuppy && (
        <PuppyDetailModal
          puppy={activePuppy}
          settings={settings}
          adoptionOptions={adoptionOptions}
          initialOptionId={activeOption?.id || ''}
          onSelectOptionId={(id) => setSelectedOptionId(id)}
          onClose={() => setActivePuppy(null)}
        />
      )}
    </div>
  );
}
