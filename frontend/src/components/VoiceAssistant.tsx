import { useEffect, useState } from 'react'
import { Check, Mic, MicOff, Send, Volume2, X } from 'lucide-react'
import { LANGUAGE_OPTIONS, useLanguage } from '../i18n/LanguageContext'
import { Bilingual } from './Bilingual'

export interface VoiceDraft {
  cropName: string
  quantityKg: string
  locationName: string
  askingRate: string
}

interface VoiceAssistantProps {
  onApplyDraft: (draft: VoiceDraft, autoSubmitAndFind?: boolean) => void
}

interface SpeechRecognitionAlternative {
  transcript: string
}
interface SpeechRecognitionResult {
  0: SpeechRecognitionAlternative
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResult>
}
interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

const KNOWN_HUBS = [
  { keywords: ['chikkaballapur', 'ಚಿಕ್ಕಬಳ್ಳಾಪುರ'], hub: 'Chikkaballapur' },
  { keywords: ['devanahalli', 'ದೇವನಹಳ್ಳಿ'], hub: 'Devanahalli' },
  { keywords: ['doddaballapur', 'ದೊಡ್ಡಬಳ್ಳಾಪುರ'], hub: 'Doddaballapur' },
  { keywords: ['bengaluru', 'bangalore', 'ಬೆಂಗಳೂರು'], hub: 'Bengaluru' },
  { keywords: ['kolar', 'ಕೋಲಾರ'], hub: 'Kolar' },
  { keywords: ['mandya', 'ಮಂಡ್ಯ'], hub: 'Mandya' },
  { keywords: ['madanapalle', 'ಮದನಪಲ್ಲೆ'], hub: 'Madanapalle' },
]

const KNOWN_CROPS = [
  { keywords: ['ಸೇವಂತಿಗೆ', 'sevanthige', 'chrysanthemum', 'ಹೂವು', 'गुलदाउदी', 'చామంతి', 'சாமந்தி', 'शेवंती'], crop: 'Chrysanthemum' },
  { keywords: ['ಟೊಮೆಟೊ', 'tomato', 'tomatoes', 'टमाटर', 'టమోటా', 'தக்காளி', 'टोमॅटो'], crop: 'Tomato' },
  { keywords: ['ಪಾಲಕ್', 'spinach', 'पालक', 'పాలకూర', 'பசலைக்கீரை'], crop: 'Spinach' },
  { keywords: ['ಚೆಂಡು', 'marigold', 'गेंदा', 'బంతి', 'झेंडू'], crop: 'Marigold' },
  { keywords: ['ಮಲ್ಲಿಗೆ', 'jasmine', 'mallige', 'चमेली', 'మల్లె', 'மல்லிகை', 'मोगरा'], crop: 'Jasmine' },
  { keywords: ['ಈರುಳ್ಳಿ', 'onion', 'onions', 'प्याज', 'ఉల్లిపాయ', 'வெங்காயம்', 'कांदा'], crop: 'Onion' },
  { keywords: ['ಆಲೂಗಡ್ಡೆ', 'potato', 'potatoes', 'आलू', 'బంగాళాదుంప', 'உருளைக்கிழங்கு', 'बटाटा'], crop: 'Potato' },
]

function parseSpokenText(text: string, current: VoiceDraft): VoiceDraft {
  const lower = text.toLowerCase()
  const next = { ...current }

  for (const item of KNOWN_CROPS) {
    if (item.keywords.some((k) => lower.includes(k))) {
      next.cropName = item.crop
      break
    }
  }

  for (const item of KNOWN_HUBS) {
    if (item.keywords.some((k) => lower.includes(k))) {
      next.locationName = item.hub
      break
    }
  }

  const qtyMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:kg|ಕೆಜಿ|kilogram|kilo)/i)
  if (qtyMatch) {
    next.quantityKg = qtyMatch[1]
  } else {
    const nums = text.match(/\d+(?:\.\d+)?/g)
    if (nums && nums.length > 0 && Number(nums[0]) >= 25) {
      next.quantityKg = nums[0]
    }
  }

  const rateMatch = text.match(
    /(?:₹|rs\.?|rupees?|ರೂಪಾಯಿ|ದರ|rate)\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:₹|rs\.?|rupees?|ರೂಪಾಯಿ|per kg)/i
  )
  if (rateMatch) {
    next.askingRate = rateMatch[1] || rateMatch[2]
  }

  return next
}

