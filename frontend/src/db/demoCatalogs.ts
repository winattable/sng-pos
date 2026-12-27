import type { BusinessTypeCode } from '../domain/businessTypes';
import type { DietaryType } from './types';

export interface DemoItemSeed {
  name: string;
  category: string;
  salePricePaise: number;
  mrpPaise: number;
  costPricePaise: number;
  gstRateBps: number;
  hsnCode: string;
  sku: string;
  barcode: string;
  unit: string;
  stockQuantity: number;
  lowStockAlert: number;
  dietaryType?: DietaryType;
  isFavourite?: boolean;
  photoDataUrl?: string;
}

export interface BusinessDemoCatalog {
  shopName: string;
  ownerName: string;
  upiId: string;
  categories: string[];
  items: DemoItemSeed[];
  shelfBarcodeTitle: string;
}

export const BUSINESS_DEMO_CATALOGS: Record<BusinessTypeCode, BusinessDemoCatalog> = {
  RESTAURANT: {
    shopName: 'Shree Sai Cafe & Kitchen',
    ownerName: 'Demo Chef',
    upiId: 'saicafe@upi',
    categories: ['South Indian', 'North Indian', 'Beverages', 'Desserts'],
    shelfBarcodeTitle: 'Table 01 · Dine-In Menu QR',
    items: [
      { name: 'Mysore Masala Dosa', category: 'South Indian', salePricePaise: 12000, mrpPaise: 12000, costPricePaise: 4500, gstRateBps: 500, hsnCode: '9963', sku: 'RST-001', barcode: 'RST-8901001', unit: 'plate', stockQuantity: 85, lowStockAlert: 10, dietaryType: 'VEG', isFavourite: true },
      { name: 'Idli Sambar (2 pcs)', category: 'South Indian', salePricePaise: 7000, mrpPaise: 7000, costPricePaise: 2500, gstRateBps: 500, hsnCode: '9963', sku: 'RST-002', barcode: 'RST-8901002', unit: 'plate', stockQuantity: 90, lowStockAlert: 15, dietaryType: 'VEG', isFavourite: true },
      { name: 'Paneer Butter Masala', category: 'North Indian', salePricePaise: 24000, mrpPaise: 24000, costPricePaise: 9500, gstRateBps: 500, hsnCode: '9963', sku: 'RST-003', barcode: 'RST-8901003', unit: 'plate', stockQuantity: 40, lowStockAlert: 8, dietaryType: 'VEG', isFavourite: true },
      { name: 'Butter Garlic Naan', category: 'North Indian', salePricePaise: 5500, mrpPaise: 5500, costPricePaise: 1800, gstRateBps: 500, hsnCode: '9963', sku: 'RST-004', barcode: 'RST-8901004', unit: 'pcs', stockQuantity: 120, lowStockAlert: 20, dietaryType: 'VEG' },
      { name: 'Hyderabadi Veg Biryani', category: 'North Indian', salePricePaise: 22000, mrpPaise: 22000, costPricePaise: 8500, gstRateBps: 500, hsnCode: '9963', sku: 'RST-005', barcode: 'RST-8901005', unit: 'plate', stockQuantity: 35, lowStockAlert: 6, dietaryType: 'VEG', isFavourite: true },
      { name: 'Madras Filter Coffee', category: 'Beverages', salePricePaise: 4500, mrpPaise: 4500, costPricePaise: 1500, gstRateBps: 500, hsnCode: '9963', sku: 'RST-006', barcode: 'RST-8901006', unit: 'cup', stockQuantity: 140, lowStockAlert: 20, dietaryType: 'VEG', isFavourite: true },
      { name: 'Special Masala Chai', category: 'Beverages', salePricePaise: 3000, mrpPaise: 3000, costPricePaise: 1000, gstRateBps: 500, hsnCode: '9963', sku: 'RST-007', barcode: 'RST-8901007', unit: 'cup', stockQuantity: 200, lowStockAlert: 25, dietaryType: 'VEG' },
      { name: 'Gulab Jamun (2 pcs)', category: 'Desserts', salePricePaise: 8000, mrpPaise: 8000, costPricePaise: 3000, gstRateBps: 500, hsnCode: '9963', sku: 'RST-008', barcode: 'RST-8901008', unit: 'plate', stockQuantity: 6, lowStockAlert: 10, dietaryType: 'VEG' },
    ],
  },

  GENERAL_STORE: {
    shopName: 'SNG Demo Mart',
    ownerName: 'Demo Owner',
    upiId: 'sngdemo@upi',
    categories: ['Groceries', 'Beverages', 'Dairy & Bakery', 'Personal Care'],
    shelfBarcodeTitle: 'Aisle 2 · Tea & Coffee',
    items: [
      { name: 'India Gate Basmati Rice 1 kg', category: 'Groceries', salePricePaise: 14500, mrpPaise: 16500, costPricePaise: 11800, gstRateBps: 500, hsnCode: '1006', sku: 'GRC-001', barcode: '8901234567890', unit: 'pkt', stockQuantity: 42, lowStockAlert: 10, dietaryType: 'VEG', isFavourite: true },
      { name: 'Aashirvaad Whole Wheat Atta 5 kg', category: 'Groceries', salePricePaise: 24500, mrpPaise: 27000, costPricePaise: 21000, gstRateBps: 500, hsnCode: '1101', sku: 'GRC-002', barcode: 'PRD-20260002', unit: 'bag', stockQuantity: 28, lowStockAlert: 8, dietaryType: 'VEG', isFavourite: true },
      { name: 'Fortune Sunflower Oil 1 L', category: 'Groceries', salePricePaise: 13800, mrpPaise: 15500, costPricePaise: 11900, gstRateBps: 500, hsnCode: '1512', sku: 'GRC-003', barcode: 'PRD-20260003', unit: 'pkt', stockQuantity: 35, lowStockAlert: 10, dietaryType: 'VEG' },
      { name: 'Tata Salt Iodized 1 kg', category: 'Groceries', salePricePaise: 2800, mrpPaise: 2800, costPricePaise: 2200, gstRateBps: 0, hsnCode: '2501', sku: 'GRC-004', barcode: 'PRD-20260004', unit: 'pkt', stockQuantity: 60, lowStockAlert: 15, dietaryType: 'VEG' },
      { name: 'Madras Filter Coffee 250 g', category: 'Beverages', salePricePaise: 19500, mrpPaise: 21000, costPricePaise: 15000, gstRateBps: 500, hsnCode: '0901', sku: 'BEV-001', barcode: 'PRD-20260005', unit: 'pkt', stockQuantity: 4, lowStockAlert: 8, dietaryType: 'VEG', isFavourite: true },
      { name: 'Red Label Masala Tea 500 g', category: 'Beverages', salePricePaise: 26500, mrpPaise: 28500, costPricePaise: 22500, gstRateBps: 500, hsnCode: '0902', sku: 'BEV-002', barcode: 'PRD-20260006', unit: 'pkt', stockQuantity: 22, lowStockAlert: 6, dietaryType: 'VEG', isFavourite: true },
      { name: 'Amul Taaza Toned Milk 1 L', category: 'Dairy & Bakery', salePricePaise: 7400, mrpPaise: 7400, costPricePaise: 6600, gstRateBps: 0, hsnCode: '0401', sku: 'DRY-001', barcode: 'PRD-20260008', unit: 'pkt', stockQuantity: 30, lowStockAlert: 10, dietaryType: 'VEG', isFavourite: true },
      { name: 'Amul Salted Butter 100 g', category: 'Dairy & Bakery', salePricePaise: 6000, mrpPaise: 6000, costPricePaise: 5100, gstRateBps: 1200, hsnCode: '0405', sku: 'DRY-002', barcode: 'PRD-20260009', unit: 'pkt', stockQuantity: 5, lowStockAlert: 8, dietaryType: 'VEG' },
      { name: 'Dove Cream Beauty Bar (3 Pack)', category: 'Personal Care', salePricePaise: 18500, mrpPaise: 19900, costPricePaise: 14800, gstRateBps: 1800, hsnCode: '3401', sku: 'PCR-001', barcode: 'PRD-20260011', unit: 'pkt', stockQuantity: 16, lowStockAlert: 5 },
      { name: 'Colgate Strong Teeth 200 g', category: 'Personal Care', salePricePaise: 12500, mrpPaise: 13500, costPricePaise: 9900, gstRateBps: 1800, hsnCode: '3306', sku: 'PCR-002', barcode: 'PRD-20260012', unit: 'pcs', stockQuantity: 24, lowStockAlert: 6 },
    ],
  },

  BAKERY_SWEETS: {
    shopName: 'Sweet Haven Bakery & Sweets',
    ownerName: 'Demo Baker',
    upiId: 'sweethaven@upi',
    categories: ['Cakes & Pastries', 'Indian Sweets', 'Savouries', 'Breads'],
    shelfBarcodeTitle: 'Counter 1 · Fresh Cakes',
    items: [
      { name: 'Chocolate Truffle Cake 500 g', category: 'Cakes & Pastries', salePricePaise: 55000, mrpPaise: 60000, costPricePaise: 28000, gstRateBps: 500, hsnCode: '1905', sku: 'BKR-001', barcode: 'BTH-3001001', unit: 'pcs', stockQuantity: 12, lowStockAlert: 4, dietaryType: 'VEG', isFavourite: true },
      { name: 'Red Velvet Pastry', category: 'Cakes & Pastries', salePricePaise: 9500, mrpPaise: 9500, costPricePaise: 4200, gstRateBps: 500, hsnCode: '1905', sku: 'BKR-002', barcode: 'BTH-3001002', unit: 'pcs', stockQuantity: 24, lowStockAlert: 6, dietaryType: 'VEG', isFavourite: true },
      { name: 'Kaju Katli 500 g Box', category: 'Indian Sweets', salePricePaise: 48000, mrpPaise: 52000, costPricePaise: 32000, gstRateBps: 500, hsnCode: '2106', sku: 'BKR-003', barcode: 'BTH-3001003', unit: 'box', stockQuantity: 18, lowStockAlert: 5, dietaryType: 'VEG', isFavourite: true },
      { name: 'Motichoor Ladoo 500 g', category: 'Indian Sweets', salePricePaise: 26000, mrpPaise: 28000, costPricePaise: 15500, gstRateBps: 500, hsnCode: '2106', sku: 'BKR-004', barcode: 'BTH-3001004', unit: 'box', stockQuantity: 22, lowStockAlert: 6, dietaryType: 'VEG' },
      { name: 'Butter Croissant', category: 'Savouries', salePricePaise: 8500, mrpPaise: 8500, costPricePaise: 3500, gstRateBps: 500, hsnCode: '1905', sku: 'BKR-005', barcode: 'BTH-3001005', unit: 'pcs', stockQuantity: 16, lowStockAlert: 5, dietaryType: 'VEG', isFavourite: true },
      { name: 'Paneer Tikka Puff', category: 'Savouries', salePricePaise: 4500, mrpPaise: 4500, costPricePaise: 1800, gstRateBps: 500, hsnCode: '1905', sku: 'BKR-006', barcode: 'BTH-3001006', unit: 'pcs', stockQuantity: 30, lowStockAlert: 8, dietaryType: 'VEG' },
      { name: 'Multigrain Bread Loaf', category: 'Breads', salePricePaise: 6500, mrpPaise: 6500, costPricePaise: 3200, gstRateBps: 0, hsnCode: '1905', sku: 'BKR-007', barcode: 'BTH-3001007', unit: 'pkt', stockQuantity: 4, lowStockAlert: 6, dietaryType: 'VEG' },
      { name: 'Kesar Rasmalai (6 pcs)', category: 'Indian Sweets', salePricePaise: 24000, mrpPaise: 26000, costPricePaise: 14000, gstRateBps: 500, hsnCode: '2106', sku: 'BKR-008', barcode: 'BTH-3001008', unit: 'box', stockQuantity: 9, lowStockAlert: 4, dietaryType: 'VEG' },
    ],
  },

  SALON_SPA: {
    shopName: 'Glow Studio Salon & Spa',
    ownerName: 'Demo Stylist',
    upiId: 'glowstudio@upi',
    categories: ['Hair Services', 'Skin & Spa', 'Grooming', 'Retail Products'],
    shelfBarcodeTitle: 'VIP Member Pass · Glow Studio',
    items: [
      { name: "Men's Classic Haircut", category: 'Hair Services', salePricePaise: 35000, mrpPaise: 35000, costPricePaise: 0, gstRateBps: 1800, hsnCode: '9997', sku: 'SLN-001', barcode: 'SLN-4001001', unit: 'pcs', stockQuantity: 99, lowStockAlert: 0, isFavourite: true },
      { name: "Women's Haircut & Blowdry", category: 'Hair Services', salePricePaise: 85000, mrpPaise: 90000, costPricePaise: 0, gstRateBps: 1800, hsnCode: '9997', sku: 'SLN-002', barcode: 'SLN-4001002', unit: 'pcs', stockQuantity: 99, lowStockAlert: 0, isFavourite: true },
      { name: 'Keratin Hair Spa Treatment', category: 'Hair Services', salePricePaise: 180000, mrpPaise: 200000, costPricePaise: 45000, gstRateBps: 1800, hsnCode: '9997', sku: 'SLN-003', barcode: 'SLN-4001003', unit: 'pcs', stockQuantity: 50, lowStockAlert: 5, isFavourite: true },
      { name: 'Gold Glow Facial (60 min)', category: 'Skin & Spa', salePricePaise: 145000, mrpPaise: 160000, costPricePaise: 35000, gstRateBps: 1800, hsnCode: '9997', sku: 'SLN-004', barcode: 'SLN-4001004', unit: 'pcs', stockQuantity: 40, lowStockAlert: 5 },
      { name: 'Beard Trim & Styling', category: 'Grooming', salePricePaise: 20000, mrpPaise: 20000, costPricePaise: 0, gstRateBps: 1800, hsnCode: '9997', sku: 'SLN-005', barcode: 'SLN-4001005', unit: 'pcs', stockQuantity: 99, lowStockAlert: 0, isFavourite: true },
      { name: 'Gel Manicure & Polish', category: 'Skin & Spa', salePricePaise: 75000, mrpPaise: 80000, costPricePaise: 18000, gstRateBps: 1800, hsnCode: '9997', sku: 'SLN-006', barcode: 'SLN-4001006', unit: 'pcs', stockQuantity: 30, lowStockAlert: 5 },
      { name: 'Moroccan Argan Hair Serum 100ml', category: 'Retail Products', salePricePaise: 69900, mrpPaise: 79900, costPricePaise: 42000, gstRateBps: 1800, hsnCode: '3305', sku: 'SLN-007', barcode: 'SLN-4001007', unit: 'bottle', stockQuantity: 4, lowStockAlert: 6 },
      { name: 'Sulfate-Free Keratin Shampoo 250ml', category: 'Retail Products', salePricePaise: 54900, mrpPaise: 59900, costPricePaise: 32000, gstRateBps: 1800, hsnCode: '3305', sku: 'SLN-008', barcode: 'SLN-4001008', unit: 'bottle', stockQuantity: 14, lowStockAlert: 5 },
    ],
  },

  ELECTRONICS_MOBILE: {
    shopName: 'Metro Mobile & Electronics',
    ownerName: 'Demo Tech',
    upiId: 'metromobile@upi',
    categories: ['Smartphones', 'Audio', 'Chargers & Cables', 'Accessories'],
    shelfBarcodeTitle: 'Showcase A · 5G Smartphones',
    items: [
      { name: 'Samsung Galaxy A55 5G (8GB/128GB)', category: 'Smartphones', salePricePaise: 3499900, mrpPaise: 3899900, costPricePaise: 3120000, gstRateBps: 1800, hsnCode: '8517', sku: 'ELC-001', barcode: 'ELC-5001001', unit: 'pcs', stockQuantity: 8, lowStockAlert: 3, isFavourite: true },
      { name: 'Redmi Note 14 Pro 5G', category: 'Smartphones', salePricePaise: 2399900, mrpPaise: 2699900, costPricePaise: 2100000, gstRateBps: 1800, hsnCode: '8517', sku: 'ELC-002', barcode: 'ELC-5001002', unit: 'pcs', stockQuantity: 11, lowStockAlert: 3, isFavourite: true },
      { name: 'boAt Airdopes 141 TWS Earbuds', category: 'Audio', salePricePaise: 129900, mrpPaise: 249900, costPricePaise: 89000, gstRateBps: 1800, hsnCode: '8518', sku: 'ELC-003', barcode: 'ELC-5001003', unit: 'pcs', stockQuantity: 19, lowStockAlert: 5, isFavourite: true },
      { name: 'Apple 20W USB-C Power Adapter', category: 'Chargers & Cables', salePricePaise: 189900, mrpPaise: 190000, costPricePaise: 145000, gstRateBps: 1800, hsnCode: '8504', sku: 'ELC-004', barcode: 'ELC-5001004', unit: 'pcs', stockQuantity: 15, lowStockAlert: 5, isFavourite: true },
      { name: 'Mi 20000mAh Fast Power Bank', category: 'Chargers & Cables', salePricePaise: 219900, mrpPaise: 249900, costPricePaise: 172000, gstRateBps: 1800, hsnCode: '8507', sku: 'ELC-005', barcode: 'ELC-5001005', unit: 'pcs', stockQuantity: 3, lowStockAlert: 5 },
      { name: 'Braided 65W Type-C Cable (1.5m)', category: 'Chargers & Cables', salePricePaise: 34900, mrpPaise: 49900, costPricePaise: 18000, gstRateBps: 1800, hsnCode: '8544', sku: 'ELC-006', barcode: 'ELC-5001006', unit: 'pcs', stockQuantity: 45, lowStockAlert: 10 },
      { name: 'SanDisk Ultra 128GB MicroSD', category: 'Accessories', salePricePaise: 99900, mrpPaise: 129900, costPricePaise: 72000, gstRateBps: 1800, hsnCode: '8523', sku: 'ELC-007', barcode: 'ELC-5001007', unit: 'pcs', stockQuantity: 14, lowStockAlert: 4 },
      { name: '9H Edge-to-Edge Tempered Glass', category: 'Accessories', salePricePaise: 19900, mrpPaise: 29900, costPricePaise: 6500, gstRateBps: 1800, hsnCode: '7007', sku: 'ELC-008', barcode: 'ELC-5001008', unit: 'pcs', stockQuantity: 60, lowStockAlert: 15 },
    ],
  },

  FASHION_RETAIL: {
    shopName: 'Trendz Fashion Studio',
    ownerName: 'Demo Stylist',
    upiId: 'trendzfashion@upi',
    categories: ['Shirts', 'T-Shirts & Polos', 'Jeans & Bottoms', 'Footwear & Jackets'],
    shelfBarcodeTitle: 'Rack A · Casual Shirts (M–XL)',
    items: [
      { name: 'Checked Casual Shirt (M)', category: 'Shirts', salePricePaise: 79900, mrpPaise: 99900, costPricePaise: 48000, gstRateBps: 500, hsnCode: '6205', sku: 'FSH-101-M', barcode: 'VAR-202601', unit: 'pcs', stockQuantity: 18, lowStockAlert: 5, isFavourite: true, photoDataUrl: 'shirt-plaid.jpg' },
      { name: 'Executive Formal Shirt (L)', category: 'Shirts', salePricePaise: 109900, mrpPaise: 139900, costPricePaise: 68000, gstRateBps: 1200, hsnCode: '6205', sku: 'FSH-102-L', barcode: 'VAR-202602', unit: 'pcs', stockQuantity: 16, lowStockAlert: 5, isFavourite: true, photoDataUrl: 'shirt-formal.jpg' },
      { name: 'Essential Crew T-Shirt (L)', category: 'T-Shirts & Polos', salePricePaise: 49900, mrpPaise: 59900, costPricePaise: 28000, gstRateBps: 500, hsnCode: '6109', sku: 'FSH-103-L', barcode: 'VAR-202603', unit: 'pcs', stockQuantity: 26, lowStockAlert: 6, isFavourite: true, photoDataUrl: 'tshirt-white.jpg' },
      { name: 'Pique Polo T-Shirt (M)', category: 'T-Shirts & Polos', salePricePaise: 89900, mrpPaise: 109900, costPricePaise: 52000, gstRateBps: 500, hsnCode: '6105', sku: 'FSH-104-M', barcode: 'VAR-202604', unit: 'pcs', stockQuantity: 20, lowStockAlert: 5, photoDataUrl: 'polo.jpg' },
      { name: 'Slim Tapered Jeans (32)', category: 'Jeans & Bottoms', salePricePaise: 149900, mrpPaise: 189900, costPricePaise: 92000, gstRateBps: 1200, hsnCode: '6203', sku: 'FSH-105-32', barcode: 'VAR-202605', unit: 'pcs', stockQuantity: 14, lowStockAlert: 4, isFavourite: true, photoDataUrl: 'jeans-blue.jpg' },
      { name: 'Athletic Track Suit (L)', category: 'Jeans & Bottoms', salePricePaise: 179900, mrpPaise: 219900, costPricePaise: 112000, gstRateBps: 1200, hsnCode: '6112', sku: 'FSH-106-L', barcode: 'VAR-202606', unit: 'pcs', stockQuantity: 11, lowStockAlert: 4, photoDataUrl: 'tracksuit.jpg' },
      { name: 'Biker Leather Jacket (L)', category: 'Footwear & Jackets', salePricePaise: 199900, mrpPaise: 249900, costPricePaise: 128000, gstRateBps: 1200, hsnCode: '6201', sku: 'FSH-107-L', barcode: 'VAR-202607', unit: 'pcs', stockQuantity: 4, lowStockAlert: 5, photoDataUrl: 'jacket-leather.jpg' },
      { name: 'Classic Court Shoes (UK 8)', category: 'Footwear & Jackets', salePricePaise: 249900, mrpPaise: 299900, costPricePaise: 162000, gstRateBps: 1200, hsnCode: '6404', sku: 'FSH-108-8', barcode: 'VAR-202608', unit: 'pcs', stockQuantity: 10, lowStockAlert: 3, photoDataUrl: 'shoes-casual.jpg' },
      { name: 'Leather Strap Sandal (UK 9)', category: 'Footwear & Jackets', salePricePaise: 69900, mrpPaise: 89900, costPricePaise: 42000, gstRateBps: 500, hsnCode: '6405', sku: 'FSH-109-9', barcode: 'VAR-202609', unit: 'pcs', stockQuantity: 15, lowStockAlert: 4, photoDataUrl: 'sandals.jpg' },
      { name: 'Fleece Crew Sweatshirt (M)', category: 'T-Shirts & Polos', salePricePaise: 119900, mrpPaise: 149900, costPricePaise: 72000, gstRateBps: 1200, hsnCode: '6110', sku: 'FSH-110-M', barcode: 'VAR-202610', unit: 'pcs', stockQuantity: 13, lowStockAlert: 4, photoDataUrl: 'sweatshirt.jpg' },
    ],
  },

  GYM_FITNESS: {
    shopName: 'IronCore Fitness Club',
    ownerName: 'Demo Coach',
    upiId: 'ironcoregym@upi',
    categories: ['Memberships', 'Personal Training', 'Supplements', 'Accessories'],
    shelfBarcodeTitle: 'Member QR · MEM-0101',
    items: [
      { name: 'Monthly Unlimited Gym Plan', category: 'Memberships', salePricePaise: 150000, mrpPaise: 150000, costPricePaise: 0, gstRateBps: 1800, hsnCode: '9997', sku: 'GYM-001', barcode: 'MEM-6001001', unit: 'pcs', stockQuantity: 99, lowStockAlert: 0, isFavourite: true },
      { name: 'Quarterly Transformation Plan (3 Mo)', category: 'Memberships', salePricePaise: 399900, mrpPaise: 450000, costPricePaise: 0, gstRateBps: 1800, hsnCode: '9997', sku: 'GYM-002', barcode: 'MEM-6001002', unit: 'pcs', stockQuantity: 99, lowStockAlert: 0, isFavourite: true },
      { name: 'Annual All-Access Membership', category: 'Memberships', salePricePaise: 1199900, mrpPaise: 1500000, costPricePaise: 0, gstRateBps: 1800, hsnCode: '9997', sku: 'GYM-003', barcode: 'MEM-6001003', unit: 'pcs', stockQuantity: 99, lowStockAlert: 0 },
      { name: 'Personal Training (12 Sessions)', category: 'Personal Training', salePricePaise: 600000, mrpPaise: 650000, costPricePaise: 250000, gstRateBps: 1800, hsnCode: '9997', sku: 'GYM-004', barcode: 'MEM-6001004', unit: 'pcs', stockQuantity: 40, lowStockAlert: 5, isFavourite: true },
      { name: 'Whey Protein Isolate 1 kg (Chocolate)', category: 'Supplements', salePricePaise: 289900, mrpPaise: 329900, costPricePaise: 215000, gstRateBps: 1800, hsnCode: '2106', sku: 'GYM-005', barcode: 'PRD-6001005', unit: 'box', stockQuantity: 12, lowStockAlert: 4, isFavourite: true },
      { name: 'Creatine Monohydrate 250 g', category: 'Supplements', salePricePaise: 89900, mrpPaise: 109900, costPricePaise: 62000, gstRateBps: 1800, hsnCode: '2106', sku: 'GYM-006', barcode: 'PRD-6001006', unit: 'box', stockQuantity: 4, lowStockAlert: 6 },
      { name: 'Leakproof Gym Shaker 700 ml', category: 'Accessories', salePricePaise: 34900, mrpPaise: 44900, costPricePaise: 18000, gstRateBps: 1800, hsnCode: '3924', sku: 'GYM-007', barcode: 'PRD-6001007', unit: 'pcs', stockQuantity: 25, lowStockAlert: 6 },
      { name: 'Wrist Wrap Lifting Gloves', category: 'Accessories', salePricePaise: 49900, mrpPaise: 59900, costPricePaise: 26000, gstRateBps: 1800, hsnCode: '4203', sku: 'GYM-008', barcode: 'PRD-6001008', unit: 'pcs', stockQuantity: 16, lowStockAlert: 4 },
    ],
  },

  JEWELLERY: {
    shopName: 'Shree Laxmi Jewellers',
    ownerName: 'Demo Jeweller',
    upiId: 'laxmijewellers@upi',
    categories: ['Gold Jewellery', 'Diamond Jewellery', 'Silver Articles', 'Coins & Bars'],
    shelfBarcodeTitle: '22K Gold Ring · Net 4.200 g · HUID',
    items: [
      { name: '22K Gold Classic Band Ring (4.200 g)', category: 'Gold Jewellery', salePricePaise: 3420000, mrpPaise: 3420000, costPricePaise: 2980000, gstRateBps: 300, hsnCode: '7113', sku: 'JWL-001', barcode: 'JWL-7001001', unit: 'pcs', stockQuantity: 6, lowStockAlert: 2, isFavourite: true },
      { name: '22K Gold Temple Necklace (18.500 g)', category: 'Gold Jewellery', salePricePaise: 14950000, mrpPaise: 14950000, costPricePaise: 13200000, gstRateBps: 300, hsnCode: '7113', sku: 'JWL-002', barcode: 'JWL-7001002', unit: 'pcs', stockQuantity: 3, lowStockAlert: 1, isFavourite: true },
      { name: '22K Gold Jhumka Earrings (7.800 g)', category: 'Gold Jewellery', salePricePaise: 6340000, mrpPaise: 6340000, costPricePaise: 5580000, gstRateBps: 300, hsnCode: '7113', sku: 'JWL-003', barcode: 'JWL-7001003', unit: 'pcs', stockQuantity: 5, lowStockAlert: 2, isFavourite: true },
      { name: '22K Gold Bridal Bangle Pair (24.000 g)', category: 'Gold Jewellery', salePricePaise: 19400000, mrpPaise: 19400000, costPricePaise: 17100000, gstRateBps: 300, hsnCode: '7113', sku: 'JWL-004', barcode: 'JWL-7001004', unit: 'pcs', stockQuantity: 2, lowStockAlert: 1 },
      { name: '18K Solitaire Diamond Studs (3.100 g)', category: 'Diamond Jewellery', salePricePaise: 4850000, mrpPaise: 5100000, costPricePaise: 4100000, gstRateBps: 300, hsnCode: '7113', sku: 'JWL-005', barcode: 'JWL-7001005', unit: 'pcs', stockQuantity: 4, lowStockAlert: 2, isFavourite: true },
      { name: '18K Rose Gold Heart Pendant (4.500 g)', category: 'Diamond Jewellery', salePricePaise: 3280000, mrpPaise: 3450000, costPricePaise: 2790000, gstRateBps: 300, hsnCode: '7113', sku: 'JWL-006', barcode: 'JWL-7001006', unit: 'pcs', stockQuantity: 5, lowStockAlert: 2 },
      { name: '925 Sterling Silver Payal (22.000 g)', category: 'Silver Articles', salePricePaise: 285000, mrpPaise: 300000, costPricePaise: 220000, gstRateBps: 300, hsnCode: '7113', sku: 'JWL-007', barcode: 'JWL-7001007', unit: 'pcs', stockQuantity: 14, lowStockAlert: 4 },
      { name: '999 Pure Silver Laxmi Coin (10.000 g)', category: 'Coins & Bars', salePricePaise: 115000, mrpPaise: 115000, costPricePaise: 98000, gstRateBps: 300, hsnCode: '7118', sku: 'JWL-008', barcode: 'JWL-7001008', unit: 'pcs', stockQuantity: 25, lowStockAlert: 5 },
    ],
  },

  BOOKS_STATIONERY: {
    shopName: 'Vidya Book Depot & Stationery',
    ownerName: 'Demo Bookseller',
    upiId: 'vidyabooks@upi',
    categories: ['Textbooks', 'Notebooks', 'Writing Instruments', 'Art & Office'],
    shelfBarcodeTitle: 'Rack 3 · CBSE Class 10 Books',
    items: [
      { name: 'NCERT Mathematics Class 10', category: 'Textbooks', salePricePaise: 16500, mrpPaise: 16500, costPricePaise: 13200, gstRateBps: 0, hsnCode: '4901', sku: 'BKS-001', barcode: '9788174506344', unit: 'pcs', stockQuantity: 45, lowStockAlert: 10, isFavourite: true },
      { name: 'NCERT Science Class 10', category: 'Textbooks', salePricePaise: 19500, mrpPaise: 19500, costPricePaise: 15600, gstRateBps: 0, hsnCode: '4901', sku: 'BKS-002', barcode: '9788174506368', unit: 'pcs', stockQuantity: 38, lowStockAlert: 10, isFavourite: true },
      { name: 'RD Sharma Mathematics Class 10', category: 'Textbooks', salePricePaise: 59500, mrpPaise: 62500, costPricePaise: 46000, gstRateBps: 0, hsnCode: '4901', sku: 'BKS-003', barcode: 'BKS-8001003', unit: 'pcs', stockQuantity: 18, lowStockAlert: 5 },
      { name: 'Classmate 200pg Spiral Notebook', category: 'Notebooks', salePricePaise: 8500, mrpPaise: 9000, costPricePaise: 6200, gstRateBps: 1200, hsnCode: '4820', sku: 'BKS-004', barcode: 'BKS-8001004', unit: 'pcs', stockQuantity: 80, lowStockAlert: 15, isFavourite: true },
      { name: 'Reynolds Trimax Gel Pen (Pack of 5)', category: 'Writing Instruments', salePricePaise: 24000, mrpPaise: 25000, costPricePaise: 18500, gstRateBps: 1800, hsnCode: '9608', sku: 'BKS-005', barcode: 'BKS-8001005', unit: 'pkt', stockQuantity: 32, lowStockAlert: 8, isFavourite: true },
      { name: 'Camlin Scholar Geometry Box', category: 'Art & Office', salePricePaise: 14500, mrpPaise: 15500, costPricePaise: 10500, gstRateBps: 1200, hsnCode: '9017', sku: 'BKS-006', barcode: 'BKS-8001006', unit: 'box', stockQuantity: 5, lowStockAlert: 8 },
      { name: 'Faber-Castell 24 Colour Pencils', category: 'Art & Office', salePricePaise: 18000, mrpPaise: 19500, costPricePaise: 13000, gstRateBps: 1200, hsnCode: '9609', sku: 'BKS-007', barcode: 'BKS-8001007', unit: 'box', stockQuantity: 22, lowStockAlert: 5 },
      { name: 'JK Copier A4 Paper Ream (500 Sheets)', category: 'Art & Office', salePricePaise: 31000, mrpPaise: 34000, costPricePaise: 25500, gstRateBps: 1200, hsnCode: '4802', sku: 'BKS-008', barcode: 'BKS-8001008', unit: 'pkt', stockQuantity: 28, lowStockAlert: 6 },
    ],
  },

  FOOTWEAR: {
    shopName: 'StepUp Footwear Mart',
    ownerName: 'Demo Manager',
    upiId: 'stepupfootwear@upi',
    categories: ['Sports & Running', 'Formal Shoes', 'Sandals & Slippers', 'Kids & Women'],
    shelfBarcodeTitle: 'Box Tag · UK 8 · Black',
    items: [
      { name: 'Nike Air Runner (UK 8)', category: 'Sports & Running', salePricePaise: 349900, mrpPaise: 399900, costPricePaise: 245000, gstRateBps: 1200, hsnCode: '6404', sku: 'FTW-001', barcode: 'VAR-9001001', unit: 'pcs', stockQuantity: 12, lowStockAlert: 3, isFavourite: true },
      { name: 'Puma Velocity Sneaker (UK 7.5)', category: 'Sports & Running', salePricePaise: 279900, mrpPaise: 329900, costPricePaise: 192000, gstRateBps: 1200, hsnCode: '6404', sku: 'FTW-002', barcode: 'VAR-9001002', unit: 'pcs', stockQuantity: 9, lowStockAlert: 3, isFavourite: true },
      { name: 'Campus Mesh Walking Shoe (UK 8.5)', category: 'Sports & Running', salePricePaise: 139900, mrpPaise: 169900, costPricePaise: 92000, gstRateBps: 1200, hsnCode: '6404', sku: 'FTW-003', barcode: 'VAR-9001003', unit: 'pcs', stockQuantity: 16, lowStockAlert: 4 },
      { name: 'Bata Classic Formal Oxford (UK 9)', category: 'Formal Shoes', salePricePaise: 189900, mrpPaise: 219900, costPricePaise: 128000, gstRateBps: 1200, hsnCode: '6403', sku: 'FTW-004', barcode: 'VAR-9001004', unit: 'pcs', stockQuantity: 11, lowStockAlert: 3, isFavourite: true },
      { name: 'Woodland Outdoor Leather Boot (UK 9)', category: 'Formal Shoes', salePricePaise: 369900, mrpPaise: 419900, costPricePaise: 265000, gstRateBps: 1200, hsnCode: '6403', sku: 'FTW-005', barcode: 'VAR-9001005', unit: 'pcs', stockQuantity: 3, lowStockAlert: 4 },
      { name: 'Paragon Leather Strap Sandal (UK 8)', category: 'Sandals & Slippers', salePricePaise: 69900, mrpPaise: 79900, costPricePaise: 42000, gstRateBps: 1200, hsnCode: '6405', sku: 'FTW-006', barcode: 'VAR-9001006', unit: 'pcs', stockQuantity: 24, lowStockAlert: 6, isFavourite: true },
      { name: 'Kids Velcro School Shoe (UK 4)', category: 'Kids & Women', salePricePaise: 59900, mrpPaise: 69900, costPricePaise: 36000, gstRateBps: 1200, hsnCode: '6404', sku: 'FTW-007', barcode: 'VAR-9001007', unit: 'pcs', stockQuantity: 20, lowStockAlert: 5 },
      { name: 'Ladies Comfort Block Loafer (UK 6)', category: 'Kids & Women', salePricePaise: 119900, mrpPaise: 139900, costPricePaise: 76000, gstRateBps: 1200, hsnCode: '6404', sku: 'FTW-008', barcode: 'VAR-9001008', unit: 'pcs', stockQuantity: 14, lowStockAlert: 4 },
    ],
  },
};
