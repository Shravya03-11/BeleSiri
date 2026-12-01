import en from './en.json'
import hi from './hi.json'
import kn from './kn.json'
import ml from './ml.json'
import ta from './ta.json'
import te from './te.json'

export type FarmerLang = 'kn' | 'en' | 'te' | 'ta' | 'hi' | 'ml'
export type TranslationDict = typeof en

export const SUPPORTED_LANGUAGES: {
  code: FarmerLang
  native: string
  english: string
  speechCode: string
  speechLikelySupported: boolean
}[] = [
  { code: 'kn', native: 'ಕನ್ನಡ', english: 'Kannada', speechCode: 'kn-IN', speechLikelySupported: true },
  { code: 'en', native: 'English', english: 'English', speechCode: 'en-IN', speechLikelySupported: true },
  { code: 'te', native: 'తెలుగు', english: 'Telugu', speechCode: 'te-IN', speechLikelySupported: true },
  { code: 'ta', native: 'தமிழ்', english: 'Tamil', speechCode: 'ta-IN', speechLikelySupported: true },
  { code: 'hi', native: 'हिन्दी', english: 'Hindi', speechCode: 'hi-IN', speechLikelySupported: true },
  { code: 'ml', native: 'മലയാളം', english: 'Malayalam', speechCode: 'ml-IN', speechLikelySupported: true },
]

const BUNDLES: Record<FarmerLang, TranslationDict> = {
  kn,
  en,
  te,
  ta,
  hi,
  ml,
}

export function getTranslations(lang: FarmerLang): TranslationDict {
  return BUNDLES[lang] ?? en
}