export function VoiceAssistant({ onApplyDraft }: VoiceAssistantProps) {
  const { lang } = useLanguage()
  const [open, setOpen] = useState(false)
  const [listening, setListening] = useState(false)
  const [speechLang, setSpeechLang] = useState<string>('kn-IN')

  useEffect(() => {
    const matched = LANGUAGE_OPTIONS.find((l) => l.code === lang)
    if (matched) setSpeechLang(matched.speechLocale)
  }, [lang])
  const [inputText, setInputText] = useState('')
  const [draft, setDraft] = useState<VoiceDraft>({
    cropName: '',
    quantityKg: '',
    locationName: '',
    askingRate: '',
  })
  const [messages, setMessages] = useState<{ role: 'assistant' | 'farmer'; en: string; kn: string }[]>([
    {
      role: 'assistant',
      en: 'Tell me your crop, quantity in kg, location, and expected rate.',
      kn: 'ನಿಮ್ಮ ಬಳಿ ಯಾವ ಬೆಳೆ, ಎಷ್ಟು ಕೆಜಿ ಇದೆ, ಯಾವ ಊರು ಮತ್ತು ಎಷ್ಟು ದರ ಎಂದು ಹೇಳಿ.',
    },
  ])

  const speechApiAvailable =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
          .webkitSpeechRecognition
    )

  const speakOut = (text: string, locale: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = locale
    utter.rate = 0.95
    window.speechSynthesis.speak(utter)
  }

  const handleUtterance = (utterance: string) => {
    const clean = utterance.trim()
    if (!clean) return

    const updated = parseSpokenText(clean, draft)
    setDraft(updated)

    let enReply = ''
    let knReply = ''

    if (!updated.cropName || !updated.quantityKg) {
      enReply = 'Please mention your crop name and quantity in kg (e.g. 500 kg chrysanthemum).'
      knReply = 'ದಯವಿಟ್ಟು ಬೆಳೆಯ ಹೆಸರು ಮತ್ತು ಕೆಜಿ ಪ್ರಮಾಣವನ್ನು ಹೇಳಿ (ಉದಾ: 500 ಕೆಜಿ ಸೇವಂತಿಗೆ).'
    } else if (!updated.locationName) {
      enReply = `Understood: ${updated.quantityKg} kg ${updated.cropName}. Which town or village are you selling from?`
      knReply = `ನಿಮ್ಮ ಬಳಿ ${updated.quantityKg} ಕೆಜಿ ${updated.cropName} ಇದೆ ಎಂದು ಅರ್ಥವಾಯಿತು. ಯಾವ ಊರಿನಿಂದ ಮಾರಾಟ ಮಾಡಬೇಕು?`
    } else {
      if (!updated.askingRate) updated.askingRate = '11'
      setDraft({ ...updated })
      enReply = `Ready: ${updated.quantityKg} kg ${updated.cropName} from ${updated.locationName} at ₹${updated.askingRate}/kg. Confirm below to save and find buyers.`
      knReply = `ಸಿದ್ಧವಾಗಿದೆ: ${updated.locationName} ದಿಂದ ${updated.quantityKg} ಕೆಜಿ ${updated.cropName} (₹${updated.askingRate}/ಕೆಜಿ). ಉಳಿಸಲು ಕೆಳಗೆ ದೃಢೀಕರಿಸಿ.`
    }

    setMessages((prev) => [
      ...prev,
      { role: 'farmer', en: clean, kn: '' },
      { role: 'assistant', en: enReply, kn: knReply },
    ])
    speakOut(speechLang === 'kn-IN' ? knReply : enReply, speechLang)
  }

  const startMic = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike
      webkitSpeechRecognition?: new () => SpeechRecognitionLike
    }
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition
    if (!Recognition) {
      const enWarn = 'Microphone speech recognition is not supported in this browser. Please type or tap an example below.'
      const knWarn = 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಲಭ್ಯವಿಲ್ಲ. ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ ಅಥವಾ ಉದಾಹರಣೆ ಒತ್ತಿ.'
      setMessages((prev) => [...prev, { role: 'assistant', en: enWarn, kn: knWarn }])
      speakOut(speechLang === 'kn-IN' ? knWarn : enWarn, speechLang)
      return
    }

    const recognition = new Recognition()
    recognition.lang = speechLang
    recognition.interimResults = false
    recognition.maxAlternatives = 1

    setListening(true)
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? ''
      setListening(false)
      handleUtterance(transcript)
    }
    recognition.onerror = () => setListening(false)
    recognition.onend = () => setListening(false)
    recognition.start()
  }

  const readyToApply = Boolean(draft.cropName && draft.quantityKg && draft.locationName)

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true)
          speakOut(
            'ನಿಮ್ಮ ಬಳಿ ಯಾವ ಬೆಳೆ, ಎಷ್ಟು ಕೆಜಿ ಇದೆ ಎಂದು ಹೇಳಿ.',
            'kn-IN'
          )
        }}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-2xl bg-[#2F6B3F] px-4 py-3 text-left text-white shadow-[0_10px_28px_rgba(27,59,36,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#245331] active:scale-[0.98]"
      >
        <Mic className="h-5 w-5 shrink-0" />
        <Bilingual
          en="BeleSiri Voice"
          kn="ಬೆಳೆಸಿರಿ ಧ್ವನಿ ಸಹಾಯಕ"
          enClassName="text-xs font-semibold text-white"
          knClassName="text-[10px] text-white/85"
        />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1B3B24]/35 p-4 backdrop-blur-[2px] sm:items-center">
          <div className="animate-modal-pop w-full max-w-md overflow-hidden rounded-2xl border border-[#D4CCB8] bg-[#FAF8F2] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5DEC9] bg-white px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF4EC] text-[#2F6B3F]">
                  <Volume2 className="h-4 w-4" />
                </span>
                <Bilingual
                  en="BeleSiri Voice Assistant"
                  kn="ಬೆಳೆಸಿರಿ ಧ್ವನಿ ಸಹಾಯಕ"
                  enClassName="text-sm font-semibold text-[#1B3B24]"
                  knClassName="text-[11px]"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Voice recognition language"
                  value={speechLang}
                  onChange={(e) => setSpeechLang(e.target.value)}
                  className="rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-2 py-1 text-[10px] font-semibold text-[#1B3B24] focus:outline-none"
                >
                  {LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.speechLocale} value={opt.speechLocale}>
                      Mic: {opt.nativeLabel}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
                  }}
                  aria-label="Close"
                  className="rounded-lg p-1.5 text-[#5A6D5E] hover:bg-[#F2EDE3]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {!speechApiAvailable && (
              <div className="border-b border-[#E8DFC8] bg-[#FCF7EA] px-5 py-2 text-[11px] text-[#755A21]">
                Browser microphone API unavailable here — type or tap an example below. · ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಮೈಕ್ ಲಭ್ಯವಿಲ್ಲ, ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.
              </div>
            )}

            <div className="max-h-56 space-y-2.5 overflow-y-auto px-5 py-4">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === 'assistant'
                      ? 'border border-[#DCE5DA] bg-white text-[#1B3B24]'
                      : 'ml-8 bg-[#2F6B3F] text-white'
                  }`}
                >
                  <div>{m.en}</div>
                  {m.kn && (
                    <div className="font-kannada mt-1 text-[11px] text-[#3B6247]">{m.kn}</div>
                  )}
                </div>
              ))}
            </div>

            <div className="border-t border-[#E5DEC9] bg-[#F5F1E8] px-5 py-3">
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#5A6D5E]">
                Quick Voice Examples · ತ್ವರಿತ ಉದಾಹರಣೆಗಳು
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    handleUtterance('ನನ್ನ ಬಳಿ 500 ಕೆಜಿ ಸೇವಂತಿಗೆ ಹೂವಿದೆ ಚಿಕ್ಕಬಳ್ಳಾಪುರ ದರ 11')
                  }
                  className="rounded-lg border border-[#D4CCB8] bg-white px-2.5 py-1 text-[11px] text-[#1B3B24] hover:border-[#2F6B3F]"
                >
                  500 ಕೆಜಿ ಸೇವಂತಿಗೆ · ಚಿಕ್ಕಬಳ್ಳಾಪುರ
                </button>
                <button
                  type="button"
                  onClick={() => handleUtterance('500 kg chrysanthemum Chikkaballapur rate 11')}
                  className="rounded-lg border border-[#D4CCB8] bg-white px-2.5 py-1 text-[11px] text-[#1B3B24] hover:border-[#2F6B3F]"
                >
                  500 kg Chrysanthemum · Chikkaballapur
                </button>
              </div>
            </div>

            {readyToApply && (
              <div className="border-t border-[#D4E2D4] bg-[#EEF6EE] px-5 py-3">
                <div className="text-xs font-semibold text-[#1B3B24]">
                  {draft.quantityKg} kg · {draft.cropName} · {draft.locationName} (₹
                  {draft.askingRate || '11'}/kg)
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onApplyDraft({ ...draft, askingRate: draft.askingRate || '11' }, true)
                    setOpen(false)
                  }}
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2F6B3F] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#245331] active:scale-[0.98]"
                >
                  <Check className="h-4 w-4 shrink-0" />
                  <Bilingual
                    en="Confirm, Save & Find Buyers"
                    kn="ದೃಢೀಕರಿಸಿ, ಉಳಿಸಿ ಮತ್ತು ಖರೀದಿದಾರರನ್ನು ಹುಡುಕಿ"
                    inline
                    knClassName="text-white/85"
                  />
                </button>
              </div>
            )}

            <div className="flex items-center gap-2 border-t border-[#E5DEC9] bg-white px-4 py-3">
              <button
                type="button"
                onClick={startMic}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white transition ${
                  listening ? 'animate-pulse bg-[#B84A39]' : 'bg-[#2F6B3F] hover:bg-[#245331]'
                }`}
                aria-label="Speak into microphone"
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleUtterance(inputText)
                    setInputText('')
                  }
                }}
                placeholder="Speak or type crop details · ಮಾತನಾಡಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ..."
                className="flex-1 rounded-xl border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-2 text-xs text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
              />

              <button
                type="button"
                onClick={() => {
                  handleUtterance(inputText)
                  setInputText('')
                }}
                aria-label="Send"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4E2D4] bg-[#F4F8F4] text-[#2F6B3F] hover:bg-[#E7F0E7]"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
