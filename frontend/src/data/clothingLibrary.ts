export interface ClothingPresetImage {
  id: string;
  label: string;
  category:
    | 'T-Shirts'
    | 'Shirts'
    | 'Ethnic Wear'
    | 'Jeans & Bottoms'
    | 'Winter & Jackets'
    | 'Dresses'
    | 'Footwear'
    | 'Kids'
    | 'Accessories';
  keywords: string[];
  file: string;
}

export const CLOTHING_IMAGE_CATEGORIES = [
  'All',
  'Ethnic Wear',
  'T-Shirts',
  'Shirts',
  'Jeans & Bottoms',
  'Winter & Jackets',
  'Dresses',
  'Footwear',
  'Kids',
  'Accessories',
] as const;

/** All 28 real, royalty-free clothing photos pre-downloaded locally in public/images/clothes/ */
export const CLOTHING_PRESET_IMAGES: ClothingPresetImage[] = [
  // Ethnic Wear
  { id: 'saree', label: 'Silk Saree (Banarasi / Festive)', category: 'Ethnic Wear', keywords: ['saree', 'sari', 'silk', 'banarasi', 'ethnic', 'traditional', 'wedding'], file: 'saree.jpg' },
  { id: 'kurti', label: 'Chikankari Kurti / Suit', category: 'Ethnic Wear', keywords: ['kurti', 'kurta', 'salwar', 'ethnic', 'chikankari', 'anarkali', 'festive', 'dupatta'], file: 'kurti.jpg' },
  { id: 'lehenga', label: 'Embroidered Lehenga', category: 'Ethnic Wear', keywords: ['lehenga', 'choli', 'bridal', 'festive', 'ghagra', 'skirt', 'ethnic'], file: 'lehenga.jpg' },

  // T-Shirts
  { id: 'tshirt-white', label: 'Plain Cotton T-Shirt (Half Sleeve)', category: 'T-Shirts', keywords: ['t-shirt', 'tshirt', 'tee', 'half', 'crew', 'white', 'plain', 'cotton'], file: 'tshirt-white.jpg' },
  { id: 'printed-tshirt', label: 'Graphic Printed T-Shirt', category: 'T-Shirts', keywords: ['t-shirt', 'tshirt', 'printed', 'graphic', 'casual', 'streetwear'], file: 'printed-tshirt.jpg' },
  { id: 'polo', label: 'Polo Collar T-Shirt', category: 'T-Shirts', keywords: ['polo', 'collar', 't-shirt', 'tshirt', 'golf', 'cotton', 'smart'], file: 'polo.jpg' },

  // Shirts
  { id: 'shirt-formal', label: 'Formal Shirts (Folded Pack)', category: 'Shirts', keywords: ['formal', 'shirt', 'office', 'full', 'cotton', 'linen', 'button', 'dress'], file: 'shirt-formal.jpg' },
  { id: 'shirt-plaid', label: 'Casual Printed / Denim Shirt', category: 'Shirts', keywords: ['casual', 'shirt', 'check', 'plaid', 'printed', 'denim', 'blue', 'full'], file: 'shirt-plaid.jpg' },

  // Jeans & Bottoms
  { id: 'jeans-blue', label: 'Slim Fit Denim Jeans', category: 'Jeans & Bottoms', keywords: ['jeans', 'denim', 'slim', 'indigo', 'black', 'blue', 'pants'], file: 'jeans-blue.jpg' },
  { id: 'jeans-patched', label: 'Distressed / Patched Jeans', category: 'Jeans & Bottoms', keywords: ['jeans', 'ripped', 'distressed', 'patched', 'denim', 'relaxed'], file: 'jeans-patched.jpg' },
  { id: 'denim-rack', label: 'Assorted Denim Collection', category: 'Jeans & Bottoms', keywords: ['jeans', 'denim', 'rack', 'wash', 'pant'], file: 'denim-rack.jpg' },
  { id: 'trousers', label: 'Formal Trousers / Chinos', category: 'Jeans & Bottoms', keywords: ['trouser', 'trousers', 'formal', 'chino', 'pant', 'pants', 'slacks'], file: 'trousers.jpg' },
  { id: 'women-trousers', label: 'Pleated Casual Trousers', category: 'Jeans & Bottoms', keywords: ['trouser', 'women', 'palazzo', 'beige', 'cargo', 'pleated', 'formal'], file: 'women-trousers.jpg' },
  { id: 'shorts', label: 'Denim Shorts / Half Pant', category: 'Jeans & Bottoms', keywords: ['shorts', 'short', 'half pant', 'summer', 'denim'], file: 'shorts.jpg' },

  // Winter & Jackets
  { id: 'sweatshirt', label: 'Fleece Sweatshirt / Pullover', category: 'Winter & Jackets', keywords: ['sweatshirt', 'hoodie', 'pullover', 'fleece', 'full tshirt', 'winter', 'white'], file: 'sweatshirt.jpg' },
  { id: 'jacket-leather', label: 'Leather Biker Jacket', category: 'Winter & Jackets', keywords: ['jacket', 'leather', 'biker', 'black', 'winter', 'zipper'], file: 'jacket-leather.jpg' },
  { id: 'blazer', label: 'Tailored Navy Suit Blazer', category: 'Winter & Jackets', keywords: ['blazer', 'suit', 'coat', 'formal', 'wedding', 'tuxedo', 'sherwani'], file: 'blazer.jpg' },
  { id: 'overcoat', label: 'Long Trench / Overcoat', category: 'Winter & Jackets', keywords: ['coat', 'overcoat', 'trench', 'winter', 'jacket', 'camel'], file: 'overcoat.jpg' },
  { id: 'tracksuit', label: 'Sports Tracksuit / Co-ord Set', category: 'Winter & Jackets', keywords: ['tracksuit', 'track suit', 'jogger', 'hoodie', 'gym', 'sportswear', 'activewear', 'coord'], file: 'tracksuit.jpg' },
  { id: 'winter-knit-set', label: 'Winter Sweater & Jeans Set', category: 'Winter & Jackets', keywords: ['sweater', 'knit', 'winter', 'combo', 'set', 'cardigan'], file: 'winter-knit-set.jpg' },
  { id: 'mens-combo', label: 'Casual Men’s Outfit Combo', category: 'Winter & Jackets', keywords: ['combo', 'set', 'outfit', 'tee', 'pant', 'men', 'gift'], file: 'mens-combo.jpg' },

  // Dresses
  { id: 'dress-floral', label: 'Floral Summer Dress', category: 'Dresses', keywords: ['dress', 'floral', 'one piece', 'frock', 'midi', 'summer', 'women'], file: 'dress-floral.jpg' },
  { id: 'dress-evening', label: 'Party Gown / Evening Dress', category: 'Dresses', keywords: ['gown', 'party', 'dress', 'evening', 'red', 'maxi', 'western'], file: 'dress-evening.jpg' },

  // Footwear
  { id: 'sneakers-red', label: 'Sports Running Sneakers', category: 'Footwear', keywords: ['shoe', 'shoes', 'sneaker', 'sneakers', 'sports', 'running', 'trainer'], file: 'sneakers-red.jpg' },
  { id: 'shoes-casual', label: 'Casual Canvas Shoes', category: 'Footwear', keywords: ['shoe', 'shoes', 'canvas', 'casual', 'loafer', 'footwear'], file: 'shoes-casual.jpg' },
  { id: 'sandals', label: 'Leather Sandals / Slides', category: 'Footwear', keywords: ['sandal', 'sandals', 'slipper', 'slippers', 'chappal', 'slides', 'footwear'], file: 'sandals.jpg' },

  // Kids
  { id: 'kids-wear', label: 'Kids Cotton Tee & Gift Set', category: 'Kids', keywords: ['kid', 'kids', 'baby', 'child', 'infant', 'boys', 'girls', 'romper'], file: 'kids-wear.jpg' },

  // Accessories
  { id: 'cap-acc', label: 'Classic Cap / Accessory', category: 'Accessories', keywords: ['cap', 'hat', 'accessory', 'accessories', 'belt', 'scarf', 'stole'], file: 'cap-acc.jpg' },
];

export function clothingImageUrl(fileOrUrl: string): string {
  if (!fileOrUrl) return '';
  if (/^(https?:|data:|blob:)/.test(fileOrUrl)) return fileOrUrl;
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}images/clothes/${fileOrUrl.replace(/^\/+/, '')}`;
}

/** Auto-pick the best preloaded Indian clothing photo from a garment name/category. */
export function autoMatchClothingImage(nameOrCategory: string): string {
  const q = (nameOrCategory || '').toLowerCase();
  if (!q) return clothingImageUrl('tshirt-white.jpg');
  for (const preset of CLOTHING_PRESET_IMAGES) {
    if (preset.keywords.some((kw) => q.includes(kw))) {
      return clothingImageUrl(preset.file);
    }
  }
  return clothingImageUrl('shirt-formal.jpg');
}

/** Compress a user-uploaded image file to a lightweight JPEG data URL safe for localStorage. */
export function compressImageFile(file: File, maxSize = 480, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const ratio = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
