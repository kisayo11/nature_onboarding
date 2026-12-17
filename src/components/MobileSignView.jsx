import React, { useState } from 'react'
import NatureLogo from './NatureLogo'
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
      <main className="compact-page">
        <section className="register-success" role="alert">
          <h1>유효하지 않은 서명 링크</h1>
          <p>PC 화면의 QR 코드를 다시 스캔하거나 새 링크를 요청해 주세요.</p>
        </section>
      </main>
    )
  }

  if (isDone) {
    return (
      <main className="compact-page">
        <section className="register-success">
          <i className="ph-fill ph-check-circle" aria-hidden="true"></i>
          <h1>서명 전송 완료</h1>
          <p>
            서명이 안전하게 전달되었습니다.<br />
            이제 PC 화면에서 제출을 완료해 주세요.
          </p>
        </section>
      </main>
    )
  }

  return (
    <main className="compact-page">
      <header className="compact-page-header">
        <div className="header-brand-row">
          <NatureLogo size={40} />
        </div>
        <h1>모바일 전자서명</h1>
        <p>본인 서명을 입력하면 PC 화면으로 안전하게 전달됩니다.</p>
      </header>

      <div className="doc-preview-shell">
        <p className="doc-preview-title">서약서 미리보기</p>
        <div className="mobile-thumb-row">
          {docTemplates.map((doc) => (
            <div key={doc.key} className="mobile-thumb-card">
              <img
                src={`https://drive.google.com/thumbnail?id=${doc.id}&sz=w300`}
                alt={`${doc.label} 미리보기`}
                onError={(e) => { e.currentTarget.parentElement.style.display = 'none' }}
              />
            </div>
          ))}
        </div>
        <p className="url-hint">서약서 본문은 담당자 PC의 서약 서류와 동일합니다.</p>
      </div>

      <section className="step-card">
        <SignaturePad onSignatureChange={(sig) => { setSignature(sig); if (sig) setErrorMsg('') }} />

        {errorMsg && (
          <p className="form-submit-error" role="alert">
            <i className="ph-bold ph-warning-circle" aria-hidden="true"></i> {errorMsg}
          </p>
        )}

        <div className="action-group">
          <button type="button" onClick={handleSubSignature} disabled={isSubmitting} className="btn-primary">
            <i className="ph-bold ph-paper-plane-tilt" aria-hidden="true"></i> {isSubmitting ? '서명 전송 중...' : '서명 전송하기'}
          </button>
        </div>
      </section>
    </main>
  )
}

export default MobileSignView
