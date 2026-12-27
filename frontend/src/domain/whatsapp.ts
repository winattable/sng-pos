export interface OfferTemplate {
  id: string;
  label: string;
  body: string;
}

export const OFFER_TEMPLATES: OfferTemplate[] = [
  {
    id: 'festival',
    label: 'Festival Sale',
    body: 'Hi {name}! Special Festival Offer at {shop} — get flat 15% OFF today. Visit us or reply to order!',
  },
  {
    id: 'weekend',
    label: 'Weekend Offer',
    body: 'Hi {name}! Weekend Offer at {shop} — buy more, save more this Sat & Sun. See you at the store!',
  },
  {
    id: 'new_stock',
    label: 'New Stock',
    body: 'Hi {name}! Fresh new stock just arrived at {shop}. Drop by today to pick the best items first!',
  },
  {
    id: 'flat_100',
    label: 'Flat ₹100 Off',
    body: 'Hi {name}! Thank you for shopping at {shop}. Show this message for ₹100 OFF on your next bill above ₹999!',
  },
];

/**
 * Normalize Indian/international phone numbers for wa.me links.
 * - Cleans spaces, dashes, +, parentheses
 * - 10-digit -> prepends "91"
 * - 11-digit starting with "0" -> replaces leading "0" with "91"
 * - Returns null if fewer than 10 digits
 */
export function normalizeWhatsAppPhone(raw: string): string | null {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export function renderOfferTemplate(template: string, customerName: string, shopName: string): string {
  return template
    .replace(/\{name\}/gi, customerName.trim() || 'Customer')
    .replace(/\{shop\}/gi, shopName.trim() || 'our store');
}

export function buildWhatsAppUrl(normalizedPhone: string, message: string): string {
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}
