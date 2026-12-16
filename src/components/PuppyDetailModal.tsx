import { useEffect, useState } from 'react';
import { Check, Copy, MessageCircle, ShieldCheck, X } from 'lucide-react';
import type { AdoptionOption, Puppy, StoreSettings } from '../types';
import {
  buildWhatsAppLink,
  buildWhatsAppMessage,
  formatCurrency,
} from '../utils/whatsapp';
import { SafeImage } from './SafeImage';

interface PuppyDetailModalProps {
  puppy: Puppy;
  settings: StoreSettings;
  adoptionOptions: AdoptionOption[];
  initialOptionId: string;
  onSelectOptionId: (id: string) => void;
  onClose: () => void;
}

const TIMEFRAMES = ['This Weekend', 'Within 2 Weeks', 'Flexible'] as const;

export function PuppyDetailModal({
  puppy,
  settings,
  adoptionOptions,
  initialOptionId,
  onSelectOptionId,
  onClose,
}: PuppyDetailModalProps) {
  const gallery =
    puppy.galleryUrls && puppy.galleryUrls.length > 0
      ? puppy.galleryUrls
      : [puppy.imageUrl];

  const [activeImage, setActiveImage] = useState(gallery[0] || puppy.imageUrl);
  const [selectedOptionId, setSelectedOptionId] = useState(
    initialOptionId || adoptionOptions[0]?.id || '',
  );
  const [preferredTimeframe, setPreferredTimeframe] = useState<string>('Flexible');
  const [buyerName, setBuyerName] = useState('');
  const [buyerNote, setBuyerNote] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const selectedOption =
    adoptionOptions.find((o) => o.id === selectedOptionId) ||
    adoptionOptions[0] ||
    null;

  const totalEstimate = puppy.priceUsd + (selectedOption?.priceAddOnUsd || 0);

  const inquiryPayload = {
    settings,
    puppy,
    selectedOption,
    preferredTimeframe,
    buyerName,
    buyerNote,
  };

  const whatsappUrl = buildWhatsAppLink(inquiryPayload);
  const previewMessage = buildWhatsAppMessage(inquiryPayload);

  const handleOptionChange = (id: string) => {
    setSelectedOptionId(id);
    onSelectOptionId(id);
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(
        `${previewMessage}\n\nWhatsApp: ${settings.whatsappNumber}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#161b18]/60 backdrop-blur-xs flex items-center justify-center p-4 md:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="puppy-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-[#e3e0d8] rounded-xl max-w-4xl w-full overflow-hidden my-auto shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e3e0d8]">
          <div className="flex items-center gap-2 text-xs text-[#525b55]">
            <span>{puppy.breedName}</span>
            <span aria-hidden="true">·</span>
            <span>{puppy.pedigreeRegistry}</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                puppy.status === 'Available'
                  ? 'text-[#14532d] font-medium'
                  : puppy.status === 'Reserved'
                    ? 'text-[#92400e] font-medium'
                    : 'text-[#525b55] font-medium'
              }
            >
              {puppy.status}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close puppy details"
            className="p-2 text-[#525b55] hover:text-[#161b18] rounded-lg hover:bg-[#f4f2ec] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left column: Gallery & Specifications */}
          <div className="lg:col-span-6 p-6 bg-[#faf9f6] border-b lg:border-b-0 lg:border-r border-[#e3e0d8] flex flex-col gap-5">
            <div className="aspect-[4/3] w-full rounded-lg overflow-hidden border border-[#e3e0d8] bg-[#f2efe8]">
              <SafeImage
                src={activeImage}
                alt={`${puppy.name}, ${puppy.breedName} puppy`}
                titleFallback={puppy.name}
                className="w-full h-full object-cover"
              />
            </div>

            {gallery.length > 1 && (
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                {gallery.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setActiveImage(imgUrl)}
                    className={`w-16 h-12 rounded-md overflow-hidden border shrink-0 transition-all ${
                      activeImage === imgUrl
                        ? 'border-[#14532d] ring-2 ring-[#14532d]/20'
                        : 'border-[#e3e0d8] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <SafeImage
                      src={imgUrl}
                      alt={`${puppy.name} view ${idx + 1}`}
                      titleFallback={puppy.name}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            <p className="text-sm text-[#3f4742] leading-relaxed">
              {puppy.description}
            </p>

            <div className="border-t border-[#e3e0d8] pt-4 grid grid-cols-2 gap-y-3 gap-x-4 text-xs">
              <div>
                <div className="text-[#69726c]">Age</div>
                <div className="font-mono-tabular font-medium text-[#161b18] mt-0.5">
                  {puppy.ageWeeks} weeks
                </div>
              </div>
              <div>
                <div className="text-[#69726c]">Gender</div>
                <div className="font-medium text-[#161b18] mt-0.5">
                  {puppy.gender}
                </div>
              </div>
              <div>
                <div className="text-[#69726c]">Coat Color</div>
                <div className="font-medium text-[#161b18] mt-0.5">
                  {puppy.color}
                </div>
              </div>
              <div>
                <div className="text-[#69726c]">Current Weight</div>
                <div className="font-mono-tabular font-medium text-[#161b18] mt-0.5">
                  {puppy.weightLbs} lbs
                </div>
              </div>
              <div className="col-span-2 flex items-center gap-4 pt-1 text-[#2c342f]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#14532d]" aria-hidden="true" />
                  <span>{puppy.vaccinated ? 'Age-appropriate vaccines' : 'Vaccine schedule pending'}</span>
                </span>
                <span aria-hidden="true" className="text-[#c8c4ba]">·</span>
                <span>{puppy.microchipped ? 'Microchipped' : 'Chip optional'}</span>
              </div>
            </div>
          </div>

          {/* Right column: Contiguous Option Selector & WhatsApp Handoff */}
          <div className="lg:col-span-6 p-6 flex flex-col gap-5 max-h-[82vh] overflow-y-auto">
            <div className="flex items-baseline justify-between gap-4">
              <h2
                id="puppy-modal-title"
                className="font-display text-2xl font-semibold text-[#161b18]"
              >
                {puppy.name}
              </h2>
              <div className="font-mono-tabular text-xl font-semibold text-[#161b18]">
                {formatCurrency(puppy.priceUsd)}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-[#2c342f] mb-2.5">
                1. Choose Adoption & Delivery Option
              </div>
              <div className="space-y-2">
                {adoptionOptions.map((option) => {
                  const isSelected = selectedOption?.id === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => handleOptionChange(option.id)}
                      className={`w-full text-left p-3.5 rounded-lg border transition-colors flex items-start justify-between gap-3 ${
                        isSelected
                          ? 'border-[#14532d] bg-[#f3f7f4]'
                          : 'border-[#e3e0d8] bg-white hover:border-[#c8c4ba]'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#161b18]">
                          {option.title}
                        </div>
                        <div className="text-xs text-[#525b55] mt-0.5 leading-snug">
                          {option.subtitle}
                        </div>
                      </div>
                      <div className="font-mono-tabular text-xs font-semibold text-[#161b18] whitespace-nowrap shrink-0 pt-0.5">
                        {option.priceAddOnUsd > 0
                          ? `+${formatCurrency(option.priceAddOnUsd)}`
                          : 'Included'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="buyer-timeframe"
                  className="block text-xs font-semibold text-[#2c342f] mb-1.5"
                >
                  2. Preferred Schedule
                </label>
                <select
                  id="buyer-timeframe"
                  value={preferredTimeframe}
                  onChange={(e) => setPreferredTimeframe(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#d6d2c8] rounded-lg text-[#161b18] focus:outline-none focus:border-[#14532d]"
                >
                  {TIMEFRAMES.map((tf) => (
                    <option key={tf} value={tf}>
                      {tf}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="buyer-name"
                  className="block text-xs font-semibold text-[#2c342f] mb-1.5"
                >
                  Your Name (optional)
                </label>
                <input
                  id="buyer-name"
                  type="text"
                  maxLength={60}
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="e.g. Claire Bennett"
                  className="w-full px-3 py-2 text-sm bg-white border border-[#d6d2c8] rounded-lg text-[#161b18] focus:outline-none focus:border-[#14532d]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="buyer-note"
                className="block text-xs font-semibold text-[#2c342f] mb-1.5"
              >
                Question or Home Note (optional)
              </label>
              <input
                id="buyer-note"
                type="text"
                maxLength={180}
                value={buyerNote}
                onChange={(e) => setBuyerNote(e.target.value)}
                placeholder="Ask about parents, video call, or flight airport..."
                className="w-full px-3 py-2 text-sm bg-white border border-[#d6d2c8] rounded-lg text-[#161b18] focus:outline-none focus:border-[#14532d]"
              />
            </div>

            <div className="border-t border-[#e3e0d8] pt-4 space-y-2 text-sm">
              <div className="flex items-center justify-between text-[#525b55]">
                <span>{puppy.name} Adoption Fee</span>
                <span className="font-mono-tabular">
                  {formatCurrency(puppy.priceUsd)}
                </span>
              </div>
              {selectedOption && (
                <div className="flex items-center justify-between text-[#525b55]">
                  <span className="truncate pr-3">{selectedOption.title}</span>
                  <span className="font-mono-tabular shrink-0">
                    {selectedOption.priceAddOnUsd > 0
                      ? `+${formatCurrency(selectedOption.priceAddOnUsd)}`
                      : 'Included'}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between font-semibold text-[#161b18] text-base pt-2 border-t border-[#e3e0d8]">
                <span>Estimated Total</span>
                <span className="font-mono-tabular">
                  {formatCurrency(totalEstimate)}
                </span>
              </div>
            </div>

            <div className="bg-[#faf9f6] border border-[#e3e0d8] rounded-lg p-3">
              <div className="flex items-center justify-between text-xs text-[#525b55] mb-1.5">
                <span className="font-medium text-[#2c342f]">
                  WhatsApp Message Preview ({settings.whatsappNumber})
                </span>
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="inline-flex items-center gap-1 text-[#14532d] hover:underline font-medium whitespace-nowrap shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy Details</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="text-xs text-[#3f4742] whitespace-pre-wrap font-sans leading-relaxed max-h-28 overflow-y-auto">
                {previewMessage}
              </pre>
            </div>

            <div className="flex items-center gap-3 pt-1">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>Open WhatsApp with Selected Details</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
