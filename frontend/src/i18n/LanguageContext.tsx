import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from '../api/client'

export type SupportedLang = 'kn' | 'hi' | 'te' | 'ta' | 'mr' | 'en'

export const LANGUAGE_OPTIONS: {
  code: SupportedLang
  nativeLabel: string
  englishName: string
  speechLocale: string
}[] = [
  { code: 'kn', nativeLabel: 'ಕನ್ನಡ', englishName: 'Kannada', speechLocale: 'kn-IN' },
  { code: 'hi', nativeLabel: 'हिन्दी', englishName: 'Hindi', speechLocale: 'hi-IN' },
  { code: 'te', nativeLabel: 'తెలుగు', englishName: 'Telugu', speechLocale: 'te-IN' },
  { code: 'ta', nativeLabel: 'தமிழ்', englishName: 'Tamil', speechLocale: 'ta-IN' },
  { code: 'mr', nativeLabel: 'मराठी', englishName: 'Marathi', speechLocale: 'mr-IN' },
  { code: 'en', nativeLabel: 'English Only', englishName: 'English Only', speechLocale: 'en-IN' },
]

// Curated multilingual translations for non-Kannada regional options (Kannada uses native kn props)
const DICT: Record<string, { hi: string; te: string; ta: string; mr: string }> = {
  "Save the harvest. Protect the farmer's income.": {
    hi: 'फसल बचाएं। किसान की आय सुरक्षित करें।',
    te: 'పంటను కాపాడండి. రైతు ఆదాయాన్ని రక్షించండి.',
    ta: 'விளைச்சலை காப்போம். விவசாயியின் வருமானத்தை பாதுகாப்போம்.',
    mr: 'पीक वाचवा. शेतकऱ्याचे उत्पन्न सुरक्षित करा.',
  },
  'Save the harvest. Protect farmer income.': {
    hi: 'फसल बचाएं। किसान की आय सुरक्षित करें।',
    te: 'పంటను కాపాడండి. రైతు ఆదాయాన్ని రక్షించండి.',
    ta: 'விளைச்சலை காப்போம். விவசாயியின் வருமானத்தை பாதுகாப்போம்.',
    mr: 'पीक वाचवा. शेतकऱ्याचे उत्पन्न सुरक्षित करा.',
  },
  'Welcome to BeleSiri': {
    hi: 'बेलेसिरी में आपका स्वागत है',
    te: 'బెలెసిరికి స్వాగతం',
    ta: 'பெலெசிரிக்கு வரவேற்கிறோம்',
    mr: 'बेलेसिरीमध्ये आपले स्वागत आहे',
  },
  "I'm a Farmer": {
    hi: 'मैं किसान हूँ',
    te: 'నేను రైతును',
    ta: 'நான் விவசாயி',
    mr: 'मी शेतकरी आहे',
  },
  "I'm a Buyer": {
    hi: 'मैं खरीदार हूँ',
    te: 'నేను కొనుగోలుదారుని',
    ta: 'நான் வாங்குபவர்',
    mr: 'मी खरेदीदार आहे',
  },
  "I'm a Hub Operator / Quality Inspector": {
    hi: 'मैं हब ऑपरेटर / गुणवत्ता निरीक्षक हूँ',
    te: 'నేను హబ్ ఆపరేటర్ / నాణ్యత తనిఖీదారుని',
    ta: 'நான் மைய இயக்குநர் / தர ஆய்வாளர்',
    mr: 'मी हब ऑपरेटर / गुणवत्ता निरीक्षक आहे',
  },
  'Continue': { hi: 'आगे बढ़ें', te: 'కొనసాగించండి', ta: 'தொடரவும்', mr: 'पुढे चला' },
  'Continue as Farmer': {
    hi: 'किसान के रूप में आगे बढ़ें',
    te: 'రైతుగా కొనసాగండి',
    ta: 'விவசாயியாக தொடரவும்',
    mr: 'शेतकरी म्हणून पुढे चला',
  },
  'Continue as Buyer': {
    hi: 'खरीदार के रूप में आगे बढ़ें',
    te: 'కొనుగోలుదారుగా కొనసాగండి',
    ta: 'வாங்குபவராக தொடரவும்',
    mr: 'खरेदीदार म्हणून पुढे चला',
  },
  'Open Hub Desk': {
    hi: 'हब डेस्क खोलें',
    te: 'హబ్ డెస్క్ తెరవండి',
    ta: 'மையப் பகுதியைத் திற',
    mr: 'हब डेस्क उघडा',
  },
  'Find suitable buyers, track market prices, and maximize your net earnings.': {
    hi: 'सही खरीदार खोजें, मंडी भाव देखें और अपनी शुद्ध कमाई बढ़ाएं।',
    te: 'సరైన కొనుగోలుదారులను కనుగొని, మార్కెట్ ధరలను చూసి నికర ఆదాయం పెంచుకోండి.',
    ta: 'சரியான வாங்குபவர்களை கண்டறிந்து, சந்தை விலையை பார்த்து நிகர வருமானத்தை உயர்த்துங்கள்.',
    mr: 'योग्य खरेदीदार शोधा, बाजारभाव पहा आणि निव्वळ उत्पन्न वाढवा.',
  },
  'Discover nearby harvests, monitor mandi trends, and procure directly.': {
    hi: 'पास की ताज़ा फसल खोजें, मंडी रुझान देखें और सीधे खरीदें।',
    te: 'సమీపంలోని తాజా పంటలను కనుగొని, మార్కెట్ ట్రెండ్ చూసి నేరుగా కొనండి.',
    ta: 'அருகிலுள்ள புதிய விளைபொருட்களை கண்டறிந்து நேரடியாக வாங்குங்கள்.',
    mr: 'जवळचे ताजे पीक शोधा, बाजार कल पहा आणि थेट खरेदी करा.',
  },
  'Farmer Desk': { hi: 'किसान डेस्क', te: 'రైతు విభాగం', ta: 'விவசாயி பகுதி', mr: 'शेतकरी विभाग' },
  'Buyer Desk': { hi: 'खरीदार डेस्क', te: 'కొనుగోలుదారు', ta: 'வாங்குபவர் பகுதி', mr: 'खरेदीदार विभाग' },
  'Hub Desk': { hi: 'हब डेस्क', te: 'హబ్ విభాగం', ta: 'மையப் பகுதி', mr: 'हब विभाग' },
  'Market Intel': { hi: 'बाज़ार विश्लेषण', te: 'మార్కెట్ విశ్లేషణ', ta: 'சந்தை ஆய்வு', mr: 'बाजार विश्लेषण' },
  'Market Intelligence': { hi: 'कृषि बाज़ार विश्लेषण', te: 'వ్యవసాయ మార్కెట్ విశ్లేషణ', ta: 'வேளாண் சந்தை ஆய்வு', mr: 'कृषी बाजार विश्लेषण' },
  'Freshness': { hi: 'ताज़गी', te: 'తాజాదనం', ta: 'புத்துணர்ச்சி', mr: 'ताजेपणा' },
  'Freshness Intelligence': { hi: 'ताज़गी विश्लेषण', te: 'తాజాదనం విశ్లేషణ', ta: 'புத்துணர்ச்சி ஆய்வு', mr: 'ताजेपणा विश्लेषण' },
  'Market Watch': { hi: 'बाज़ार सतर्कता', te: 'మార్కెట్ హెచ్చరిక', ta: 'சந்தை எச்சரிக்கை', mr: 'बाजार सतर्कता' },
  'Alerts': { hi: 'सूचनाएं', te: 'హెచ్చరికలు', ta: 'அறிவிப்புகள்', mr: 'सूचना' },
  'Switch Role': { hi: 'भूमिका बदलें', te: 'పాత్ర మార్చండి', ta: 'பங்கை மாற்று', mr: 'भूमिका बदला' },
  'Home': { hi: 'मुख्य पृष्ठ', te: 'హోమ్', ta: 'முகப்பு', mr: 'मुख्यपृष्ठ' },
  'Farmer Portal': { hi: 'किसान पोर्टल', te: 'రైతు పోర్టల్', ta: 'விவசாயி தளம்', mr: 'शेतकरी पोर्टल' },
  'Buyer Procurement Desk': { hi: 'खरीदार खरीद डेस्क', te: 'కొనుగోలుదారు విభాగం', ta: 'வாங்குபவர் கொள்முதல் பகுதி', mr: 'खरेदीदार विभाग' },
  'Welcome to BeleSiri Farmer Desk': {
    hi: 'बेलेसिरी किसान डेस्क में आपका स्वागत है',
    te: 'బెలెసిరి రైతు విభాగానికి స్వాగతం',
    ta: 'பெலெசிரி விவசாயி பகுதிக்கு வரவேற்கிறோம்',
    mr: 'बेलेसिरी शेतकरी विभागात स्वागत आहे',
  },
  'Register your harvest, compare net buyer returns after transport, and protect your income.': {
    hi: 'अपनी फसल दर्ज करें, परिवहन खर्च के बाद शुद्ध आय की तुलना करें और कमाई सुरक्षित करें।',
    te: 'మీ పంటను నమోదు చేసి, రవాణా ఖర్చు తర్వాత నికర ఆదాయాన్ని పోల్చి లాభం పొందండి.',
    ta: 'உங்கள் விளைச்சலைப் பதிவு செய்து போக்குவரத்து செலவுக்குப் பின் நிகர வருமானத்தை ஒப்பிடுங்கள்.',
    mr: 'तुमच्या पिकाची नोंदणी करा, वाहतूक खर्चानंतरच्या निव्वळ उत्पन्नाची तुलना करा.',
  },
  'Add Your Produce': { hi: 'अपनी फसल जोड़ें', te: 'మీ పంటను జోడించండి', ta: 'உங்கள் விளைச்சலை சேர்க்கவும்', mr: 'तुमचे पीक जोडा' },
  'Find Best Buyers': { hi: 'सर्वोत्तम खरीदार खोजें', te: 'ఉత్తమ కొనుగోలుదారులను వెతకండి', ta: 'சிறந்த வாங்குபவர்களைத் தேடுங்கள்', mr: 'उत्तम खरेदीदार शोधा' },
  'Track My Produce': { hi: 'मेरी फसल ट्रैक करें', te: 'నా పంట ట్రాకింగ్', ta: 'என் விளைச்சலைக் கண்காணிக்கவும்', mr: 'माझे पीक ट्रॅक करा' },
  'BeleSiri Hubs & Map': { hi: 'बेलेसिरी केंद्र व नक्शा', te: 'బెలెసిరి కేంద్రాలు & మ్యాప్', ta: 'பெலெசிரி மையங்கள் & வரைபடம்', mr: 'बेलेसिरी केंद्रे व नकाशा' },
  'My Earnings & UPI Payouts': { hi: 'मेरी कमाई और यूपीआई भुगतान', te: 'నా ఆదాయం & యూపీఐ చెల్లింపులు', ta: 'என் வருமானம் & யுபிஐ பணம்', mr: 'माझी कमाई आणि यूपीआय पेमेंट' },
  'My Earnings & Wastage Savings': { hi: 'मेरी कमाई और बचत', te: 'నా ఆదాయం & వృథా ఆదా', ta: 'என் வருமானம் & சேமிப்பு', mr: 'माझी कमाई आणि बचत' },
  'BeleSiri Crop Vision — AI Crop & Defect Screening': {
    hi: 'बेलेसिरी क्रॉप विज़न — एआई फसल और गुणवत्ता जांच',
    te: 'బెలెసిరి క్రాప్ విజన్ — ఏఐ పంట మరియు నాణ్యత పరీక్ష',
    ta: 'பெலெசிரி கிராப் விஷன் — ஏஐ பயிர் மற்றும் தர சோதனை',
    mr: 'बेलेसिरी क्रॉप व्हिजन — एआय पीक आणि गुणवत्ता तपासणी',
  },
  'BeleSiri Freshness Monitor': {
    hi: 'बेलेसिरी ताज़गी मॉनिटर',
    te: 'బెలెసిరి తాజాదనం మానిటర్',
    ta: 'பெலெசிரி புத்துணர்ச்சி கண்காணிப்பு',
    mr: 'बेलेसिरी ताजेपणा मॉनिटर',
  },
  'Direct Farm Produce Discovery & Procurement': {
    hi: 'किसानों से सीधे ताज़ी फसल की खोज और खरीद',
    te: 'రైతుల నుండి నేరుగా వ్యవసాయ ఉత్పత్తుల కొనుగోలు',
    ta: 'விவசாயிகளிடம் இருந்து நேரடி விளைபொருள் கொள்முதல்',
    mr: 'शेतकऱ्यांकडून थेट कृषी उत्पादनांची खरेदी',
  },
  'Hub Intake, Quality Grading & Consignment Dispatch': {
    hi: 'केंद्र संग्रहण, गुणवत्ता ग्रेडिंग और प्रेषण प्रबंधन',
    te: 'కేంద్రంలో స్వీకరణ, నాణ్యత గ్రేడింగ్ & రవాణా',
    ta: 'மைய சேகரிப்பு, தரப் பிரிப்பு மற்றும் அனுப்புதல்',
    mr: 'केंद्र स्वीकार, गुणवत्ता प्रतवारी आणि रवानगी',
  },
  'Post-Harvest Freshness Monitor & Spoilage Risk Control': {
    hi: 'फसल कटाई के बाद ताज़गी निगरानी और नुकसान नियंत्रण',
    te: 'కోత తర్వాత తాజాదనం అంచనా మరియు చెడిపోయే ప్రమాద నియంత్రణ',
    ta: 'அறுவடைக்குப் பிந்தைய புத்துணர்ச்சி மற்றும் வீணாகும் அபாயக் கட்டுப்பாடு',
    mr: 'कापणीनंतर ताजेपणा देखरेख आणि नासाडी नियंत्रण',
  },
  'Select Crop': { hi: 'फसल चुनें', te: 'పంటను ఎంచుకోండి', ta: 'பயிரைத் தேர்ந்தெடுக்கவும்', mr: 'पीक निवडा' },
  'Quantity (kg)': { hi: 'मात्रा (किग्रा)', te: 'పరిమాణం (కిలోలు)', ta: 'அளவு (கிலோ)', mr: 'प्रमाण (किलो)' },
  'Asking Rate (₹/kg)': { hi: 'अपेक्षित दर (₹/किग्रा)', te: 'ఆశించిన ధర (₹/కిలో)', ta: 'எதிர்பார்க்கும் விலை (₹/கிலோ)', mr: 'अपेक्षित दर (₹/किलो)' },
  'Contact Farmer': { hi: 'किसान से संपर्क करें', te: 'రైతును సంప్రదించండి', ta: 'விவசாயியைத் தொடர்பு கொள்', mr: 'शेतकऱ्याशी संपर्क साधा' },
  'Hide Contact': { hi: 'संपर्क छिपाएं', te: 'సంప్రదింపు దాచు', ta: 'தொடர்பை மறை', mr: 'संपर्क लपवा' },
  'Make Offer': { hi: 'प्रस्ताव भेजें', te: 'ఆఫర్ పంపండి', ta: 'விலை சலுகை அனுப்பு', mr: 'प्रस्ताव पाठवा' },
  'Pending Offers': { hi: 'लंबित प्रस्ताव', te: 'పెండింగ్ ఆఫర్లు', ta: 'நிலுவையில் உள்ள சலுகைகள்', mr: 'प्रलंबित प्रस्ताव' },
  'Buyer Offers': { hi: 'खरीदार के प्रस्ताव', te: 'కొనుగోలుదారు ఆఫర్లు', ta: 'வாங்குபவர் சலுகைகள்', mr: 'खरेदीदारांचे प्रस्ताव' },
  'All caught up — no unread alerts.': {
    hi: 'सभी सूचनाएं पढ़ ली गई हैं।',
    te: 'కొత్త హెచ్చరికలు ఏవీ లేవు.',
    ta: 'புதிய அறிவிப்புகள் எதுவும் இல்லை.',
    mr: 'सर्व सूचना वाचल्या आहेत.',
  },
  'BeleSiri Alerts & Updates': {
    hi: 'बेलेसिरी सूचनाएं और अपडेट',
    te: 'బెలెసిరి హెచ్చరికలు & అప్‌డేట్స్',
    ta: 'பெலெசிரி அறிவிப்புகள்',
    mr: 'बेलेसिरी सूचना आणि अपडेट्स',
  },
  'Commodity': { hi: 'फसल', te: 'పంట', ta: 'பயிர்', mr: 'पीक' },
  'Location': { hi: 'स्थान', te: 'స్థలం', ta: 'இடம்', mr: 'ठिकाण' },
  'Tomatoes': { hi: 'टमाटर', te: 'టమోటా', ta: 'தக்காளி', mr: 'टोमॅटो' },
  'Spinach': { hi: 'पालक', te: 'పాలకూర', ta: 'பசலைக்கீரை', mr: 'पालक' },
  'Chrysanthemum': { hi: 'गुलदाउदी', te: 'చామంతి', ta: 'சாமந்தி', mr: 'शेवंती' },
  'Marigold': { hi: 'गेंदा', te: 'బంతి పువ్వు', ta: 'சாமந்தி / செண்டு', mr: 'झेंडू' },
  'Jasmine': { hi: 'चमेली', te: 'మల్లె', ta: 'மல்லிகை', mr: 'मोगरा' },
  'Onions': { hi: 'प्याज', te: 'ఉల్లిపాయ', ta: 'வெங்காயம்', mr: 'कांदा' },
  'Potatoes': { hi: 'आलू', te: 'బంగాళాదుంప', ta: 'உருளைக்கிழங்கு', mr: 'बटाटा' },
  'All': { hi: 'सभी', te: 'అన్నీ', ta: 'அனைத்தும்', mr: 'सर्व' },
  'Active': { hi: 'सक्रिय', te: 'సక్రియంగా', ta: 'செயலில்', mr: 'सक्रिय' },
  'Matched': { hi: 'मेल खाए', te: 'సరిపోలినవి', ta: 'பொருந்தியவை', mr: 'जुळलेले' },
  'Sold': { hi: 'बिक गया', te: 'అమ్ముడైంది', ta: 'விற்கப்பட்டது', mr: 'विकले गेले' },
}

