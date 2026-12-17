import React, { useState } from 'react'
import SignaturePad from './SignaturePad'
import { saveSignature } from '../services/apiClient'
import { DOC_TEMPLATES } from '../config/constants'

const MobileSignView = () => {
  const params = new URLSearchParams(window.location.search)
  const token = params.get('token') || ''
  const type = params.get('type') || 'onboarding'

  const [signature, setSignature] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDone, setIsDone] = useState(false)

  const docTemplates = type === 'register'
    ? [
        { key: 'consent', label: '개인정보 동의서', id: DOC_TEMPLATES.consent },
        { key: 'training', label: '안전보건교육', id: DOC_TEMPLATES.training },
        { key: 'privacy', label: '개인정보서약서', id: DOC_TEMPLATES.privacy }
      ]
    : type === 'onboarding'
      ? [
          { key: 'training', label: '안전보건교육', id: DOC_TEMPLATES.training },
          { key: 'privacy', label: '개인정보서약서', id: DOC_TEMPLATES.privacy }
        ]
      : [
          { key: 'resignation', label: '사직원', id: DOC_TEMPLATES.resignation },
          { key: 'securityOff', label: '보안서약서', id: DOC_TEMPLATES.securityOff }
        ]

  const handleSubSignature = async () => {
    if (!token) {
      setErrorMsg('유효한 서명 세션이 아닙니다. PC 화면의 QR 코드를 다시 스캔해 주세요.')
      return
    }
    if (!signature) {
      setErrorMsg('위 서명 영역에 먼저 서명을 입력해 주세요.')
      return
    }
    setErrorMsg('')
    setIsSubmitting(true)
    try {
      const result = await saveSignature({
        action: 'saveSignatureOnly',
        token,
        signature
      })
      if (result.result === 'success') {
        setIsDone(true)
      } else {
        setErrorMsg(`서명 저장 오류: ${result.message}`)
      }
    } catch (e) {
      console.error(e)
      setErrorMsg(`서버 통신 중 오류가 발생했습니다. (${e.message || '네트워크 확인'})`)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!token) {
    return (
      <main style={{ textAlign: 'center', padding: '3rem 1.5rem', maxWidth: '480px', margin: '0 auto' }}>
        <h1 style={{ color: '#B91C1C', fontSize: '1.5rem', marginBottom: '0.75rem' }}>유효하지 않은 서명 링크</h1>
        <p style={{ color: 'var(--text-muted)' }}>PC 화면의 QR 코드를 다시 스캔하거나 새 링크를 요청해 주세요.</p>
      </main>
    )
  }

  if (isDone) {
    return (
      <main style={{ textAlign: 'center', padding: '3rem 1.5rem', animation: 'fadeIn 0.5s ease' }}>
        <i className="ph-fill ph-check-circle" aria-hidden="true" style={{ fontSize: '5rem', color: '#10B981', marginBottom: '1.5rem', display: 'block' }}></i>
        <h1 style={{ fontSize: '1.8rem', color: 'var(--text-main)', marginBottom: '1rem' }}>서명 전송 완료!</h1>
        <p style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>
          서명이 성공적으로 전달되었습니다.<br />
          이제 PC 화면을 확인해 제출을 완료해 주세요.
        </p>
      </main>
    )
  }

  return (
    <main style={{ padding: '1.5rem', maxWidth: '480px', margin: '0 auto' }}>
      <header style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <h1 style={{ color: '#0F766E', fontSize: '1.5rem' }}>네이처요양병원 모바일 서약</h1>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          본인 서명을 입력하면 PC 화면으로 안전하게 전달됩니다.
        </p>
      </header>

      <div style={{ marginBottom: '1.5rem', backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
        <p style={{ color: '#047857', fontWeight: '600', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
          [서약서 미리보기]
        </p>
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.75rem' }}>
          {docTemplates.map((doc) => (
            <div key={doc.key} style={{ flex: 1, overflow: 'hidden', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff' }}>
              <img
                src={`https://drive.google.com/thumbnail?id=${doc.id}&sz=w300`}
                alt={`${doc.label} 미리보기`}
                onError={(e) => { e.currentTarget.parentElement.style.display = 'none' }}
                style={{ width: '100%', height: 'auto', display: 'block' }}
              />
            </div>
          ))}
        </div>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          ※ 서약서 본문은 담당자 PC의 서약 서류와 동일합니다.
        </p>
      </div>

      <SignaturePad onSignatureChange={(sig) => { setSignature(sig); if (sig) setErrorMsg('') }} />

      {errorMsg && (
        <p className="form-submit-error" role="alert">
          <i className="ph-bold ph-warning-circle" aria-hidden="true"></i> {errorMsg}
        </p>
      )}

      <button
        type="button"
        onClick={handleSubSignature}
        disabled={isSubmitting}
        className="btn-primary"
        style={{
          marginTop: '1.5rem',
          width: '100%',
          background: 'linear-gradient(135deg, #0F766E, #14B8A6)',
          opacity: isSubmitting ? 0.7 : 1
        }}
      >
        <i className="ph-bold ph-paper-plane-tilt" aria-hidden="true"></i> {isSubmitting ? '서명 전송 중...' : '서명 전송하기'}
      </button>
    </main>
  )
}

export default MobileSignView
