import { useEffect, useState } from 'react'
import { Check, Mic, MicOff, Send, Volume2, X } from 'lucide-react'
import { getTranslations, SUPPORTED_LANGUAGES, type FarmerLang } from '../i18n'

export interface VoiceDraft {
  cropName: string
  quantityKg: string
  locationName: string
  askingRate: string
}

interface VoiceAssistantProps {
  language: FarmerLang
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
  { keywords: ['ಸೇವಂತಿಗೆ', 'sevanthige', 'chrysanthemum', 'ಹೂವು'], crop: 'Chrysanthemum' },
  { keywords: ['ಟೊಮೆಟೊ', 'tomato', 'tomatoes'], crop: 'Tomato' },
  { keywords: ['ಚೆಂಡು', 'marigold'], crop: 'Marigold' },
  { keywords: ['ಮಲ್ಲಿಗೆ', 'jasmine', 'mallige'], crop: 'Jasmine' },
  { keywords: ['ಈರುಳ್ಳಿ', 'onion', 'onions'], crop: 'Onion' },
  { keywords: ['ಆಲೂಗಡ್ಡೆ', 'potato', 'potatoes'], crop: 'Potato' },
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

  const qtyMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:kg|ಕೆಜಿ|kilogram|kilo|किग्रा|కేజీ|கிலோ)/i)
  if (qtyMatch) {
    next.quantityKg = qtyMatch[1]
  } else {
    const nums = text.match(/\d+(?:\.\d+)?/g)
    if (nums && nums.length > 0 && Number(nums[0]) >= 25) {
      next.quantityKg = nums[0]
    }
  }

  const rateMatch = text.match(
    /(?:₹|rs\.?|rupees?|ರೂಪಾಯಿ|ದರ|rate|दर)\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:₹|rs\.?|rupees?|ರೂಪಾಯಿ|per kg)/i
  )
  if (rateMatch) {
    next.askingRate = rateMatch[1] || rateMatch[2]
  }

  return next
}

export function VoiceAssistant({ language, onApplyDraft }: VoiceAssistantProps) {
  const [open, setOpen] = useState(false)
  const [listening, setListening] = useState(false)
  const [inputText, setInputText] = useState('')
  const [draft, setDraft] = useState<VoiceDraft>({
    cropName: '',
    quantityKg: '',
    locationName: '',
    askingRate: '',
  })
  const [messages, setMessages] = useState<{ role: 'assistant' | 'farmer'; text: string }[]>([])

  const t = getTranslations(language)
  const langMeta = SUPPORTED_LANGUAGES.find((l) => l.code === language) ?? SUPPORTED_LANGUAGES[0]

  const speechApiAvailable =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
          .webkitSpeechRecognition
    )

  useEffect(() => {
    setMessages([{ role: 'assistant', text: t.voiceGreeting }])
  }, [t.voiceGreeting])

  const speakOut = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = langMeta.speechCode
    utter.rate = 0.95
    window.speechSynthesis.speak(utter)
  }

  const handleUtterance = (utterance: string) => {
    const clean = utterance.trim()
    if (!clean) return

    const updated = parseSpokenText(clean, draft)
    setDraft(updated)

    let reply = t.voiceReadyMsg
    if (!updated.cropName || !updated.quantityKg) {
      reply = t.voiceGreeting
    } else if (!updated.locationName) {
      reply = t.voiceAskLocation
    } else if (!updated.askingRate) {
      updated.askingRate = '11'
      setDraft({ ...updated })
      reply = t.voiceReadyMsg
    }

    setMessages((prev) => [
      ...prev,
      { role: 'farmer', text: clean },
      { role: 'assistant', text: reply },
    ])
    speakOut(reply)
  }

  const startMic = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike
      webkitSpeechRecognition?: new () => SpeechRecognitionLike
    }
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition
    if (!Recognition) {
      setMessages((prev) => [...prev, { role: 'assistant', text: t.voiceUnsupported }])
      speakOut(t.voiceUnsupported)
      return
    }

    const recognition = new Recognition()
    recognition.lang = langMeta.speechCode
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
          speakOut(t.voiceGreeting)
        }}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-xl bg-[#2F6B3F] px-5 py-3.5 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(27,59,36,0.28)] transition hover:bg-[#245331]"
      >
        <Mic className="h-5 w-5" />
        <span>{t.voiceButton}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1B3B24]/35 p-4 backdrop-blur-[2px] sm:items-center">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#D4CCB8] bg-[#FAF8F2] shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E5DEC9] bg-white px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EBF4EC] text-[#2F6B3F]">
                  <Volume2 className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-[#1B3B24]">{t.voiceTitle}</h3>
                  <p className="text-[11px] text-[#5A6D5E]">
                    {t.voiceSubtitle} ({langMeta.native})
                  </p>
                </div>
              </div>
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

            {!speechApiAvailable && (
              <div className="border-b border-[#E8DFC8] bg-[#FCF7EA] px-5 py-2 text-[11px] text-[#755A21]">
                {t.voiceUnsupported}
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
                  {m.text}
                </div>
              ))}
            </div>

            <div className="border-t border-[#E5DEC9] bg-[#F5F1E8] px-5 py-3">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleUtterance('ನನ್ನ ಬಳಿ 500 ಕೆಜಿ ಸೇವಂತಿಗೆ ಹೂವಿದೆ ಚಿಕ್ಕಬಳ್ಳಾಪುರ ದರ 11')}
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
                <div className="text-xs font-medium text-[#1B3B24]">
                  {draft.quantityKg} kg · {draft.cropName} · {draft.locationName} (₹
                  {draft.askingRate || '11'}/kg)
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onApplyDraft({ ...draft, askingRate: draft.askingRate || '11' }, true)
                    setOpen(false)
                  }}
                  className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#2F6B3F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#245331]"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{t.voiceConfirmBtn}</span>
                </button>
              </div>
            )}

            <div className="flex items-center gap-2 border-t border-[#E5DEC9] bg-white px-4 py-3">
              <button
                type="button"
                onClick={startMic}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white transition ${
                  listening ? 'animate-pulse bg-[#B84A39]' : 'bg-[#2F6B3F] hover:bg-[#245331]'
                }`}
                aria-label="Speak"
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
                placeholder={t.voicePlaceholder}
                className="flex-1 rounded-lg border border-[#D4CCB8] bg-[#FAF8F2] px-3 py-2 text-xs text-[#1B3B24] focus:border-[#2F6B3F] focus:bg-white focus:outline-none"
              />

              <button
                type="button"
                onClick={() => {
                  handleUtterance(inputText)
                  setInputText('')
                }}
                aria-label="Send"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4E2D4] bg-[#F4F8F4] text-[#2F6B3F] hover:bg-[#E7F0E7]"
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
