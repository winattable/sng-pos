import type { IndustryDataState } from '../types/industry';
import { makeDefaultFashionData } from '../types/fashionSeed';

const DAY_MS = 24 * 60 * 60 * 1000;

function todayKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function makePopulatedIndustryData(shopId: string): IndustryDataState {
  const now = Date.now();
  const tKey = todayKey(now);

  return {
    // 1. General Store
    gsBatches: [
      { id: 'gs-b1', shopId, itemName: 'Fortune Sunflower Oil 1L', batchNo: 'FS-2604', qty: 42, unit: 'bottle', expiryDateMillis: now + 120 * DAY_MS, createdAt: now - 5 * DAY_MS },
      { id: 'gs-b2', shopId, itemName: 'Amul Taaza Milk 500ml', batchNo: 'AM-1227', qty: 18, unit: 'pack', expiryDateMillis: now + 4 * DAY_MS, createdAt: now - DAY_MS },
      { id: 'gs-b3', shopId, itemName: 'Aashirvaad Atta 5kg', batchNo: 'AA-9081', qty: 26, unit: 'bag', expiryDateMillis: now + 75 * DAY_MS, createdAt: now - 8 * DAY_MS },
    ],

    // 2. Bakery & Sweets
    bakeryCustomOrders: [
      { id: 'bk-o1', shopId, customerName: 'Meera Joshi', customerPhone: '+91 98220 11223', cakeType: 'Birthday Cake', flavour: 'Dutch Truffle', weightKg: 1.5, eggless: true, layers: 2, message: 'Happy Birthday Aarav', estPricePaise: 145000, advancePaise: 50000, dueDateMillis: now + DAY_MS, status: 'BOOKED', createdAt: now - DAY_MS, updatedAt: now },
      { id: 'bk-o2', shopId, customerName: 'Suresh Patil', customerPhone: '+91 98501 44556', cakeType: 'Anniversary Cake', flavour: 'Pineapple Fresh Cream', weightKg: 1, eggless: true, layers: 1, message: 'Happy Anniversary', estPricePaise: 85000, advancePaise: 40000, dueDateMillis: now + 2 * DAY_MS, status: 'READY', createdAt: now - 2 * DAY_MS, updatedAt: now },
    ],
    bakeryProductionBatches: [
      { id: 'bk-p1', shopId, productName: 'Kaju Katli', qtyProduced: 12, unit: 'kg', productionDateMillis: now, notes: 'Morning fresh batch', createdAt: now },
      { id: 'bk-p2', shopId, productName: 'Veg Puff', qtyProduced: 80, unit: 'pcs', productionDateMillis: now, notes: 'Oven batch 1', createdAt: now },
    ],
    bakeryWastageLogs: [
      { id: 'bk-w1', shopId, productName: 'Cream Roll', qty: 4, unit: 'pcs', reason: 'End of day unsold', lossPaise: 8000, createdAt: now - DAY_MS },
    ],

    // 3. Salon & Spa
    salonServices: [
      { id: 'sl-s1', shopId, name: 'Men Haircut & Wash', category: 'Hair', pricePaise: 25000, durationMin: 30, isActive: true, createdAt: now, updatedAt: now },
      { id: 'sl-s2', shopId, name: 'Hair Spa & Blow Dry', category: 'Hair', pricePaise: 95000, durationMin: 60, isActive: true, createdAt: now, updatedAt: now },
      { id: 'sl-s3', shopId, name: 'Fruit Cleanup Facial', category: 'Skin', pricePaise: 75000, durationMin: 45, isActive: true, createdAt: now, updatedAt: now },
    ],
    salonStylists: [
      { id: 'sl-st1', shopId, name: 'Kiran Deshmukh', phone: '+91 98221 77889', specialization: 'Hair Styling & Color', commissionPercent: 15, isActive: true, createdAt: now, updatedAt: now },
      { id: 'sl-st2', shopId, name: 'Pooja Kulkarni', phone: '+91 98221 66778', specialization: 'Skin & Bridal', commissionPercent: 18, isActive: true, createdAt: now, updatedAt: now },
    ],
    salonAppointments: [
      { id: 'sl-a1', shopId, customerName: 'Ananya Verma', customerPhone: '+91 98230 99881', serviceName: 'Hair Spa & Blow Dry', stylistName: 'Kiran Deshmukh', startMillis: now + 3600000, status: 'BOOKED', notes: 'Prefers herbal serum', createdAt: now, updatedAt: now },
      { id: 'sl-a2', shopId, customerName: 'Vikram Rao', customerPhone: '+91 98500 22334', serviceName: 'Men Haircut & Wash', stylistName: 'Kiran Deshmukh', startMillis: now, status: 'IN_PROGRESS', notes: 'Walk-in', createdAt: now, updatedAt: now },
    ],
    salonMemberships: [
      { id: 'sl-m1', shopId, customerName: 'Neha Shah', customerPhone: '+91 98222 33445', packageName: '6-Session Hair Spa Pack', totalSessions: 6, usedSessions: 2, amountPaise: 450000, expiresAtMillis: now + 90 * DAY_MS, createdAt: now, updatedAt: now },
    ],
    salonFeedback: [
      { id: 'sl-f1', shopId, customerName: 'Neha Shah', rating: 5, comment: 'Clean salon and quick service', stylistName: 'Pooja Kulkarni', createdAt: now - DAY_MS },
    ],

    // 4. Electronics & Mobile
    elecProducts: [
      { id: 'el-p1', shopId, name: 'Samsung Galaxy A35 5G (8/128GB)', brand: 'Samsung', category: 'Smartphone', modelNo: 'SM-A356E', pricePaise: 2799900, gstRateBps: 1800, warrantyMonths: 12, isActive: true, createdAt: now, updatedAt: now },
      { id: 'el-p2', shopId, name: 'boAt Airdopes 141 ANC', brand: 'boAt', category: 'Audio', modelNo: 'AD-141', pricePaise: 149900, gstRateBps: 1800, warrantyMonths: 12, isActive: true, createdAt: now, updatedAt: now },
    ],
    elecSerials: [
      { id: 'el-sr1', shopId, productId: 'el-p1', productName: 'Samsung Galaxy A35 5G (8/128GB)', imeiOrSerial: '358912094451201', status: 'IN_STOCK', warrantyEndMillis: now + 365 * DAY_MS, createdAt: now, updatedAt: now },
      { id: 'el-sr2', shopId, productId: 'el-p1', productName: 'Samsung Galaxy A35 5G (8/128GB)', imeiOrSerial: '358912094451202', status: 'IN_STOCK', warrantyEndMillis: now + 365 * DAY_MS, createdAt: now, updatedAt: now },
    ],
    elecRepairs: [
      { id: 'el-r1', shopId, customerName: 'Rahul More', customerPhone: '+91 98231 55667', deviceName: 'Redmi Note 12', imeiOrSerial: '864210051234998', issue: 'Display cracked — OEM replacement', estPaise: 320000, advancePaise: 100000, status: 'IN_PROGRESS', createdAt: now - DAY_MS, updatedAt: now },
    ],
    elecTradeIns: [
      { id: 'el-t1', shopId, customerName: 'Deepak Nair', customerPhone: '+91 98230 44112', oldDevice: 'OnePlus Nord CE 2', condition: 'Good · Minor scratches', valuationPaise: 750000, newProductName: 'Samsung Galaxy A35 5G', createdAt: now - 2 * DAY_MS },
    ],
    elecEmiPlans: [
      { id: 'el-e1', shopId, customerName: 'Deepak Nair', customerPhone: '+91 98230 44112', productName: 'Samsung Galaxy A35 5G', totalPaise: 2799900, downPaymentPaise: 799900, months: 6, monthlyPaise: 333300, status: 'ACTIVE', createdAt: now - 2 * DAY_MS, updatedAt: now },
    ],

    // 5. Gym & Fitness
    gymPlans: [
      { id: 'gm-p1', shopId, name: 'Monthly General', durationDays: 30, pricePaise: 120000, registrationFeePaise: 30000, description: 'Full cardio & weights access', facilities: 'Cardio, Weights, Locker', includesPersonalTraining: false, maxDiscountPercent: 10, isActive: true, createdAt: now, updatedAt: now },
      { id: 'gm-p2', shopId, name: 'Quarterly Transformation', durationDays: 90, pricePaise: 320000, registrationFeePaise: 0, description: '3 months + diet chart', facilities: 'Cardio, Weights, Steam', includesPersonalTraining: true, maxDiscountPercent: 15, isActive: true, createdAt: now, updatedAt: now },
    ],
    gymTrainers: [
      { id: 'gm-t1', shopId, name: 'Siddharth Pawar', phone: '+91 98225 11990', specialization: 'Strength & Fat Loss', salaryPaise: 1800000, commissionPercent: 15, scheduleNote: '6 AM – 11 AM, 5 PM – 9 PM', totalSalesPaise: 2400000, totalCommissionPaise: 360000, isActive: true, createdAt: now, updatedAt: now },
    ],
    gymMembers: [
      { id: 'gm-m1', shopId, memberCode: 'GYM-101', name: 'Aditya Deshpande', phone: '+91 98230 12121', emergencyContact: '+91 98230 12122', planId: 'gm-p2', planName: 'Quarterly Transformation', trainerId: 'gm-t1', trainerName: 'Siddharth Pawar', startDateMillis: now - 40 * DAY_MS, endDateMillis: now + 50 * DAY_MS, feePaidPaise: 320000, balancePaise: 0, isFrozen: false, lockerNo: 'L-14', notes: 'Morning batch', qrCode: 'MEM:GYM-101', createdAt: now - 40 * DAY_MS, updatedAt: now },
      { id: 'gm-m2', shopId, memberCode: 'GYM-102', name: 'Riya Kulkarni', phone: '+91 98501 77665', emergencyContact: '+91 98501 77666', planId: 'gm-p1', planName: 'Monthly General', trainerId: 'gm-t1', trainerName: 'Siddharth Pawar', startDateMillis: now - 25 * DAY_MS, endDateMillis: now + 5 * DAY_MS, feePaidPaise: 100000, balancePaise: 20000, isFrozen: false, lockerNo: 'L-08', notes: 'Expiring soon', qrCode: 'MEM:GYM-102', createdAt: now - 25 * DAY_MS, updatedAt: now },
    ],
    gymAttendance: [
      { id: 'gm-a1', shopId, memberId: 'gm-m1', memberCode: 'GYM-101', memberName: 'Aditya Deshpande', checkInMillis: now - 3600000, checkOutMillis: null, method: 'QR', dateKey: tKey, createdAt: now - 3600000 },
    ],
    gymServices: [
      { id: 'gm-s1', shopId, name: 'Personal Training (12 Sessions)', serviceType: 'PT', trainerName: 'Siddharth Pawar', sessions: 12, pricePaise: 450000, soldCount: 8, isActive: true, createdAt: now, updatedAt: now },
    ],

    // 6. Jewellery Store
    jewelMetalRates: [
      { id: 'jw-r1', shopId, metalType: 'GOLD', purity: '22K', ratePerGramPaise: 700000, effectiveAtMillis: now, notes: 'Today manual counter rate', createdAt: now },
      { id: 'jw-r2', shopId, metalType: 'GOLD', purity: '24K', ratePerGramPaise: 760000, effectiveAtMillis: now, notes: '24K bullions', createdAt: now },
      { id: 'jw-r3', shopId, metalType: 'SILVER', purity: '999', ratePerGramPaise: 9200, effectiveAtMillis: now, notes: 'Fine silver rate', createdAt: now },
    ],
    jewelItems: [
      { id: 'jw-i1', shopId, sku: 'JWL-RING-01', barcode: 'JWL-100001', name: '22K Gold Floral Ring', category: 'Ring', metalType: 'GOLD', purity: '22K', grossWeightMg: 10500, stoneWeightMg: 500, netWeightMg: 10000, stoneDetails: 'CZ accent stones', makingChargeType: 'PERCENT', makingChargeValue: 10, wastagePercent: 2, stoneChargePaise: 50000, additionalChargePaise: 10000, huidNumber: 'AB12CD', hallmarkCertified: true, supplierName: 'Shree Bullion House', purchaseCostPaise: 6800000, status: 'IN_STOCK', createdAt: now, updatedAt: now },
      { id: 'jw-i2', shopId, sku: 'JWL-CHN-02', barcode: 'JWL-100002', name: '22K Gold Rope Chain', category: 'Chain', metalType: 'GOLD', purity: '22K', grossWeightMg: 14250, stoneWeightMg: 0, netWeightMg: 14250, stoneDetails: '', makingChargeType: 'PER_GRAM', makingChargeValue: 55000, wastagePercent: 3, stoneChargePaise: 0, additionalChargePaise: 0, huidNumber: 'XY98ZT', hallmarkCertified: true, supplierName: 'Shree Bullion House', purchaseCostPaise: 9600000, status: 'IN_STOCK', createdAt: now, updatedAt: now },
      { id: 'jw-i3', shopId, sku: 'JWL-SLV-03', barcode: 'JWL-100003', name: '999 Silver Payal Pair', category: 'Anklet', metalType: 'SILVER', purity: '999', grossWeightMg: 48000, stoneWeightMg: 0, netWeightMg: 48000, stoneDetails: '', makingChargeType: 'FIXED', makingChargeValue: 65000, wastagePercent: 0, stoneChargePaise: 0, additionalChargePaise: 0, huidNumber: '', hallmarkCertified: false, supplierName: 'SilverCraft Jaipur', purchaseCostPaise: 390000, status: 'IN_STOCK', createdAt: now, updatedAt: now },
    ],
    jewelExchanges: [
      { id: 'jw-e1', shopId, customerName: 'Sunita Patil', customerPhone: '+91 98220 55443', metalType: 'GOLD', purity: '22K', grossWeightMg: 6200, stoneDeductionMg: 200, netWeightMg: 6000, exchangeRatePerGramPaise: 680000, valuationPaise: 4080000, linkedInvoiceNo: 'JWL-2627-101', note: 'Old bangle exchange', createdAt: now - DAY_MS },
    ],
    jewelOrders: [
      { id: 'jw-o1', shopId, orderType: 'CUSTOM', customerName: 'Kavita Deshmukh', customerPhone: '+91 98502 88991', itemDescription: '22K Bridal Mangalsutra', targetMetalPurity: '22K', estWeightMg: 18500, estTotalPaise: 14800000, advancePaise: 4000000, balancePaise: 10800000, dueDateMillis: now + 10 * DAY_MS, status: 'IN_PROGRESS', createdAt: now - 3 * DAY_MS, updatedAt: now },
    ],

    // 7. Books & Stationery
    bookProducts: [
      { id: 'bk-pr1', shopId, productType: 'BOOK', sku: 'BKS-101', barcode: '9788174506344', isbn: '9788174506344', title: 'NCERT Mathematics Class 10', author: 'NCERT', publisher: 'NCERT', edition: '2026', language: 'English', subject: 'Mathematics', classGrade: 'Class 10', board: 'CBSE', schoolName: 'St. Xavier High School', academicYear: '2026-27', medium: 'English', supplierName: 'Vidya Distributors', purchasePaise: 12000, retailPaise: 16500, wholesalePaise: 14000, gstRateBps: 0, stockQty: 45, lowStockAlert: 10, isActive: true, createdAt: now, updatedAt: now },
      { id: 'bk-pr2', shopId, productType: 'NOTEBOOK', sku: 'BKS-102', barcode: '8902519001234', isbn: '', title: 'Classmate Long Notebook 172 Pages', author: '', publisher: 'ITC Classmate', edition: '', language: 'English', subject: 'General', classGrade: 'All', board: 'All', schoolName: '', academicYear: '2026-27', medium: 'English', supplierName: 'Vidya Distributors', purchasePaise: 4800, retailPaise: 6500, wholesalePaise: 5500, gstRateBps: 1200, stockQty: 8, lowStockAlert: 15, isActive: true, createdAt: now, updatedAt: now },
    ],
    bookBundles: [
      { id: 'bk-bd1', shopId, name: 'Class 10 Complete CBSE Set', schoolName: 'St. Xavier High School', board: 'CBSE', classGrade: 'Class 10', academicYear: '2026-27', itemSummary: '6 NCERT Textbooks + 10 Notebooks + Geometry Box', bundlePricePaise: 185000, stockSets: 18, isActive: true, createdAt: now, updatedAt: now },
    ],
    bookBulkOrders: [
      { id: 'bk-bo1', shopId, institutionName: 'Modern Coaching Academy', contactPerson: 'Prof. Kulkarni', phone: '+91 98230 66771', orderType: 'COACHING', itemsSummary: '120 Registers + 50 Whiteboard Markers', totalPaise: 1450000, advancePaise: 500000, balancePaise: 950000, deliveryDateMillis: now + 3 * DAY_MS, status: 'CONFIRMED', createdAt: now - DAY_MS, updatedAt: now },
    ],
    bookReservations: [
      { id: 'bk-rs1', shopId, customerName: 'Rohan Kale', phone: '+91 98223 11442', bookTitle: 'HC Verma Concepts of Physics Vol 1', isbn: '9788177091878', qty: 1, expectedDateMillis: now + 2 * DAY_MS, status: 'RESERVED', createdAt: now, updatedAt: now },
    ],

    // 8. Footwear Store
    fwProducts: [
      { id: 'fw-p1', shopId, brand: 'Campus', modelName: 'Nitro Runner Mesh', sku: 'FTW-CMP-01', category: 'Sneakers', gender: 'Men', collection: 'Active 2026', material: 'Breathable Mesh', description: 'Lightweight daily running shoe', purchasePaise: 95000, mrpPaise: 169900, salePaise: 149900, gstRateBps: 1200, isActive: true, createdAt: now, updatedAt: now },
      { id: 'fw-p2', shopId, brand: 'Bata', modelName: 'Comfit Formal Loafer', sku: 'FTW-BTA-02', category: 'Formal', gender: 'Men', collection: 'Office', material: 'Synthetic Leather', description: 'Cushioned slip-on formal loafer', purchasePaise: 110000, mrpPaise: 199900, salePaise: 179900, gstRateBps: 1200, isActive: true, createdAt: now, updatedAt: now },
    ],
    fwVariants: [
      { id: 'fw-v1', shopId, productId: 'fw-p1', sizeSystem: 'UK', sizeLabel: '7.5', colour: 'Navy Blue', materialVariant: 'Mesh', barcode: 'VAR-CMP-75N', stockQty: 9, lowStockAlert: 3, isActive: true, createdAt: now, updatedAt: now },
      { id: 'fw-v2', shopId, productId: 'fw-p1', sizeSystem: 'UK', sizeLabel: '8', colour: 'Navy Blue', materialVariant: 'Mesh', barcode: 'VAR-CMP-80N', stockQty: 2, lowStockAlert: 3, isActive: true, createdAt: now, updatedAt: now },
      { id: 'fw-v3', shopId, productId: 'fw-p2', sizeSystem: 'UK', sizeLabel: '9', colour: 'Black', materialVariant: 'Matte', barcode: 'VAR-BTA-90B', stockQty: 6, lowStockAlert: 2, isActive: true, createdAt: now, updatedAt: now },
    ],
    fwExchanges: [
      { id: 'fw-ex1', shopId, originalBillNo: 'FTW-2627-104', customerName: 'Amit Jadhav', customerPhone: '+91 98229 33221', exchangeType: 'SIZE_EXCHANGE', oldVariantLabel: 'Campus Nitro UK 7.5', newVariantLabel: 'Campus Nitro UK 8', priceDiffPaise: 0, reason: 'Tight fit', restockVariantId: 'fw-v1', deductVariantId: 'fw-v2', createdAt: now - DAY_MS },
    ],
    fwOffers: [
      { id: 'fw-of1', shopId, title: 'Flat 10% Off on Campus Sneakers', offerType: 'PERCENT', targetScope: 'BRAND', targetValue: 'Campus', discountValue: 10, isActive: true, createdAt: now, updatedAt: now },
    ],

    // 9. Fashion Retail Suite (20 tables)
    fashion: makeDefaultFashionData(shopId),
  };
}
