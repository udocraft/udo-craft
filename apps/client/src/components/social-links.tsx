import { AtSign, Facebook, Instagram, Linkedin, MessageCircle, Phone, Send, Youtube, type LucideIcon } from "lucide-react";
import type { SocialNetwork } from "@udo/shared/company";
import { socialName, type SiteContacts } from "@/lib/contacts";

export const TikTokIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z" />
  </svg>
);

export interface SocialLink {
  href: string;
  label: string;
  Icon: LucideIcon | typeof TikTokIcon;
}

/** Threads uses @, Viber and WhatsApp use plain glyphs: lucide has no icons of these brands. */
const ICONS: Record<SocialNetwork, SocialLink["Icon"]> = {
  instagram: Instagram, telegram: Send, tiktok: TikTokIcon, threads: AtSign, facebook: Facebook,
  viber: Phone, whatsapp: MessageCircle, youtube: Youtube, linkedin: Linkedin,
};

/** Header, mobile menu, footer and contact section share this list. */
export const socialLinks = (c: Pick<SiteContacts, "socials">): SocialLink[] =>
  c.socials.map(({ network, url }) => ({ href: url, label: socialName(network), Icon: ICONS[network] }));
