import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  ExternalLink,
  IndianRupee,
  Printer,
  QrCode,
  Receipt,
  ShieldCheck,
  X,
} from 'lucide-react'
import {
  api,
  type OrderRecord,
  type PaymentRecord,
  type TransactionReceiptRecord,
} from '../api/client'
import { Bilingual } from './Bilingual'

interface UpiPaymentModalProps {
  order: OrderRecord | null
  buyerName: string
  onClose: () => void
  onPaymentSettled?: () => void
}

export function UpiPaymentModal({
  order,
  buyerName,
  onClose,
  onPaymentSettled,
}: UpiPaymentModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'BANK_TRANSFER'>('UPI')
  const [upiVpa, setUpiVpa] = useState('buyer@okaxis')
  const [distanceKm, setDistanceKm] = useState(42)
  const [payment, setPayment] = useState<PaymentRecord | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState<string>('')
  const [receipt, setReceipt] = useState<TransactionReceiptRecord | null>(null)
  const [loading, setLoading] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setPayment(null)
    setQrDataUrl('')
    setReceipt(null)
    setError(null)
  }, [order?.id])

  useEffect(() => {
    if (!payment?.upi_intent_uri) return
    QRCode.toDataURL(payment.upi_intent_uri, {
      width: 210,
      margin: 2,
      color: { dark: '#1B3B24', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''))
  }, [payment?.upi_intent_uri])

  if (!order) return null

  const handleInitiateOrder = async () => {
    setLoading(true)
    setError(null)
    try {
      const created = await api.createPaymentOrder({
        order_id: order.id,
        buyer_name: buyerName || order.buyer_name,
        payment_method: paymentMethod,
        distance_km: distanceKm,
        upi_vpa: upiVpa,
      })
      setPayment(created)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initiate payment order')
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyTestPayment = async () => {
    if (!payment) return
    setVerifying(true)
    setError(null)
    try {
      const gwPaymentId = `pay_test_${String(payment.id).padStart(5, '0')}`
      const verified = await api.verifyPayment({
        payment_id: payment.id,
        gateway_order_id: payment.gateway_order_id,
        gateway_payment_id: gwPaymentId,
        signature: payment.test_signature_preview ?? '',
      })
      setPayment(verified)
      const rcpt = await api.getTransactionReceipt(verified.id)
      setReceipt(rcpt)
      onPaymentSettled?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment signature verification failed')
    } finally {
      setVerifying(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B3B24]/45 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#D4CCB8] bg-[#FAF8F2] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#E3DCC9] pb-4">
          <div className="flex items-center gap-2.5">
            <IndianRupee className="h-5 w-5 text-[#2F6B3F]" />
            <Bilingual
              en={`UPI & Settlement · Order #${order.id}`}
              kn={`ಯುಪಿಐ ಪಾವತಿ ಮತ್ತು ಲೆಕ್ಕಪತ್ರ · ಆದೇಶ #${order.id}`}
              enClassName="text-lg font-bold text-[#1B3B24]"
              knClassName="text-xs font-medium text-[#2F6B3F]"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#D4CCB8] bg-white p-1.5 text-[#46634D]"
            aria-label="Close Payment Modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Honest Sandbox/Test Mode Disclosure */}
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <p className="font-bold">
            Test / Simulated Gateway Mode · ಪ್ರಾಯೋಗಿಕ ಪಾವತಿ ಮೋಡ್
          </p>
          <p className="mt-0.5 text-[11px]">
            BeleSiri never requests or stores your UPI PIN or bank password. Backend HMAC-SHA256
            signature verification validates settlement without moving live bank funds unless live
            gateway keys are configured.
          </p>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {error}
          </div>
        )}

        {!payment ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-[#E3DCC9] bg-white p-4 text-xs text-[#1B3B24]">
              <p className="font-bold text-sm">{order.crop_name} · {order.quantity_kg} kg</p>
              <p className="mt-1 text-[#46634D]">
                Farmer: {order.farmer_name} · Agreed rate: ₹{order.agreed_price_per_kg}/kg
              </p>
              <p className="mt-1 font-bold text-[#2F6B3F]">
                Gross Order Value: ₹{order.total_amount_inr.toFixed(2)}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-semibold text-[#46634D]">
                  Payment Method / ಪಾವತಿ ವಿಧಾನ
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as 'UPI' | 'BANK_TRANSFER')}
                  className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-white px-3 py-2 text-xs text-[#1B3B24]"
                >
                  <option value="UPI">UPI (QR & Intent)</option>
                  <option value="BANK_TRANSFER">Bank Transfer (NEFT / IMPS)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#46634D]">
                  Buyer UPI ID (for masked receipt)
                </label>
                <input
                  type="text"
                  value={upiVpa}
                  onChange={(e) => setUpiVpa(e.target.value)}
                  placeholder="buyer@okicici"
                  className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-white px-3 py-2 text-xs text-[#1B3B24]"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-[#46634D]">
                Logistics Distance (km) · ಸಾಗಣೆ ದೂರ
              </label>
              <input
                type="number"
                min={0}
                max={1000}
                value={distanceKm}
                onChange={(e) => setDistanceKm(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-[#D4CCB8] bg-white px-3 py-2 text-xs text-[#1B3B24]"
              />
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => void handleInitiateOrder()}
              className="w-full rounded-xl bg-[#2F6B3F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#235230] disabled:opacity-50"
            >
              {loading
                ? 'Generating UPI Breakdown...'
                : 'Generate Transparent Payment & UPI QR · ಪಾವತಿ ವಿವರ ಪಡೆಯಿರಿ'}
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {/* Transparent Financial Breakdown */}
            <div className="rounded-xl border border-[#E3DCC9] bg-white p-4">
              <Bilingual
                en="Transparent Deduction & Farmer Payout Breakdown"
                kn="ಪಾರದರ್ಶಕ ಪಾವತಿ ಮತ್ತು ರೈತರ ನಿವ್ವಳ ಆದಾಯ"
                enClassName="text-xs font-bold uppercase tracking-wide text-[#46634D]"
                knClassName="text-[11px]"
              />
              <div className="mt-3 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#46634D]">
                    Gross Produce Value ({payment.quantity_kg} kg × ₹{payment.price_per_kg})
                  </span>
                  <span className="font-semibold text-[#1B3B24]">
                    ₹{payment.gross_amount_inr.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-[#8C5806]">
                  <span>Transport Deduction · ಸಾಗಣೆ ವೆಚ್ಚ</span>
                  <span>− ₹{payment.transport_fee_inr.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[#8C5806]">
                  <span>Hub Handling & Grading · ನಿರ್ವಹಣೆ ವೆಚ್ಚ</span>
                  <span>− ₹{payment.handling_fee_inr.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[#8C5806]">
                  <span>Platform Facilitation (2%) · ಸೇವಾ ಶುಲ್ಕ</span>
                  <span>− ₹{payment.commission_inr.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-t border-[#E3DCC9] pt-2 text-sm font-bold text-[#1F6E43]">
                  <span>Net Farmer Payout · ರೈತರಿಗೆ ನಿವ್ವಳ ಮೊತ್ತ</span>
                  <span>₹{payment.net_farmer_payout_inr.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {payment.status !== 'PAID' ? (
              <div className="grid gap-4 rounded-xl border border-[#D4CCB8] bg-white p-4 sm:grid-cols-2">
                <div className="flex flex-col items-center justify-center rounded-xl border border-[#E3DCC9] bg-[#FAF8F2] p-3">
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt="BeleSiri Test UPI QR" className="h-44 w-44 rounded-lg" />
                  ) : (
                    <QrCode className="h-24 w-24 text-[#2F6B3F]" />
                  )}
                  <span className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-[#46634D]">
                    {payment.gateway_mode}
                  </span>
                </div>

                <div className="flex flex-col justify-between space-y-3 text-xs">
                  <div>
                    <p className="font-mono text-[11px] font-bold text-[#1B3B24]">
                      Ref: {payment.payment_ref}
                    </p>
                    <p className="mt-1 text-[#46634D]">
                      Order ID: <span className="font-mono">{payment.gateway_order_id}</span>
                    </p>
                    <p className="mt-1 text-[#46634D]">Payer VPA: {payment.upi_vpa_masked}</p>
                    <a
                      href={payment.upi_intent_uri}
                      className="mt-2 inline-flex items-center gap-1 font-semibold text-[#2F6B3F] underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open UPI App Intent URI
                    </a>
                  </div>

                  <button
                    type="button"
                    disabled={verifying}
                    onClick={() => void handleVerifyTestPayment()}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#2F6B3F] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#235230] disabled:opacity-50"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {verifying
                      ? 'Verifying HMAC Signature...'
                      : 'Verify & Settle Test Payment · ಪಾವತಿ ದೃಢೀಕರಿಸಿ'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border-2 border-[#1F6E43] bg-[#F2F8F3] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[#1F6E43]">
                    <CheckCircle2 className="h-5 w-5" />
                    <Bilingual
                      en="Verified Payment Settled & Receipt Issued"
                      kn="ಪಾವತಿ ಯಶಸ್ವಿಯಾಗಿ ದೃಢೀಕರಿಸಲ್ಪಟ್ಟಿದೆ ಮತ್ತು ರಶೀದಿ ಸಿದ್ಧವಾಗಿದೆ"
                      enClassName="text-sm font-bold"
                      knClassName="text-[11px]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#BBDDC6] bg-white px-2.5 py-1 text-xs font-semibold text-[#1B3B24]"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print
                  </button>
                </div>

                {receipt && (
                  <div className="mt-3 rounded-lg border border-[#D4E6D8] bg-white p-3.5 text-xs">
                    <div className="flex items-center justify-between font-bold text-[#1B3B24]">
                      <span className="inline-flex items-center gap-1.5">
                        <Receipt className="h-4 w-4 text-[#2F6B3F]" />
                        {receipt.receipt_number}
                      </span>
                      <span className="font-mono text-[11px] text-[#46634D]">
                        {receipt.tracking_id}
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-[#46634D]">
                      <p>Farmer: {receipt.issued_to_farmer}</p>
                      <p>Buyer: {receipt.issued_to_buyer}</p>
                      <p>Gross: ₹{receipt.gross_amount_inr.toFixed(2)}</p>
                      <p>Deductions: ₹{receipt.deductions_inr.toFixed(2)}</p>
                      <p className="font-bold text-[#1F6E43]">
                        Net Settled: ₹{receipt.net_farmer_payout_inr.toFixed(2)}
                      </p>
                      <p>Mode: {receipt.gateway_mode}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
