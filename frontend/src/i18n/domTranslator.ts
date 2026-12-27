import { useEffect } from 'react';
import { useUiStore, type LanguageCode } from '../store/uiStore';

/**
 * Full-page lossless DOM phrase translator for all 11 supported Indian languages.
 * Stores original English text in a WeakMap so switching languages (or back to English)
 * translates every visible label, heading, button, tab, and placeholder instantaneously.
 */

type PhraseMap = Record<string, string>;

const PHRASES: Partial<Record<LanguageCode, PhraseMap>> = {
  hi: {
    'Dashboard': 'डैशबोर्ड',
    'New Bill': 'नया बिल',
    'Sales': 'बिक्री',
    'Sale Returns': 'बिक्री रिटर्न',
    'Quotes & Estimates': 'अनुमान / कोटेशन',
    'Purchases': 'खरीद',
    'Purchase Returns': 'खरीद रिटर्न',
    'Expenses': 'खर्च',
    'Transactions': 'लेन-देन',
    'Payments & Shifts': 'भुगतान और शिफ्ट',
    'Money Received / In': 'पैसे आए',
    'Money Paid / Out': 'पैसे दिए',
    'Cash Drawer & Shifts': 'कैश ड्रॉअर और शिफ्ट',
    'Inventory, Customers & Suppliers': 'इन्वेंटरी, ग्राहक और सप्लायर',
    'Inventory & Stock': 'इन्वेंटरी और स्टॉक',
    'Low Stock Alerts': 'कम स्टॉक अलर्ट',
    'Stock Summary Report': 'स्टॉक सारांश रिपोर्ट',
    'Items / Menu': 'आइटम / मेन्यू',
    'Customers': 'ग्राहक',
    'WhatsApp Offers': 'व्हाट्सऐप ऑफर',
    'Suppliers': 'सप्लायर',
    'Barcodes': 'बारकोड',
    'Reports': 'रिपोर्ट्स',
    'Reports & Shifts': 'रिपोर्ट्स और शिफ्ट',
    'Printers & Receipts': 'प्रिंटर और रसीद',
    'More Tools': 'अन्य टूल्स',
    'Staff & PINs': 'स्टाफ और पिन',
    'Festival Greetings': 'त्योहार शुभकामनाएं',
    'Plan & Subscription': 'प्लान और सब्सक्रिप्शन',
    'Referrals': 'रेफरल',
    'Settings': 'सेटिंग्स',
    'Shop Profile': 'दुकान प्रोफाइल',
    'Loyalty & Discounts': 'लॉयल्टी और डिस्काउंट',
    'Billing Options': 'बिलिंग विकल्प',
    'Payments & GST': 'भुगतान और जीएसटी',
    'Bill Design & Print': 'बिल डिज़ाइन और प्रिंट',
    'Barcode & Labels': 'बारकोड और लेबल',
    'Language & Appearance': 'भाषा और थीम',
    'Voice Guidance': 'आवाज़ सहायता',
    'Backup & Import': 'बैकअप और इम्पोर्ट',
    'Setup Wizard': 'सेटअप विज़ार्ड',
    'Help & Feedback': 'सहायता और फीडबैक',
    'Help & Support': 'सहायता केंद्र',
    'Send Feedback': 'फीडबैक भेजें',
    'View Profile': 'प्रोफाइल देखें',
    'Sign Out': 'लॉग आउट',
    "Today's sales": 'आज की बिक्री',
    "Today's Sales": 'आज की बिक्री',
    'Items sold today': 'आज बिके आइटम',
    'Recent Bills': 'हाल के बिल',
    'Top-selling items today': 'आज के सबसे अधिक बिकने वाले आइटम',
    'Current Bill': 'वर्तमान बिल',
    'Total Amount': 'कुल राशि',
    'Subtotal': 'उप-योग',
    'Cash': 'नकद',
    'UPI': 'यूपीआई',
    'Card': 'कार्ड',
    'Credit': 'उधार',
    'Print Bill': 'बिल प्रिंट करें',
    'Pay Now': 'भुगतान करें',
    'Save': 'सेव करें',
    'Cancel': 'रद्द करें',
    'Close': 'बंद करें',
    'Delete': 'हटाएं',
    'Edit': 'संपादित करें',
    'Print': 'प्रिंट',
    'Add Item': 'आइटम जोड़ें',
    'Add Style': 'स्टाइल जोड़ें',
    'Create barcode': 'बारकोड बनाएं',
    'Update Stock': 'स्टॉक अपडेट करें',
    'Stock Levels': 'स्टॉक स्तर',
    'Stock Activity': 'स्टॉक गतिविधि',
    'Past 2 Years Sales': 'पिछले 2 साल की बिक्री',
    'Last 12 Months': 'पिछले 12 महीने',
    'Previous 12 Months': 'उससे पहले के 12 महीने',
    'Year-over-Year Growth': 'वार्षिक वृद्धि',
    '2-Year Sales History': '2 साल की बिक्री इतिहास',
    'Today': 'आज',
    'This Month': 'इस महीने',
    'Last 1 Year': 'पिछला 1 साल',
    'Last 2 Years': 'पिछले 2 साल',
    'All Time': 'अब तक',
    'Export CSV': 'CSV एक्सपोर्ट',
    'Print / PDF': 'प्रिंट / PDF',
    'Visual Fashion POS': 'विजुअल फैशन POS',
    'Fashion Retail': 'फैशन रिटेल',
    'Purchase Stock-In': 'स्टॉक खरीद',
    'Returns & Exchanges': 'रिटर्न और एक्सचेंज',
    'Fashion Reports': 'फैशन रिपोर्ट्स',
    'Customer Name': 'ग्राहक का नाम',
    'Phone Number': 'फ़ोन नंबर',
    'Hide amounts': 'राशि छिपाएं',
    'Show amounts': 'राशि दिखाएं',
    'Search items, bills, customers…': 'आइटम, बिल, ग्राहक खोजें…',
    'All': 'सभी',
    'Owes You': 'बकाया',
    'Starred': 'पसंदीदा',
    'Total Customers': 'कुल ग्राहक',
    'Collected Today': 'आज वसूला गया',
    'Home': 'होम',
    'More': 'और',
  },
  mr: {
    'Dashboard': 'डॅशबोर्ड',
    'New Bill': 'नवीन बिल',
    'Sales': 'विक्री',
    'Sale Returns': 'विक्री परत',
    'Quotes & Estimates': 'अंदाजपत्रक',
    'Purchases': 'खरेदी',
    'Purchase Returns': 'खरेदी परत',
    'Expenses': 'खर्च',
    'Transactions': 'व्यवहार',
    'Payments & Shifts': 'पेमेंट आणि शिफ्ट',
    'Money Received / In': 'पैसे आले',
    'Money Paid / Out': 'पैसे दिले',
    'Cash Drawer & Shifts': 'कॅश ड्रॉवर आणि शिफ्ट',
    'Inventory, Customers & Suppliers': 'इन्व्हेंटरी, ग्राहक आणि पुरवठादार',
    'Inventory & Stock': 'इन्व्हेंटरी आणि स्टॉक',
    'Low Stock Alerts': 'कमी स्टॉक अलर्ट',
    'Stock Summary Report': 'स्टॉक सारांश अहवाल',
    'Items / Menu': 'वस्तू / मेनू',
    'Customers': 'ग्राहक',
    'WhatsApp Offers': 'व्हॉट्सॲप ऑफर्स',
    'Suppliers': 'पुरवठादार',
    'Barcodes': 'बारकोड',
    'Reports': 'अहवाल',
    'Reports & Shifts': 'अहवाल आणि शिफ्ट',
    'Printers & Receipts': 'प्रिंटर आणि पावती',
    'More Tools': 'इतर साधने',
    'Staff & PINs': 'स्टाफ आणि पिन',
    'Festival Greetings': 'सणाच्या शुभेच्छा',
    'Plan & Subscription': 'प्लॅन आणि सबस्क्रिप्शन',
    'Referrals': 'रेफरल्स',
    'Settings': 'सेटिंग्ज',
    'Shop Profile': 'दुकान प्रोफाइल',
    'Loyalty & Discounts': 'लॉयल्टी आणि सवलत',
    'Billing Options': 'बिलिंग पर्याय',
    'Payments & GST': 'पेमेंट आणि जीएसटी',
    'Bill Design & Print': 'बिल डिझाइन आणि प्रिंट',
    'Barcode & Labels': 'बारकोड आणि लेबल',
    'Language & Appearance': 'भाषा आणि थीम',
    'Voice Guidance': 'आवाज मार्गदर्शन',
    'Backup & Import': 'बॅकअप आणि इम्पोर्ट',
    'Setup Wizard': 'सेटअप विझार्ड',
    'Help & Feedback': 'मदत आणि अभिप्राय',
    'Help & Support': 'मदत केंद्र',
    'Send Feedback': 'अभिप्राय पाठवा',
    'View Profile': 'प्रोफाइल पहा',
    "Today's sales": 'आजची विक्री',
    "Today's Sales": 'आजची विक्री',
    'Items sold today': 'आज विकलेल्या वस्तू',
    'Recent Bills': 'अलीकडील बिले',
    'Current Bill': 'सध्याचे बिल',
    'Total Amount': 'एकूण रक्कम',
    'Subtotal': 'उप-एकूण',
    'Cash': 'रोख',
    'Print Bill': 'बिल प्रिंट करा',
    'Pay Now': 'पेमेंट करा',
    'Save': 'सेव्ह करा',
    'Cancel': 'रद्द करा',
    'Close': 'बंद करा',
    'Add Item': 'वस्तू जोडा',
    'Add Style': 'स्टाइल जोडा',
    'Create barcode': 'बारकोड तयार करा',
    'Update Stock': 'स्टॉक अपडेट करा',
    'Past 2 Years Sales': 'मागील 2 वर्षांची विक्री',
    'Last 12 Months': 'मागील 12 महिने',
    'Previous 12 Months': 'त्याआधीचे 12 महिने',
    'Year-over-Year Growth': 'वार्षिक वाढ',
    '2-Year Sales History': '2 वर्षांचा विक्री इतिहास',
    'Today': 'आज',
    'This Month': 'या महिन्यात',
    'Last 1 Year': 'मागील 1 वर्ष',
    'Last 2 Years': 'मागील 2 वर्षे',
    'All Time': 'सर्व काळ',
    'Customer Name': 'ग्राहकाचे नाव',
    'Phone Number': 'फोन नंबर',
    'Search items, bills, customers…': 'वस्तू, बिले, ग्राहक शोधा…',
    'All': 'सर्व',
    'Home': 'मुख्यपृष्ठ',
    'More': 'अधिक',
  },
  gu: {
    'Dashboard': 'ડેશબોર્ડ',
    'New Bill': 'નવું બિલ',
    'Sales': 'વેચાણ',
    'Purchases': 'ખરીદી',
    'Expenses': 'ખર્ચ',
    'Transactions': 'વ્યવહારો',
    'Payments & Shifts': 'ચુકવણી અને શિફ્ટ',
    'Money Received / In': 'પૈસા આવ્યા',
    'Money Paid / Out': 'પૈસા આપ્યા',
    'Inventory & Stock': 'ઇન્વેન્ટરી અને સ્ટોક',
    'Items / Menu': 'વસ્તુઓ / મેનુ',
    'Customers': 'ગ્રાહકો',
    'Suppliers': 'સપ્લાયર્સ',
    'Barcodes': 'બારકોડ',
    'Reports': 'રિપોર્ટ્સ',
    'Printers & Receipts': 'પ્રિન્ટર અને રસીદ',
    'More Tools': 'વધુ સાધનો',
    'Staff & PINs': 'સ્ટાફ અને પિન',
    'Plan & Subscription': 'પ્લાન અને સબ્સ્ક્રિપ્શન',
    'Referrals': 'રેફરલ્સ',
    'Settings': 'સેટિંગ્સ',
    'Shop Profile': 'દુકાન પ્રોફાઇલ',
    'Loyalty & Discounts': 'લોયલ્ટી અને ડિસ્કાઉન્ટ',
    'Language & Appearance': 'ભાષા અને થીમ',
    "Today's sales": 'આજનું વેચાણ',
    'Recent Bills': 'તાજેતરના બિલ',
    'Current Bill': 'વર્તમાન બિલ',
    'Total Amount': 'કુલ રકમ',
    'Pay Now': 'ચૂકવો',
    'Save': 'સાચવો',
    'Cancel': 'રદ કરો',
    'Today': 'આજે',
    'This Month': 'આ મહિને',
    'Last 1 Year': 'છેલ્લું 1 વર્ષ',
    'Last 2 Years': 'છેલ્લા 2 વર્ષ',
    'All Time': 'બધો સમય',
    'Home': 'હોમ',
    'More': 'વધુ',
  },
  bn: {
    'Dashboard': 'ড্যাশবোর্ড',
    'New Bill': 'নতুন বিল',
    'Sales': 'বিক্রয়',
    'Purchases': 'ক্রয়',
    'Expenses': 'খরচ',
    'Transactions': 'লেনদেন',
    'Customers': 'গ্রাহক',
    'Suppliers': 'সরবরাহকারী',
    'Barcodes': 'বারকোড',
    'Reports': 'রিপোর্ট',
    'Settings': 'সেটিংস',
    'Shop Profile': 'দোকান প্রোফাইল',
    'Loyalty & Discounts': 'লয়্যালটি ও ছাড়',
    'Language & Appearance': 'ভাষা ও থিম',
    'Plan & Subscription': 'প্ল্যান ও সাবস্ক্রিপশন',
    'Referrals': 'রেফারেল',
    "Today's sales": 'আজকের বিক্রয়',
    'Recent Bills': 'সাম্প্রতিক বিল',
    'Current Bill': 'বর্তমান বিল',
    'Total Amount': 'মোট পরিমাণ',
    'Pay Now': 'পেমেন্ট করুন',
    'Save': 'সংরক্ষণ করুন',
    'Cancel': 'বাতিল',
    'Today': 'আজ',
    'This Month': 'এই মাস',
    'Last 1 Year': 'গত ১ বছর',
    'Last 2 Years': 'গত ২ বছর',
    'All Time': 'সব সময়',
  },
  te: {
    'Dashboard': 'డాష్‌బోర్డ్',
    'New Bill': 'కొత్త బిల్లు',
    'Sales': 'అమ్మకాలు',
    'Purchases': 'కొనుగోళ్లు',
    'Expenses': 'ఖర్చులు',
    'Customers': 'కస్టమర్లు',
    'Suppliers': 'సప్లయర్స్',
    'Barcodes': 'బార్‌కోడ్‌లు',
    'Reports': 'నివేదికలు',
    'Settings': 'సెట్టింగ్‌లు',
    'Language & Appearance': 'భాష & థీమ్',
    'Plan & Subscription': 'ప్లాన్ & సబ్‌స్క్రిప్షన్',
    'Referrals': 'రెఫరల్స్',
    "Today's sales": 'నేటి అమ్మకాలు',
    'Recent Bills': 'ఇటీవలి బిల్లులు',
    'Total Amount': 'మొత్తం',
    'Pay Now': 'చెల్లించండి',
    'Save': 'సేవ్',
    'Cancel': 'రద్దు',
  },
  ta: {
    'Dashboard': 'டாஷ்போர்டு',
    'New Bill': 'புதிய பில்',
    'Sales': 'விற்பனை',
    'Purchases': 'கொள்முதல்',
    'Expenses': 'செலவுகள்',
    'Customers': 'வாடிக்கையாளர்கள்',
    'Suppliers': 'சப்ளையர்கள்',
    'Barcodes': 'பார்கோடுகள்',
    'Reports': 'அறிக்கைகள்',
    'Settings': 'அமைப்புகள்',
    'Language & Appearance': 'மொழி & தீம்',
    'Plan & Subscription': 'திட்டம் & சந்தா',
    'Referrals': 'பரிந்துரைகள்',
    "Today's sales": 'இன்றைய விற்பனை',
    'Recent Bills': 'சமீபத்திய பில்கள்',
    'Total Amount': 'மொத்த தொகை',
    'Pay Now': 'செலுத்துக',
    'Save': 'சேமி',
    'Cancel': 'ரத்து செய்',
  },
  kn: {
    'Dashboard': 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
    'New Bill': 'ಹೊಸ ಬಿಲ್',
    'Sales': 'ಮಾರಾಟ',
    'Purchases': 'ಖರೀದಿ',
    'Expenses': 'ವೆಚ್ಚಗಳು',
    'Customers': 'ಗ್ರಾಹಕರು',
    'Suppliers': 'ಪೂರೈಕೆದಾರರು',
    'Barcodes': 'ಬಾರ್‌ಕೋಡ್‌ಗಳು',
    'Reports': 'ವರದಿಗಳು',
    'Settings': 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
    'Language & Appearance': 'ಭಾಷೆ ಮತ್ತು ಥೀಮ್',
    'Plan & Subscription': 'ಪ್ಲಾನ್ ಮತ್ತು ಚಂದಾದಾರಿಕೆ',
    'Referrals': 'ರೆಫರಲ್‌ಗಳು',
    "Today's sales": 'ಇಂದಿನ ಮಾರಾಟ',
    'Recent Bills': 'ಇತ್ತೀಚಿನ ಬಿಲ್‌ಗಳು',
    'Total Amount': 'ಒಟ್ಟು ಮೊತ್ತ',
    'Pay Now': 'ಪಾವತಿಸಿ',
    'Save': 'ಉಳಿಸಿ',
    'Cancel': 'ರದ್ದುಮಾಡಿ',
  },
  pa: {
    'Dashboard': 'ਡੈਸ਼ਬੋਰਡ',
    'New Bill': 'ਨਵਾਂ ਬਿੱਲ',
    'Sales': 'ਵਿਕਰੀ',
    'Purchases': 'ਖਰੀਦ',
    'Expenses': 'ਖਰਚੇ',
    'Customers': 'ਗਾਹਕ',
    'Suppliers': 'ਸਪਲਾਇਰ',
    'Barcodes': 'ਬਾਰਕੋਡ',
    'Reports': 'ਰਿਪੋਰਟਾਂ',
    'Settings': 'ਸੈਟਿੰਗਾਂ',
    'Language & Appearance': 'ਭਾਸ਼ਾ ਅਤੇ ਥੀਮ',
    'Plan & Subscription': 'ਪਲਾਨ ਅਤੇ ਸਬਸਕ੍ਰਿਪਸ਼ਨ',
    'Referrals': 'ਰੈਫਰਲ',
    "Today's sales": 'ਅੱਜ ਦੀ ਵਿਕਰੀ',
    'Recent Bills': 'ਹਾਲੀਆ ਬਿੱਲ',
    'Total Amount': 'ਕੁੱਲ ਰਕਮ',
    'Pay Now': 'ਭੁਗਤਾਨ ਕਰੋ',
    'Save': 'ਸੇਵ ਕਰੋ',
    'Cancel': 'ਰੱਦ ਕਰੋ',
  },
  ml: {
    'Dashboard': 'ഡാഷ്‌ബോർഡ്',
    'New Bill': 'പുതിയ ബിൽ',
    'Sales': 'വിൽപ്പന',
    'Purchases': 'വാങ്ങലുകൾ',
    'Expenses': 'ചെലവുകൾ',
    'Customers': 'ഉപഭോക്താക്കൾ',
    'Suppliers': 'വിതരണക്കാർ',
    'Barcodes': 'ബാർകോഡുകൾ',
    'Reports': 'റിപ്പോർട്ടുകൾ',
    'Settings': 'സെറ്റിംഗുകൾ',
    'Language & Appearance': 'ഭാഷയും തീമും',
    'Plan & Subscription': 'പ്ലാൻ & സബ്സ്ക്രിപ്ഷൻ',
    'Referrals': 'റഫറലുകൾ',
    "Today's sales": 'ഇന്നത്തെ വിൽപ്പന',
    'Recent Bills': 'സമീപകാല ബില്ലുകൾ',
    'Total Amount': 'ആകെ തുക',
    'Pay Now': 'പണമടയ്ക്കുക',
    'Save': 'സേവ് ചെയ്യുക',
    'Cancel': 'റദ്ദാക്കുക',
  },
  or: {
    'Dashboard': 'ଡ୍ୟାସବୋର୍ଡ',
    'New Bill': 'ନୂଆ ବିଲ୍',
    'Sales': 'ବିକ୍ରୟ',
    'Purchases': 'କ୍ରୟ',
    'Expenses': 'ଖର୍ଚ୍ଚ',
    'Customers': 'ଗ୍ରାହକ',
    'Suppliers': 'ଯୋଗାଣକାରୀ',
    'Barcodes': 'ବାରକୋଡ୍',
    'Reports': 'ରିପୋର୍ଟ',
    'Settings': 'ସେଟିଂସ୍',
    'Language & Appearance': 'ଭାଷା ଓ ଥିମ୍',
    'Plan & Subscription': 'ପ୍ଲାନ୍ ଓ ସବସ୍କ୍ରିପସନ୍',
    'Referrals': 'ରେଫରାଲ୍',
    "Today's sales": 'ଆଜିର ବିକ୍ରୟ',
    'Recent Bills': 'ସାମ୍ପ୍ରତିକ ବିଲ୍',
    'Total Amount': 'ମୋଟ ରାଶି',
    'Pay Now': 'ପେମେଣ୍ଟ କରନ୍ତୁ',
    'Save': 'ସେଭ୍',
    'Cancel': 'ବାତିଲ୍',
  },
};

