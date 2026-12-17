import React, { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { createSignToken } from '../config/constants'

const QR_TTL_MS = 10 * 60 * 1000

const MobileQrSignPanel = ({
  googleAppsScriptUrl,
  signType,
  active,
  signature,
  onSignatureCaptured,
  title = '휴대폰에서 서명하기',
  description = '아래 QR 코드를 휴대폰으로 스캔해 서명해 주세요. (10분 유효)',
  accentColor = '#0F766E'
}) => {
  const [signToken, setSignToken] = useState(createSignToken)
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [isPolling, setIsPolling] = useState(false)
  const [isExpired, setIsExpired] = useState(false)

  const mobileSignUrl = `${window.location.origin}${window.location.pathname}?view=mobile-sign&type=${encodeURIComponent(signType)}&token=${encodeURIComponent(signToken)}`

  useEffect(() => {
    let cancelled = false
    QRCode.toDataURL(mobileSignUrl, { width: 180, margin: 1 })
      .then((url) => { if (!cancelled) setQrDataUrl(url) })
      .catch((err) => console.error('로컬 QR 생성 실패:', err))
    return () => { cancelled = true }
  }, [mobileSignUrl])

  useEffect(() => {
    if (!active || !googleAppsScriptUrl || signature || isExpired) {
      setIsPolling(false)
      return undefined
    }

    const expiresAt = Date.now() + QR_TTL_MS
    setIsPolling(true)
    const interval = setInterval(async () => {
      if (Date.now() >= expiresAt) {
        clearInterval(interval)
        setIsPolling(false)
        setIsExpired(true)
        return
      }
      try {
        const response = await fetch(`${googleAppsScriptUrl}?action=getSignature&token=${encodeURIComponent(signToken)}`)
        const data = await response.json()
        if (data.result === 'success' && data.exists && data.signatureData) {
          onSignatureCaptured(data.signatureData)
          setIsPolling(false)
          clearInterval(interval)
        }
      } catch (error) {
        console.error('모바일 서명 확인 중 오류:', error)
      }
    }, 2500)

    return () => clearInterval(interval)
  }, [active, googleAppsScriptUrl, signToken, signature, isExpired, onSignatureCaptured])

  const handleRefresh = () => {
    onSignatureCaptured('')
    setIsExpired(false)
    setSignToken(createSignToken())
  }

  return (
    <div className="remote-sign-panel">
      <h4 style={{ color: accentColor }}>
        <i className="ph-fill ph-cell-tower" aria-hidden="true"></i> {title}
      </h4>
      <p>{description}</p>
      {qrDataUrl && (
        <img
          className="signature-qr"
          src={qrDataUrl}
          alt="모바일 서명 QR 코드"
          width={180}
          height={180}
        />
      )}
      {signature ? (
        <div>
          <p className="signature-ready" role="status">
            <i className="ph-fill ph-check-circle" aria-hidden="true"></i> 모바일 서명이 확인되었습니다.
          </p>
          <div style={{ width: '120px', height: '70px', margin: '0.5rem auto 0', border: '1px solid #cbd5e1', borderRadius: '4px', backgroundColor: 'white', overflow: 'hidden' }}>
            <img src={signature} alt="캡처된 모바일 서명" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
        </div>
      ) : isExpired ? (
        <p className="field-error-msg" role="alert">
          QR 유효시간(10분)이 만료되었습니다. 아래 버튼으로 새로 발급해 주세요.
        </p>
      ) : (
        <p className="signature-waiting" role="status">
          {isPolling ? '모바일 서명을 기다리고 있습니다...' : '서명 대기를 준비 중입니다...'}
        </p>
      )}
      <button
        type="button"
        className="btn-clear"
        style={{ marginTop: '0.6rem' }}
        onClick={handleRefresh}
      >
        <i className="ph-bold ph-arrows-clockwise" aria-hidden="true"></i> QR 새로고침
      </button>
    </div>
  )
}

export default MobileQrSignPanel
