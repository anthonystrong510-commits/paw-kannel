import type { AdoptionOption, Puppy, StoreSettings } from '../types';

export function sanitizeWhatsAppDigits(phone: string): string {
  return phone.replace(/[^0-9]/g, '');
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function isSafeImageUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/uploads/')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export interface WhatsAppInquiryPayload {
  settings: StoreSettings;
  puppy?: Puppy | null;
  selectedOption?: AdoptionOption | null;
  preferredTimeframe?: string;
  buyerName?: string;
  buyerNote?: string;
}

export function buildWhatsAppMessage({
  settings,
  puppy,
  selectedOption,
  preferredTimeframe,
  buyerName,
  buyerNote,
}: WhatsAppInquiryPayload): string {
  const lines: string[] = [];
  const greeting = settings.whatsappGreeting?.trim() || 'Hello, I would like to inquire about a puppy:';
  lines.push(greeting);

  if (puppy) {
    lines.push('');
    lines.push(`Puppy Name: ${puppy.name}`);
    lines.push(`Breed: ${puppy.breedName}`);
    lines.push(`Details: ${puppy.ageWeeks} weeks · ${puppy.gender} · ${puppy.color} (${puppy.weightLbs} lbs)`);
    lines.push(`Registry & Health: ${puppy.pedigreeRegistry}${puppy.vaccinated ? ' · Vaccinated' : ''}${puppy.microchipped ? ' · Microchipped' : ''}`);
    lines.push(`Status: ${puppy.status}`);
    lines.push(`Base Price: ${formatCurrency(puppy.priceUsd)}`);

    if (selectedOption) {
      const addOnText =
        selectedOption.priceAddOnUsd > 0
          ? `+${formatCurrency(selectedOption.priceAddOnUsd)}`
          : 'Included';
      lines.push(`Selected Option: ${selectedOption.title} (${addOnText})`);
      lines.push(`Estimated Total: ${formatCurrency(puppy.priceUsd + selectedOption.priceAddOnUsd)}`);
    }
  } else if (selectedOption) {
    lines.push('');
    lines.push(`Selected Package: ${selectedOption.title}`);
  }

  if (preferredTimeframe && preferredTimeframe.trim()) {
    lines.push(`Preferred Schedule: ${preferredTimeframe.trim()}`);
  }

  if (buyerName && buyerName.trim()) {
    lines.push(`My Name: ${buyerName.trim()}`);
  }

  if (buyerNote && buyerNote.trim()) {
    lines.push(`Question / Note: ${buyerNote.trim()}`);
  }

  return lines.join('\n');
}

export function buildWhatsAppLink(payload: WhatsAppInquiryPayload): string {
  const digits = sanitizeWhatsAppDigits(payload.settings.whatsappNumber || '');
  const message = buildWhatsAppMessage(payload);
  const encodedText = encodeURIComponent(message);
  if (!digits) {
    return `https://wa.me/?text=${encodedText}`;
  }
  return `https://wa.me/${digits}?text=${encodedText}`;
}
