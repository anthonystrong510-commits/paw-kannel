import { MessageCircle } from 'lucide-react';
import type { StoreSettings } from '../types';
import { buildWhatsAppLink } from '../utils/whatsapp';

interface NavbarProps {
  settings: StoreSettings;
  onNavigate: (path: string) => void;
}

export function Navbar({ settings, onNavigate }: NavbarProps) {
  const generalWhatsAppUrl = buildWhatsAppLink({ settings });

  return (
    <header className="sticky top-0 z-30 bg-[#faf9f6]/95 backdrop-blur-sm border-b border-[#e3e0d8]">
      <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="inline-flex items-center gap-2.5 font-display text-xl font-semibold tracking-tight text-[#161b18] whitespace-nowrap shrink-0"
        >
          <img
            src="/src/assets/images/briarwood_kennels_logo_1797457474571.jpg"
            alt=""
            aria-hidden="true"
            className="w-8 h-8 object-contain mix-blend-multiply shrink-0"
          />
          <span>{settings.storeName}</span>
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4d5650]">
          <a
            href="#puppies"
            className="hover:text-[#161b18] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Puppies
          </a>
          <a
            href="#breeds"
            className="hover:text-[#161b18] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Breeds
          </a>
          <a
            href="#care-standard"
            className="hover:text-[#161b18] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Care Guide
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <a
            href={generalWhatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#14532d] rounded-lg hover:bg-[#114224] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532d]"
          >
            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>WhatsApp Concierge</span>
          </a>
        </div>
      </div>
    </header>
  );
}
