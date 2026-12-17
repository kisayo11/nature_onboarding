import React, { useState } from 'react'
import NatureLogo from './NatureLogo'
import SignaturePad from './SignaturePad'
import { lookupAccessEmployee, submitAccessSignature } from '../services/apiClient'

const AccessSignatureView = ({ embedded = false }) => {
  const [name, setName] = useState('')
  const [dept, setDept] = useState('')
  const [birth, setBirth] = useState('')
  const [employee, setEmployee] = useState(null)
  const [signature, setSignature] = useState('')
  const [message, setMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isDone, setIsDone] = useState(false)

  const handleLookup = async (event) => {
    event.preventDefault()
    if (!name.trim() || !dept.trim() || !/^\d{6}$/.test(birth)) {
      setMessage('성명, 소속 부서, 생년월일 6자리를 모두 입력해 주세요.')
      return
    }
    setIsLoading(true)
    setMessage('')
    setEmployee(null)
    setSignature('')
    try {
      const result = await lookupAccessEmployee({
        action: 'lookupAccessEmployee',
        name: name.trim(),
        dept: dept.trim(),
        birth
      })
      if (!result.found) {
        setMessage(result.message || '직원 정보를 찾을 수 없습니다.')
        return
      }
      if (result.alreadySigned) {
        setMessage('이미 등록된 서명이 있습니다. 추가 서명은 필요하지 않습니다.')
        return
      }
      setEmployee({ name: result.name, dept: result.dept, birth })
    } catch (error) {
      setMessage(error.message || '직원 조회 중 오류가 발생했습니다.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = async () => {
    if (!employee || !signature) {
      setMessage('직원 조회 후 서명을 작성해 주세요.')
      return
    }
    setIsLoading(true)
    setMessage('')
    try {
      await submitAccessSignature({
        action: 'saveAccessSignature',
        name: employee.name,
        dept: employee.dept,
        birth: employee.birth,
        signature
      })
      setIsDone(true)
    } catch (error) {
      setMessage(error.message || '서명 저장 중 오류가 발생했습니다.')
    } finally {
      setIsLoading(false)
    }
  }

  if (isDone) {
    return (
      <div className={embedded ? '' : 'compact-page'}>
        <section className="register-success">
          <i className="ph-fill ph-check-circle" aria-hidden="true" />
          <h2>접근권한 요청서 서명 등록 완료</h2>
          <p>
            서명이 안전하게 저장되었습니다. 담당자가 누락명단을 갱신하면 바로 반영됩니다.
          </p>
        </section>
      </div>
    )
  }

  return (
    <div className={`compact-page ${embedded ? 'compact-page--embedded' : ''}`}>
      {!embedded && (
        <header className="compact-page-header">
          <div className="header-brand-row">
            <NatureLogo size={42} />
          </div>
          <h1>접근권한 요청서 서명 등록</h1>
          <p>담당자 확인 아래 성명, 소속 부서, 생년월일 6자리를 입력해 주세요.</p>
        </header>
      )}

      <form onSubmit={handleLookup} className="step-card">
        <div className="form-group">
          <label htmlFor="access-name">성명 <span aria-hidden="true">*</span></label>
          <input id="access-name" name="name" value={name} onChange={(event) => setName(event.target.value)} disabled={Boolean(employee)} autoComplete="name" placeholder="예: 홍길동" />
        </div>
        <div className="form-group">
          <label htmlFor="access-dept">소속 부서 <span aria-hidden="true">*</span></label>
          <input id="access-dept" name="dept" value={dept} onChange={(event) => setDept(event.target.value)} disabled={Boolean(employee)} autoComplete="organization" placeholder="예: 간호부, 원무과, 재활치료센터" />
        </div>
        <div className="form-group">
          <label htmlFor="access-birth">생년월일 6자리 <span aria-hidden="true">*</span></label>
          <input
            id="access-birth"
            name="birth"
            value={birth}
            onChange={(event) => setBirth(event.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
            disabled={Boolean(employee)}
            autoComplete="off"
            inputMode="numeric"
            maxLength={6}
            placeholder="예: 900101"
          />
        </div>
        {!employee && (
          <button type="submit" className="btn-primary" disabled={isLoading}>
            <i className="ph-bold ph-magnifying-glass" aria-hidden="true" /> {isLoading ? '조회 중...' : '직원 조회'}
          </button>
        )}
      </form>

      {message && (
        <div className="status-banner" role="alert">
          {message}
        </div>
      )}

      {employee && (
        <section className="step-card">
          <p className="verified-emp-line">
            확인된 직원: {employee.name} / {employee.dept}
          </p>
          <SignaturePad onSignatureChange={(sig) => { setSignature(sig); if (sig) setMessage('') }} />
          <div className="action-group">
            <button type="button" className="btn-primary" onClick={handleSubmit} disabled={isLoading}>
              <i className="ph-bold ph-paper-plane-tilt" aria-hidden="true" /> {isLoading ? '저장 중...' : '서명 등록'}
            </button>
          </div>
        </section>
      )}
    </div>
  )
}

export default AccessSignatureView
