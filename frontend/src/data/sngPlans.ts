export interface SngHardwarePlan {
  code: 'BASIC' | 'SILVER' | 'GOLD';
  name: string;
  priceRange: string;
  subtitle: string;
  popular?: boolean;
  features: string[];
  renewals: string[];
}

export const SNG_HARDWARE_PLANS: SngHardwarePlan[] = [
  {
    code: 'BASIC',
    name: 'Basic Plan',
    priceRange: '₹5,000 – ₹6,000',
    subtitle: 'Single counter machine & billing software',
    features: [
      'POS Billing Machine, Type-C Cable & Adapter',
      'Billing and Receipt Software',
      'One-Year Warranty',
      'Single Access Panel',
      'Only One Device Supported',
    ],
    renewals: ['Annual Renewal: ₹2,000'],
  },
  {
    code: 'SILVER',
    name: 'Silver Plan',
    priceRange: '₹7,000 – ₹8,000',
    subtitle: 'Dual access with Owner Private Panel & Royalty Card',
    popular: true,
    features: [
      'POS Billing Machine, Type-C Cable, Adapter & Machine Cover',
      'Billing and Receipt Software',
      'One-Year Warranty',
      'Dual Access Panel',
      "Owner's Private Panel",
      'Royalty Card',
    ],
    renewals: ['One-Year Renewal: ₹3,000', 'Two-Year Renewal: ₹5,000'],
  },
  {
    code: 'GOLD',
    name: 'Gold Plan',
    priceRange: '₹10,000 – ₹11,000',
    subtitle: 'Full multi-device setup with Barcode Printing Software',
    features: [
      'POS Billing Machine, Type-C Cable, Adapter & Machine Cover',
      'Billing and Receipt Software',
      'One-Year Warranty',
      'Barcode Printing Software',
      "Owner's Private Panel",
      'Multiple Device Access',
      'Royalty Card',
    ],
    renewals: [
      'One-Year Renewal: ₹4,000',
      'Two-Year Renewal: ₹6,000',
      'Three-Year Renewal: ₹10,000',
    ],
  },
];