const DYNAMIC_PREFIX_MAP: { prefix: string; hi: string; te: string; ta: string; mr: string }[] = [
  { prefix: 'My Listings', hi: 'मेरी फसलें', te: 'నా పంటలు', ta: 'என் பட்டியல்கள்', mr: 'माझी पिके' },
  { prefix: 'Browse Produce', hi: 'फसल खोजें', te: 'పంటలు వెతకండి', ta: 'விளைச்சலைத் தேடு', mr: 'पिके शोधा' },
  { prefix: 'Demand & Matches', hi: 'मांग और मिलान', te: 'డిమాండ్ & మ్యాచ్‌లు', ta: 'தேவை & பொருத்தம்', mr: 'मागणी आणि जुळणी' },
  { prefix: 'Orders & UPI', hi: 'ऑर्डर और यूपीआई', te: 'ఆర్డర్లు & యూపీఐ', ta: 'ஆர்டர்கள் & யுபிஐ', mr: 'ऑर्डर्स आणि यूपीआय' },
  { prefix: 'Buyer Network', hi: 'खरीदार नेटवर्क', te: 'కొనుగోలుదారు నెట్‌వర్క్', ta: 'வாங்குபவர் வலையமைப்பு', mr: 'खरेदीदार नेटवर्क' },
  { prefix: 'Market Data', hi: 'बाज़ार डेटा', te: 'మార్కెట్ డేటా', ta: 'சந்தை தரவு', mr: 'बाजार डेटा' },
  { prefix: 'Market Watch', hi: 'बाज़ार सतर्कता', te: 'మార్కెట్ హెచ్చరిక', ta: 'சந்தை எச்சரிக்கை', mr: 'बाजार सतर्कता' },
  { prefix: 'Pending Offers', hi: 'लंबित प्रस्ताव', te: 'పెండింగ్ ఆఫర్లు', ta: 'நிலுவை சலுகைகள்', mr: 'प्रलंबित प्रस्ताव' },
  { prefix: 'Buyer Offers', hi: 'खरीदार प्रस्ताव', te: 'కొనుగోలుదారు ఆఫర్లు', ta: 'வாங்குபவர் சலுகைகள்', mr: 'खरेदीदार प्रस्ताव' },
  { prefix: 'Confirmed Orders', hi: 'पुष्ट ऑर्डर', te: 'నిర్ధారించిన ఆర్డర్లు', ta: 'உறுதியான ஆர்டர்கள்', mr: 'निश्चित ऑर्डर्स' },
  { prefix: 'Upload Photos', hi: 'फ़ोटो अपलोड करें', te: 'ఫోటోలు అప్‌లోడ్ చేయండి', ta: 'புகைப்படம் பதிவேற்று', mr: 'फोटो अपलोड करा' },
  { prefix: 'Track Shipments & Hubs', hi: 'शिपमेंट व हब ट्रैक करें', te: 'రవాణా & హబ్ ట్రాకింగ్', ta: 'சரக்கு & மைய கண்காணிப்பு', mr: 'वाहतूक व हब ट्रॅकिंग' },
  { prefix: 'Track My Produce', hi: 'मेरी फसल ट्रैक करें', te: 'నా పంట ట్రాకింగ్', ta: 'என் விளைச்சலைக் கண்காணிக்கவும்', mr: 'माझे पीक ट्रॅक करा' },
  { prefix: 'Quality Inspection', hi: 'गुणवत्ता जांच', te: 'నాణ్యత తనిఖీ', ta: 'தர சோதனை', mr: 'गुणवत्ता तपासणी' },
  { prefix: 'Freshness & Spoilage Alerts', hi: 'ताज़गी व खराबी अलर्ट', te: 'తాజాదనం & చెడిపోయే హెచ్చరికలు', ta: 'புத்துணர்ச்சி & கெடும் எச்சரிக்கை', mr: 'ताजेपणा व नासाडी सूचना' },
]

