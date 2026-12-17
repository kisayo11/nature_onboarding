import React, { useCallback, useState } from 'react'
import SignaturePad from './SignaturePad'
import MobileQrSignPanel from './MobileQrSignPanel'
import SubmissionProgress from './SubmissionProgress'
import AccessRequestPreview from './AccessRequestPreview'
import { submitDocument } from '../services/apiClient'
import { DEPARTMENTS, DOC_TEMPLATES, JOBS } from '../config/constants'

const OffboardingForm = ({ googleAppsScriptUrl, selfService = false }) => {
  const params = new URLSearchParams(window.location.search)
  const [formData, setFormData] = useState({
    empJob: params.get('job') || '',
    empDept: params.get('dept') || '',
    empName: params.get('name') || '',
    empBirth: params.get('birth') || '',
    resignDate: params.get('resignDate') || '',
    resignReason: params.get('resignReason') || '',
    checkCard: false,
    checkUniform: false,
    checkIrp: false
  })
  const [signature, setSignature] = useState('')
  const [sigMethod, setSigMethod] = useState('pc')

  const [viewedDocs, setViewedDocs] = useState({ resignation: false, securityOff: false, access: false })
  const [activeDoc, setActiveDoc] = useState('')
  const [isConfirmed, setIsConfirmed] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)
  const [accessWarning, setAccessWarning] = useState('')
  const [formError, setFormError] = useState('')
  const [loadedFrames, setLoadedFrames] = useState({})

  const handleSignatureChange = useCallback((sig) => {
    setSignature(sig)
    if (sig) setFormError('')
  }, [])

  const handleInputChange = (e) => {
    const { id, value, type, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [id]: type === 'checkbox' ? checked : value
    }))
    if (formError) setFormError('')
  }

  const selectDocTab = (type) => {
    setActiveDoc(type)
    setViewedDocs(prev => ({ ...prev, [type]: true }))
  }

  const handleConfirm = () => {
    const { empJob, empDept, empName, empBirth, resignDate, resignReason, checkCard, checkUniform, checkIrp } = formData
    const requiredList = [
      ['empJob', empJob, '직종을 입력해 주세요.'],
      ['empDept', empDept, '소속 부서를 입력해 주세요.'],
      ['empName', empName, '성명을 입력해 주세요.'],
      ['empBirth', empBirth, '생년월일을 선택해 주세요.'],
      ['resignDate', resignDate, '사직일을 선택해 주세요.'],
      ['resignReason', resignReason, '사직 사유를 입력해 주세요.']
    ]
    for (const [id, val, msg] of requiredList) {
      if (!String(val || '').trim()) {
        setFormError(msg)
        document.getElementById(id)?.focus()
        return
      }
    }
    if (!checkCard || !checkUniform || !checkIrp) {
      setFormError('퇴사 전 확인 및 동의 사항 3가지에 모두 체크해 주세요.')
      return
    }
    setFormError('')
    setIsConfirmed(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!signature) {
      setFormError('하단 전자서명 영역에 서명을 입력해 주세요.')
      return
    }
    setFormError('')

    setIsSubmitting(true)
    const payload = {
      name: formData.empName,
      dept: formData.empDept,
      job: formData.empJob,
      birth: formData.empBirth,
      resignDate: formData.resignDate,
      resignReason: formData.resignReason,
      checkCard: formData.checkCard ? '완료' : '미완료',
      checkUniform: formData.checkUniform ? '동의' : '미동의',
      checkIrp: formData.checkIrp ? '완료' : '미완료',
      docType: '사직원+보안서약',
      signature
    }

    try {
      const result = await submitDocument(payload)
      if (result.result === 'success') {
        if (result.accessStatus === 'failed') {
          setAccessWarning(result.accessMessage || '접근권한 대장 연결 실패')
        }
        setIsSubmitted(true)
      } else {
        setFormError(result.message || '처리 중 오류가 발생했습니다.')
      }
    } catch (error) {
      console.error('처리 중 오류 발생:', error)
      setFormError(`서류 제출 처리 중 오류가 발생했습니다: ${error.message}`)
    } finally {
      setIsSubmitting(false)
    }
  }

  const allDocsViewed = viewedDocs.resignation && viewedDocs.securityOff && viewedDocs.access

  if (isSubmitted) {
    return (
      <article className="register-success">
        <i className="ph-fill ph-check-circle" aria-hidden="true"></i>
        <h2>퇴사 서류 접수가 완료되었습니다</h2>
        <p>
          {accessWarning
            ? '사직원·보안서약서 2종은 생성되었지만 접근권한 회수 요청은 담당자 확인이 필요합니다.'
            : '사직원·보안서약서 2종과 접근권한 회수 요청이 정상적으로 접수되었습니다.'}
          <br />그동안 네이처요양병원과 함께해 주셔서 진심으로 감사드립니다.
          <br />제출된 문서는 병원 내부 담당자만 확인할 수 있습니다.
        </p>
        <button type="button" onClick={() => window.location.reload()} className="btn-secondary">
          처음으로 돌아가기
        </button>
      </article>
    )
  }

  return (
    <article className="step-card">
      {isSubmitting ? <SubmissionProgress /> : null}
      <div className="step-header">
        <div className="step-badge step-badge--warm"><i className="ph-bold ph-file-text" aria-hidden="true"></i></div>
        <div className="step-title-wrapper">
          <h2>퇴사 서류 작성</h2>
          <p className="step-desc">사직원 · 보안서약서 · 접근권한 말소요청 일괄 제출</p>
        </div>
      </div>

      <div className="offboarding-panel">
        <div className="offboarding-panel-head">
          <h3><i className="ph-fill ph-files" aria-hidden="true"></i> 필수 서류 3종 확인</h3>
          <p>아래 세 서류 탭을 모두 열어 본문을 확인하신 뒤 인적사항과 전자서명을 작성해 주세요.</p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <div className="doc-selector" role="tablist" aria-label="퇴직 필수 서류 확인">
              <button
                type="button"
                role="tab"
                aria-selected={activeDoc === 'resignation'}
                className={`doc-tab ${activeDoc === 'resignation' ? 'active' : (viewedDocs.resignation ? 'viewed' : 'not-viewed')}`}
                onClick={() => selectDocTab('resignation')}
              >
                <i className="ph-bold ph-file-text" aria-hidden="true"></i>
                <span>사직원 {!viewedDocs.resignation && '(미확인)'}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeDoc === 'securityOff'}
                className={`doc-tab ${activeDoc === 'securityOff' ? 'active' : (viewedDocs.securityOff ? 'viewed' : 'not-viewed')}`}
                onClick={() => selectDocTab('securityOff')}
              >
                <i className="ph-bold ph-shield-check" aria-hidden="true"></i>
                <span>보안서약서 {!viewedDocs.securityOff && '(미확인)'}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeDoc === 'access'}
                className={`doc-tab ${activeDoc === 'access' ? 'active' : (viewedDocs.access ? 'viewed' : 'not-viewed')}`}
                onClick={() => selectDocTab('access')}
              >
                <i className="ph-bold ph-identification-card" aria-hidden="true"></i>
                <span>접근권한 말소요청서 {!viewedDocs.access && '(미확인)'}</span>
              </button>
            </div>
          </div>

          {activeDoc && (
            <div className="doc-preview-shell">
              <div className="doc-preview-bar">
                <p className="doc-preview-title">서류 미리보기</p>
                {activeDoc !== 'access' && (
                  <a
                    href={`https://docs.google.com/document/d/${DOC_TEMPLATES[activeDoc]}/preview`}
                    target="_blank"
                    rel="noreferrer"
                    className="doc-open-link"
                  >
                    <i className="ph-bold ph-arrow-square-out" aria-hidden="true" /> 크게 보기
                  </a>
                )}
              </div>
              {activeDoc === 'access' ? (
                <AccessRequestPreview
                  googleAppsScriptUrl={googleAppsScriptUrl}
                  name={formData.empName}
                  dept={formData.empDept}
                  job={formData.empJob}
                  requestType="말소"
                  effectiveDate={formData.resignDate}
                />
              ) : (
                <div className="iframe-loading-wrap">
                  {!loadedFrames[activeDoc] && <p className="iframe-loading-hint" role="status">문서를 불러오는 중입니다...</p>}
                  <iframe
                    src={`https://docs.google.com/document/d/${DOC_TEMPLATES[activeDoc]}/preview`}
                    title={activeDoc === 'resignation' ? '사직원 미리보기' : '보안서약서 미리보기'}
                    loading="lazy"
                    onLoad={() => setLoadedFrames((p) => ({ ...p, [activeDoc]: true }))}
                  />
                </div>
              )}
            </div>
          )}

          <div className="register-grid">
            <div className="form-group">
              <label htmlFor="empJob">직종 <span aria-hidden="true">*</span></label>
              <input type="text" id="empJob" name="empJob" list="offJobList" autoComplete="organization-title" enterKeyHint="next" value={formData.empJob} onChange={handleInputChange} required placeholder="예: 간호사, 물리치료사" />
              <datalist id="offJobList">
                {JOBS.map((j) => <option key={j} value={j} />)}
              </datalist>
            </div>
            <div className="form-group">
              <label htmlFor="empDept">소속 부서 <span aria-hidden="true">*</span></label>
              <input type="text" id="empDept" name="empDept" list="offDeptList" autoComplete="organization" enterKeyHint="next" value={formData.empDept} onChange={handleInputChange} required placeholder="예: 간호부, 원무과" />
              <datalist id="offDeptList">
                {DEPARTMENTS.map((d) => <option key={d} value={d} />)}
              </datalist>
            </div>
            <div className="form-group">
              <label htmlFor="empName">성명 <span aria-hidden="true">*</span></label>
              <input type="text" id="empName" name="empName" autoComplete="name" enterKeyHint="next" value={formData.empName} onChange={handleInputChange} required placeholder="예: 홍길동" />
            </div>
            <div className="form-group">
              <label htmlFor="empBirth">생년월일 <span aria-hidden="true">*</span></label>
              <input type="date" id="empBirth" name="empBirth" autoComplete="bday" value={formData.empBirth} onChange={handleInputChange} required />
            </div>
            <div className="form-group register-wide">
              <label htmlFor="resignDate">사직일 <span aria-hidden="true">*</span></label>
              <input type="date" id="resignDate" name="resignDate" value={formData.resignDate} onChange={handleInputChange} required />
            </div>
            <div className="form-group register-wide">
              <label htmlFor="resignReason">사직 사유 <span aria-hidden="true">*</span></label>
              <textarea
                id="resignReason"
                name="resignReason"
                rows="3"
                value={formData.resignReason}
                onChange={handleInputChange}
                required
                placeholder="사직 사유를 입력해 주세요."
              />
            </div>
          </div>

          <div className="offboarding-notice">
            <h4><i className="ph-bold ph-check-square" aria-hidden="true"></i> 퇴사 전 확인 사항</h4>
            <label className="notice-item">
              <input type="checkbox" id="checkCard" name="checkCard" checked={formData.checkCard} onChange={handleInputChange} required />
              <span>출입카드(ID카드) 반납 완료</span>
            </label>
            <label className="notice-item">
              <input type="checkbox" id="checkUniform" name="checkUniform" checked={formData.checkUniform} onChange={handleInputChange} required />
              <span>6개월 이내 퇴사 시 잠복결핵 검사 및 유니폼 비용 차감에 동의함</span>
            </label>
            <label className="notice-item">
              <input type="checkbox" id="checkIrp" name="checkIrp" checked={formData.checkIrp} onChange={handleInputChange} required />
              <span>퇴직연금 수령을 위한 개인 IRP 계좌 사본 제출(총무팀) 완료</span>
            </label>
          </div>

          {formError && (
            <p className="form-submit-error" role="alert">
              <i className="ph-bold ph-warning-circle" aria-hidden="true"></i> {formError}
            </p>
          )}

          {allDocsViewed && !isConfirmed && (
            <div className="action-group">
              <button type="button" className="btn-warm" onClick={handleConfirm}>
                <i className="ph-bold ph-check-circle" aria-hidden="true"></i> 모든 서류 내용을 확인했습니다
              </button>
            </div>
          )}

          {isConfirmed && (
            <div className="offboarding-sign-divider">
              {!selfService && (
                <div className="mode-selector">
                  <button
                    type="button"
                    onClick={() => { setSigMethod('pc'); setSignature('') }}
                    className={`mode-tab ${sigMethod === 'pc' ? 'active' : ''}`}
                  >
                    <i className="ph ph-desktop" aria-hidden="true"></i> PC 마우스 서명
                  </button>
                  <button
                    type="button"
                    onClick={() => { setSigMethod('mobile'); setSignature('') }}
                    className={`mode-tab ${sigMethod === 'mobile' ? 'active' : ''}`}
                  >
                    <i className="ph ph-qr-code" aria-hidden="true"></i> 대면 모바일 QR
                  </button>
                </div>
              )}

              {(selfService || sigMethod === 'pc') && (
                <SignaturePad onSignatureChange={handleSignatureChange} />
              )}

              {!selfService && sigMethod === 'mobile' && (
                <MobileQrSignPanel
                  googleAppsScriptUrl={googleAppsScriptUrl}
                  signType="offboarding"
                  active={isConfirmed && sigMethod === 'mobile'}
                  signature={signature}
                  onSignatureCaptured={handleSignatureChange}
                  title="대면 모바일 서명 진행"
                  description="아래 QR 코드를 휴대폰으로 스캔하여 서명을 진행해 주세요. (10분 유효)"
                  accentColor="var(--brand-warm)"
                />
              )}

              <div className="action-group">
                <button type="submit" disabled={isSubmitting} className="btn-warm">
                  <i className={isSubmitting ? 'ph-bold ph-circle-notch' : 'ph-bold ph-paper-plane-tilt'} aria-hidden="true"></i>
                  {isSubmitting ? '제출 처리 중...' : '서명 제출 완료'}
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </article>
  )
}

export default OffboardingForm