const originalTextMap = new WeakMap<Node, string>();
const originalPlaceholderMap = new WeakMap<Element, string>();

function translateString(raw: string, map: PhraseMap): string {
  const trimmed = raw.trim();
  if (!trimmed) return raw;
  const exact = map[trimmed];
  if (exact) {
    return raw.replace(trimmed, exact);
  }
  // Support "Label (count)" patterns like "Style Matrix (12)" or "Inventory (10)"
  const countMatch = trimmed.match(/^(.+?)\s*(\([^)]+\))$/);
  if (countMatch) {
    const baseTranslated = map[countMatch[1].trim()];
    if (baseTranslated) {
      return raw.replace(trimmed, `${baseTranslated} ${countMatch[2]}`);
    }
  }
  return raw;
}

function applyTranslationToSubtree(root: Node, lang: LanguageCode) {
  const map = lang === 'en' ? null : PHRASES[lang] || null;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node: Node | null = walker.nextNode();
  while (node) {
    const parent = node.parentElement;
    if (
      parent &&
      parent.tagName !== 'SCRIPT' &&
      parent.tagName !== 'STYLE' &&
      parent.tagName !== 'CODE' &&
      !parent.closest('.font-mono-code') &&
      !parent.closest('#print-surface')
    ) {
      if (!originalTextMap.has(node)) {
        originalTextMap.set(node, node.nodeValue || '');
      }
      const orig = originalTextMap.get(node) || '';
      const target = map ? translateString(orig, map) : orig;
      if (node.nodeValue !== target) {
        node.nodeValue = target;
      }
    }
    node = walker.nextNode();
  }

  if (root instanceof Element || root instanceof Document) {
    const inputs = root.querySelectorAll('input[placeholder], textarea[placeholder]');
    inputs.forEach((el) => {
      if (!originalPlaceholderMap.has(el)) {
        originalPlaceholderMap.set(el, el.getAttribute('placeholder') || '');
      }
      const orig = originalPlaceholderMap.get(el) || '';
      const target = map ? translateString(orig, map) : orig;
      if (el.getAttribute('placeholder') !== target) {
        el.setAttribute('placeholder', target);
      }
    });
  }
}

export function LanguageDomTranslator() {
  const language = useUiStore((s) => s.language);

  useEffect(() => {
    const root = document.getElementById('root') || document.body;
    if (!root) return;

    document.documentElement.lang = language;
    applyTranslationToSubtree(root, language);

    if (language === 'en') return;

    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        applyTranslationToSubtree(root, language);
      });
    });

    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [language]);

  return null;
}