function translateDynamic(en: string, kn: string, lang: SupportedLang): string {
  if (lang === 'en') return ''
  if (lang === 'kn') return kn

  const direct = DICT[en]
  if (direct) return direct[lang]

  // Strip trailing count `(N)` cleanly
  const countMatch = en.match(/^(.*?)\s*\((\d+)\)$/)
  if (countMatch) {
    const base = countMatch[1].trim()
    const num = countMatch[2]
    const baseDict = DICT[base]
    if (baseDict) return `${baseDict[lang]} (${num})`
    const dynBase = DYNAMIC_PREFIX_MAP.find((d) => base.startsWith(d.prefix))
    if (dynBase) return `${dynBase[lang]} (${num})`
  }

  const dyn = DYNAMIC_PREFIX_MAP.find((d) => en.startsWith(d.prefix))
  if (dyn) return dyn[lang]

  // Clean fallback: show selected language label hint if exact phrase isn't statically mapped
  return kn || ''
}

interface LanguageContextValue {
  lang: SupportedLang
  setLang: (next: SupportedLang) => void
  translateSecondary: (en: string, kn: string) => string
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'kn',
  setLang: () => {},
  translateSecondary: (_en, kn) => kn,
})

const VALID_LANGS: SupportedLang[] = ['kn', 'hi', 'te', 'ta', 'mr', 'en']

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<SupportedLang>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('belesiri_lang') as SupportedLang | null
      if (saved && VALID_LANGS.includes(saved)) return saved
    }
    return 'kn'
  })

  useEffect(() => {
    api
      .getLanguagePreference('default')
      .then((res) => {
        const code = res.language_code as SupportedLang
        if (VALID_LANGS.includes(code)) {
          setLangState(code)
          window.localStorage.setItem('belesiri_lang', code)
        }
      })
      .catch(() => {})
  }, [])

  const setLang = (next: SupportedLang) => {
    setLangState(next)
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('belesiri_lang', next)
    }
    void api.setLanguagePreference('default', next).catch(() => {})
  }

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        translateSecondary: (en: string, kn: string) => translateDynamic(en, kn, lang),
      }}
    >
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  return useContext(LanguageContext)
}
