import { useState } from 'react'
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Eye,
  Info,
  RefreshCw,
  ScanSearch,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import { api, type CropVisionAnalysisResult } from '../api/client'
import { Bilingual } from './Bilingual'

const COMMODITY_CHOICES = [
  'Spinach',
  'Tomato',
  'Chrysanthemum',
  'Marigold',
  'Jasmine',
  'Onion',
  'Potato',
  'Banana',
  'Mango',
  'Brinjal',
  'Cabbage',
  'Cauliflower',
  'Carrot',
  'Okra',
  'Grapes',
  'Pomegranate',
  'Rice',
  'Toor Dal',
]

interface CropVisionCardProps {
  listingId?: number | null
  imageRole?: 'farmer_upload' | 'hub_inspection'
  initialCropHint?: string
  onResultReady?: (res: CropVisionAnalysisResult, firstImageDataUrl: string) => void
  onCropConfirmed?: (confirmedCrop: string, res: CropVisionAnalysisResult) => void
}

export function CropVisionCard({
  listingId = null,
  imageRole = 'farmer_upload',
  initialCropHint = '',
  onResultReady,
  onCropConfirmed,
}: CropVisionCardProps) {
  const [photos, setPhotos] = useState<{ dataUrl: string; angle: string }[]>([])
  const [cropHint, setCropHint] = useState(initialCropHint)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<CropVisionAnalysisResult | null>(null)
  const [correctedCrop, setCorrectedCrop] = useState('')
  const [confirmedState, setConfirmedState] = useState(false)

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 4 - photos.length)
    if (files.length === 0) return

    const readOne = (file: File, idx: number) =>
      new Promise<{ dataUrl: string; angle: string }>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            const angles = ['Front / Top Crate View', 'Side Close-up', 'Leaf / Skin Detail', 'Packaging View']
            resolve({
              dataUrl: reader.result,
              angle: angles[(photos.length + idx) % angles.length],
            })
          } else {
            reject(new Error('Invalid image file'))
          }
        }
        reader.onerror = () => reject(new Error('Failed to read image'))
        reader.readAsDataURL(file)
      })

    try {
      const added = await Promise.all(files.map(readOne))
      setPhotos((prev) => [...prev, ...added].slice(0, 4))
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load image')
    }
  }

  const runVisionAnalysis = async () => {
    if (photos.length === 0) {
      setError('Upload at least 1 produce photograph before running Crop Vision.')
      return
    }
    setAnalyzing(true)
    setError(null)
    setConfirmedState(false)
    try {
      const res = await api.analyzeCropVision({
        images: photos.map((p) => p.dataUrl),
        crop_hint: cropHint.trim() || undefined,
        listing_id: listingId,
        image_role: imageRole,
        angle_labels: photos.map((p) => p.angle),
      })
      setResult(res)
      setCorrectedCrop(res.detected_crop)
      onResultReady?.(res, photos[0].dataUrl)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Crop Vision analysis failed')
    } finally {
      setAnalyzing(false)
    }
  }

  const handleConfirm = async (useCorrected: boolean) => {
    if (!result) return
    const targetCrop = useCorrected ? correctedCrop.trim() || result.detected_crop : result.detected_crop
    if (listingId) {
      try {
        await api.confirmVisionCrop({
          recognition_id: result.recognition_id,
          listing_id: listingId,
          confirmed_crop: targetCrop,
          variety: result.detected_variety,
        })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not save crop confirmation')
        return
      }
    }
    setConfirmedState(true)
    onCropConfirmed?.(targetCrop, result)
  }

  return (
    <div className="rounded-2xl border border-[#CFE0D0] bg-[#F7FAF7] p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2F6B3F] text-white">
            <Eye className="h-5 w-5" />
          </span>
          <div>
            <Bilingual
              en="BeleSiri Crop Vision — AI Crop & Defect Screening"
              kn="ಬೆಳೆಸಿರಿ ಕ್ರಾಪ್ ವಿಷನ್ — ಎಐ ಬೆಳೆ ಗುರುತಿಸುವಿಕೆ ಮತ್ತು ಗುಣಮಟ್ಟ ಪರೀಕ್ಷೆ"
              enClassName="text-base font-bold text-[#1B3B24]"
              knClassName="text-xs font-medium text-[#2F6B3F]"
            />
            <p className="mt-0.5 text-[11px] text-[#46634D]">
              Upload 1–4 angles. Uses real ONNX CLIP computer-vision screening across Vegetables, Fruits, Flowers, Grains &amp; Pulses.
            </p>
          </div>
        </div>

        <span className="rounded-full border border-[#BBDDC6] bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#1F6E43]">
          Preliminary AI Screening
        </span>
      </div>

      {/* Upload & Angle Preview Row */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#2F6B3F] bg-white px-4 py-2 text-xs font-semibold text-[#1B3B24] transition hover:bg-[#EDF5EE]">
          <Camera className="h-4 w-4 text-[#2F6B3F]" />
          <Bilingual
            en={`Upload Photos (${photos.length}/4)`}
            kn="ಬೆಳೆ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ"
            inline
          />
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={handleFilesSelected}
            className="hidden"
          />
        </label>

        <select
          value={cropHint}
          onChange={(e) => setCropHint(e.target.value)}
          className="rounded-xl border border-[#D4CCB8] bg-white px-3 py-2 text-xs text-[#1B3B24]"
        >
          <option value="">Auto-detect Crop via AI · ಸ್ವಯಂ ಗುರುತಿಸಿ</option>
          {COMMODITY_CHOICES.map((c) => (
            <option key={c} value={c}>
              Hint: {c}
            </option>
          ))}
        </select>

        <button
          type="button"
          disabled={analyzing || photos.length === 0}
          onClick={() => void runVisionAnalysis()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2F6B3F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#235230] disabled:opacity-50"
        >
          {analyzing ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ScanSearch className="h-3.5 w-3.5" />
          )}
          <Bilingual
            en={analyzing ? 'Analyzing Image...' : 'Analyze with Crop Vision'}
            kn={analyzing ? 'ವಿಶ್ಲೇಷಿಸಲಾಗುತ್ತಿದೆ...' : 'ಎಐ ಪರೀಕ್ಷೆ ನಡೆಸಿ'}
            inline
            knClassName="text-white/85"
          />
        </button>
      </div>

      {photos.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {photos.map((p, idx) => (
            <div
              key={`${p.angle}-${idx}`}
              className="relative overflow-hidden rounded-xl border border-[#D4CCB8] bg-white"
            >
              <img src={p.dataUrl} alt={p.angle} className="h-24 w-full object-cover" />
              <div className="flex items-center justify-between px-2 py-1 text-[10px] text-[#46634D]">
                <span className="truncate">{p.angle}</span>
                <button
                  type="button"
                  onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Remove photo"
                  className="text-red-600 hover:text-red-800"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* AI Inspection Result Card */}
      {result && (
        <div className="mt-4 space-y-3 rounded-2xl border border-[#C6DEC8] bg-white p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] pb-2.5">
            <div>
              <Bilingual
                en="AI Crop Vision – Inspection Result"
                kn="ಎಐ ಕ್ರಾಪ್ ವಿಷನ್ – ಪ್ರಾಥಮಿಕ ತಪಾಸಣೆ ವರದಿ"
                enClassName="text-sm font-bold text-[#1B3B24]"
                knClassName="text-[11px] font-medium text-[#2F6B3F]"
              />
              <p className="font-mono text-[10px] text-[#6A7F6E]">
                {result.model_name} ({result.runtime}) · {new Date(result.analyzed_at).toLocaleString()}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {result.preliminary_grade ? (
                <span className="rounded-lg border border-[#BBDDC6] bg-[#E8F4EC] px-2.5 py-1 text-xs font-bold text-[#1F6E43]">
                  Preliminary Grade {result.preliminary_grade}
                </span>
              ) : (
                <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
                  Uncertain · ಮಾನವ ಪರಿಶೀಲನೆ ಅಗತ್ಯ
                </span>
              )}
            </div>
          </div>

          <div className="grid gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-xl bg-[#FAF8F2] p-3">
              <span className="text-[10px] font-semibold uppercase text-[#6A7F6E]">
                Detected Crop · ಗುರುತಿಸಿದ ಬೆಳೆ
              </span>
              <p className="mt-0.5 text-sm font-bold text-[#1B3B24]">{result.detected_crop}</p>
              <p className="text-[11px] text-[#46634D]">Variety: {result.detected_variety}</p>
            </div>

            <div className="rounded-xl bg-[#FAF8F2] p-3">
              <span className="text-[10px] font-semibold uppercase text-[#6A7F6E]">
                Visible Condition · ಗೋಚರ ಸ್ಥಿತಿ
              </span>
              <p className="mt-0.5 text-sm font-bold text-[#1B3B24]">{result.visible_condition}</p>
              <p className="text-[11px] text-[#46634D]">
                Quality: {result.estimated_visual_quality}
                {result.estimated_damage_pct !== null
                  ? ` · Est. damage ${result.estimated_damage_pct}%`
                  : ' · Damage % unclear'}
              </p>
            </div>

            <div className="rounded-xl bg-[#FAF8F2] p-3">
              <span className="text-[10px] font-semibold uppercase text-[#6A7F6E]">
                Model Confidence · ವಿಶ್ವಾಸಾರ್ಹತೆ
              </span>
              <p className="mt-0.5 text-sm font-bold text-[#2F6B3F]">{result.confidence_pct}%</p>
              <p className="text-[11px] text-[#46634D]">
                {result.uncertain
                  ? 'Low margin — manual check advised'
                  : `Group: ${result.evaluation_criteria.group}`}
              </p>
            </div>
          </div>

          {/* Visible Defects Chips */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-semibold text-[#46634D]">Visible Indicators / ದೋಷಗಳು:</span>
            {result.visible_defects.map((d) => (
              <span
                key={d}
                className="rounded-full border border-[#E3DCC9] bg-[#FAF8F2] px-2.5 py-0.5 font-medium text-[#1B3B24]"
              >
                {d}
              </span>
            ))}
          </div>

          {result.secondary_commodities.length > 0 && (
            <div className="rounded-xl border border-[#DCE5D5] bg-[#F5F9F5] p-2.5 text-[11px] text-[#35533C]">
              <strong>Other possible commodities in image:</strong>{' '}
              {result.secondary_commodities
                .map((s) => `${s.commodity} (${Math.round(s.confidence * 100)}%)`)
                .join(' · ')}
            </div>
          )}

          <div
            className={`flex items-start gap-2 rounded-xl p-3 text-xs ${
              result.manual_inspection_recommended
                ? 'border border-amber-200 bg-amber-50 text-amber-900'
                : 'border border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            {result.manual_inspection_recommended ? (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <div>
              <p className="font-semibold">Recommendation: {result.recommendation}</p>
              <p className="mt-1 text-[11px] opacity-85">{result.disclaimer}</p>
            </div>
          </div>

          {/* Farmer Confirmation or Manual Correction Strip */}
          {imageRole === 'farmer_upload' && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE0] pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleConfirm(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2F6B3F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#235230]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Confirm "{result.detected_crop}" · ದೃಢೀಕರಿಸಿ
                </button>
                <span className="text-[11px] text-[#6A7F6E]">or correct:</span>
                <input
                  type="text"
                  value={correctedCrop}
                  onChange={(e) => setCorrectedCrop(e.target.value)}
                  className="w-36 rounded-lg border border-[#D4CCB8] bg-white px-2.5 py-1 text-xs text-[#1B3B24]"
                />
                <button
                  type="button"
                  onClick={() => void handleConfirm(true)}
                  className="rounded-xl border border-[#2F6B3F] bg-white px-3 py-1.5 text-xs font-semibold text-[#2F6B3F]"
                >
                  Apply Correction · ತಿದ್ದುಪಡಿ
                </button>
              </div>
              {confirmedState && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1F6E43]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Crop confirmed for listing &amp; freshness estimation
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
