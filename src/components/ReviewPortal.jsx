import React, { useEffect, useMemo, useState } from 'react'
import {
  bootstrapReviewPortal,
  deleteReviewRow,
  retryPendingReviewItems,
  submitReviewItems,
  syncReviewRowPdf
} from '../services/apiClient'
import NatureLogo from './NatureLogo'
import SubmissionProgress from './SubmissionProgress'

const SESSION_PIN_KEY = 'nature_review_pin'
const EMPTY_DRAFT = {
  type: '입사',
  name: '',
  dept: '',
  sourceDept: '',
  job: '',
  effectiveDate: '',
  requestDate: '',
  birth: '',
  phone: '',
  memo: ''
}

function previousWeekday(isoDate) {
  const match = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return ''
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0)
  date.setDate(date.getDate() - 1)
  while (date.getDay() === 0 || date.getDay() === 6) {
    date.setDate(date.getDate() - 1)
  }
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${mm}-${dd}`
}

const DocLinks = ({ label, doc }) => {
  if (!doc || (!doc.pdfUrl && !doc.docUrl)) return null
  return (
    <span className="review-doc-chip">
      <span>{label}</span>
      {doc.pdfUrl && (
        <a href={doc.pdfUrl} target="_blank" rel="noreferrer">PDF</a>
      )}
      {doc.docUrl && (
        <a href={doc.docUrl} target="_blank" rel="noreferrer">원본</a>
      )}
    </span>
  )
}

const formatEmployeeOption = (emp) => {
  if (!emp.isHomonym) return `${emp.name} (${emp.dept})`
  const tag = emp.birthKey || (emp.hireDate ? `입사 ${emp.hireDate}` : '')
  return `${emp.name} (${emp.dept}${tag ? ` · ${tag}` : ''})`
}

const ReviewPortal = () => {
  const [pinInput, setPinInput] = useState('')
  const [pin, setPin] = useState('')
  const [authError, setAuthError] = useState('')
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [statusNotice, setStatusNotice] = useState('')
  const [errorNotice, setErrorNotice] = useState('')
  const [copiedRow, setCopiedRow] = useState(null)

  const [sheetUrl, setSheetUrl] = useState('')
  const [folderUrl, setFolderUrl] = useState('')
  const [employees, setEmployees] = useState([])
  const [rows, setRows] = useState([])
  const [totalRows, setTotalRows] = useState(0)
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const [queue, setQueue] = useState([])
  const [monthFilter, setMonthFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  const loadWorkspace = async (activePin) => {
    setLoading(true)
    setAuthError('')
    try {
      const data = await bootstrapReviewPortal(activePin)
      setPin(activePin)
      sessionStorage.setItem(SESSION_PIN_KEY, activePin)
      setSheetUrl(data.sheetUrl || '')
      setFolderUrl(data.folderUrl || '')
      setEmployees(data.employees || [])
      setRows(data.rows || [])
      setTotalRows(Number(data.totalRows || (data.rows || []).length))
    } catch (error) {
      sessionStorage.removeItem(SESSION_PIN_KEY)
      setPin('')
      setAuthError(error.message || '접속 정보를 확인해 주세요.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const saved = sessionStorage.getItem(SESSION_PIN_KEY)
    if (saved) loadWorkspace(saved)
  }, [])

  const isHomonymName = useMemo(() => {
    const target = draft.name.trim()
    if (!target) return false
    const exact = employees.filter((e) => e.name === target)
    return exact.length > 1 || exact.some((e) => e.isHomonym)
  }, [employees, draft.name])

  const matchedEmployee = useMemo(() => {
    const target = draft.name.trim()
    if (!target) return null
    const exact = employees.filter((e) => e.name === target)
    if (exact.length === 1) return exact[0]
    if (draft.birth.length === 6) {
      const byBirth = exact.filter((e) => e.birthKey === draft.birth)
      if (byBirth.length === 1) return byBirth[0]
      if (byBirth.length > 1 && draft.dept.trim()) {
        return byBirth.find((e) => e.dept === draft.dept.trim()) || null
      }
    }
    if (draft.dept.trim()) {
      const byDept = exact.filter((e) => e.dept === draft.dept.trim())
      if (byDept.length === 1) return byDept[0]
    }
    return null
  }, [employees, draft.name, draft.dept, draft.birth])

  const pendingCount = useMemo(
    () => rows.filter((row) => row.status !== '발급완료').length,
    [rows]
  )

  const monthOptions = useMemo(() => {
    const months = new Set()
    rows.forEach((row) => {
      const m = String(row.effectiveDate || '').slice(0, 7)
      if (/^\d{4}-\d{2}$/.test(m)) months.add(m)
    })
    return Array.from(months).sort().reverse()
  }, [rows])

  const statusCounts = useMemo(() => {
    let done = 0
    let missing = 0
    let other = 0
    rows.forEach((row) => {
      if (row.status === '발급완료') done++
      else if (row.status === '서명누락') missing++
      else other++
    })
    return { all: rows.length, done, missing, other }
  }, [rows])

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return rows.filter((row) => {
      if (monthFilter && String(row.effectiveDate || '').slice(0, 7) !== monthFilter) return false
      if (statusFilter === 'done' && row.status !== '발급완료') return false
      if (statusFilter === 'missing' && row.status !== '서명누락') return false
      if (statusFilter === 'other' && (row.status === '발급완료' || row.status === '서명누락')) return false
      if (q && !`${row.name} ${row.dept} ${row.job}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [rows, monthFilter, statusFilter, searchQuery])

  const handleLogout = () => {
    sessionStorage.removeItem(SESSION_PIN_KEY)
    setPin('')
    setPinInput('')
    setAuthError('')
    setRows([])
    setEmployees([])
    setQueue([])
    setDraft(EMPTY_DRAFT)
  }

  const handleLogin = (event) => {
    event.preventDefault()
    if (!pinInput.trim()) {
      setAuthError('PIN을 입력해 주세요.')
      return
    }
    loadWorkspace(pinInput.trim())
  }

  const handleNameChange = (value) => {
    const found = employees.find((e) => formatEmployeeOption(e) === value) ||
      (employees.filter((e) => e.name === value.trim()).length === 1
        ? employees.find((e) => e.name === value.trim())
        : null)
    if (found) {
      const autoDate = draft.type === '퇴사'
        ? (found.resignDate || draft.effectiveDate)
        : (draft.type === '입사' ? (found.hireDate || draft.effectiveDate) : draft.effectiveDate)
      setDraft((prev) => {
        const nextDept = prev.type === '변경' ? prev.dept : (found.dept || prev.dept)
        const nextMemo = prev.type === '변경' && found.dept && nextDept.trim()
          ? `${found.dept} > ${nextDept.trim()}`
          : prev.memo
        return {
          ...prev,
          name: found.name,
          dept: nextDept,
          sourceDept: found.dept || '',
          job: found.job || prev.job,
          birth: found.birthKey || '',
          effectiveDate: autoDate,
          requestDate: autoDate ? previousWeekday(autoDate) : prev.requestDate,
          memo: nextMemo
        }
      })
      return
    }
    setDraft((prev) => ({ ...prev, name: value, sourceDept: '', birth: '' }))
  }

  const handleDeptChange = (value) => {
    setDraft((prev) => {
      let nextMemo = prev.memo
      if (prev.type === '변경' && prev.sourceDept) {
        const prevAuto = prev.dept.trim() ? `${prev.sourceDept} > ${prev.dept.trim()}` : ''
        if (!prev.memo || prev.memo === prevAuto) {
          nextMemo = value.trim() ? `${prev.sourceDept} > ${value.trim()}` : ''
        }
      }
      return { ...prev, dept: value, memo: nextMemo }
    })
  }

  const handleTypeChange = (nextType) => {
    setDraft((prev) => {
      const autoDate = matchedEmployee
        ? (nextType === '퇴사' ? matchedEmployee.resignDate : nextType === '입사' ? matchedEmployee.hireDate : prev.effectiveDate)
        : prev.effectiveDate
      const sourceDept = prev.sourceDept || (matchedEmployee ? matchedEmployee.dept : '')
      const nextDept = nextType === '변경' && prev.dept === sourceDept ? '' : prev.dept
      return {
        ...prev,
        type: nextType,
        dept: nextDept,
        sourceDept,
        effectiveDate: autoDate || prev.effectiveDate,
        requestDate: (autoDate || prev.effectiveDate) ? previousWeekday(autoDate || prev.effectiveDate) : prev.requestDate,
        memo: nextType === '변경' && sourceDept && nextDept.trim() ? `${sourceDept} > ${nextDept.trim()}` : ''
      }
    })
  }

  const handleDateChange = (isoDate) => {
    setDraft((prev) => ({
      ...prev,
      effectiveDate: isoDate,
      requestDate: isoDate ? previousWeekday(isoDate) : ''
    }))
  }

  const validateDraft = () => {
    if (!draft.name.trim() || !draft.dept.trim() || !draft.effectiveDate) {
      setErrorNotice('이름, 부서, 기준일을 모두 입력해 주세요.')
      return false
    }
    if (isHomonymName && !/^\d{6}$/.test(draft.birth)) {
      setErrorNotice('동명이인이 존재합니다. 서명 겹침 방지를 위해 목록에서 생년월일이 표시된 대상자를 선택하거나 생년월일 6자리를 입력해 주세요.')
      return false
    }
    setErrorNotice('')
    return true
  }

  const addToQueue = () => {
    if (!validateDraft()) return
    setQueue((prev) => [...prev, { ...draft, name: draft.name.trim(), dept: draft.dept.trim(), job: draft.job.trim() }])
    setDraft((prev) => ({ ...EMPTY_DRAFT, type: prev.type }))
  }

  const removeFromQueue = (idx) => {
    setQueue((prev) => prev.filter((_, i) => i !== idx))
  }

  const formatSummaryMessage = (summary, remaining) => {
    const parts = [`발급 완료 ${summary.issued}건`]
    if (summary.missingSig) parts.push(`서명 누락 보류 ${summary.missingSig}건`)
    if (summary.skipped) {
      const names = Array.isArray(summary.skippedNames) && summary.skippedNames.length
        ? ` (${summary.skippedNames.join(', ')})`
        : ''
      parts.push(`기발급 중복 제외 ${summary.skipped}건${names}`)
    }
    if (summary.failed) parts.push(`확인 필요 ${summary.failed}건`)
    if (remaining) parts.push(`남은 대상 ${remaining}건 (다시 발급 버튼을 한 번 더 눌러주세요)`)
    return parts.join(' · ')
  }

  const handleIssue = async () => {
    const itemsToSend = [...queue]
    if (draft.name.trim()) {
      if (!validateDraft()) return
      itemsToSend.push({ ...draft, name: draft.name.trim(), dept: draft.dept.trim(), job: draft.job.trim() })
    }
    if (!itemsToSend.length) {
      setErrorNotice('이름, 부서, 기준일을 입력해 주세요.')
      return
    }
    setBusy(true)
    setStatusNotice('')
    setErrorNotice('')
    try {
      const data = await submitReviewItems(pin, itemsToSend)
      setRows(data.rows || [])
      setTotalRows(Number(data.totalRows || (data.rows || []).length))
      setQueue([])
      setDraft((prev) => ({ ...EMPTY_DRAFT, type: prev.type }))
      setStatusNotice(formatSummaryMessage(data.summary, data.remaining))
    } catch (error) {
      setErrorNotice(error.message || '서류 발급 중 오류가 발생했습니다.')
    } finally {
      setBusy(false)
    }
  }

  const handleRetryPending = async () => {
    setBusy(true)
    setStatusNotice('')
    setErrorNotice('')
    try {
      const data = await retryPendingReviewItems(pin)
      setRows(data.rows || [])
      setTotalRows(Number(data.totalRows || (data.rows || []).length))
      setStatusNotice(formatSummaryMessage(data.summary, data.remaining))
    } catch (error) {
      setErrorNotice(error.message || '미완료 건 처리 중 오류가 발생했습니다.')
    } finally {
      setBusy(false)
    }
  }

  const handleCopySignLink = async (url, rowNumber) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopiedRow(rowNumber)
      setTimeout(() => setCopiedRow(null), 1800)
    } catch {
      setStatusNotice(`클립보드 자동 복사가 차단되었습니다. 아래 링크를 복사해 주세요: ${url}`)
    }
  }

  const handleSyncPdf = async (row) => {
    setBusy(true)
    setStatusNotice('')
    setErrorNotice('')
    try {
      const data = await syncReviewRowPdf(pin, row)
      setRows(data.rows || [])
      setTotalRows(Number(data.totalRows || (data.rows || []).length))
      setStatusNotice(`${row.name}(${row.type}) PDF ${data.syncedCount || 0}건이 수정된 원본 기준으로 갱신되었습니다.`)
    } catch (error) {
      setErrorNotice(error.message || 'PDF 갱신 중 오류가 발생했습니다.')
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteRow = async (row) => {
    const ok = window.confirm(
      `[${row.type}] ${row.name} (${row.effectiveDate || '날짜없음'}) 기록을 삭제할까요?\n` +
      `• 심사팀 시트 행 삭제 및 심사팀 폴더 PDF·원본 휴지통 이동\n` +
      `• 접근권한 관리대장 행은 유지되므로 오발급 시 대장에서 별도 확인해 주세요.`
    )
    if (!ok) return
    setBusy(true)
    setStatusNotice('')
    setErrorNotice('')
    try {
      const data = await deleteReviewRow(pin, row)
      setRows(data.rows || [])
      setTotalRows(Number(data.totalRows || (data.rows || []).length))
      const ledgerHint = row.status === '발급완료' ? ' · ※ 접근권한 관리대장 행은 유지되므로 오발급 시 대장에서 별도 확인해 주세요.' : ''
      setStatusNotice(`${row.name}(${row.type}) 삭제 완료 (파일 ${data.trashedCount || 0}개 휴지통 이동)${ledgerHint}`)
    } catch (error) {
      setErrorNotice(error.message || '삭제 중 오류가 발생했습니다.')
    } finally {
      setBusy(false)
    }
  }

  if (!pin) {
    return (
      <main className="review-login-wrap">
        <form className="step-card review-login-card" onSubmit={handleLogin}>
          <div className="header-brand-row">
            <NatureLogo size={42} />
          </div>
          <h1>심사팀 서류 발급</h1>
          <p className="step-desc">월별 입·퇴사·부서변경 서류를 한 번에 발급하고 시트로 관리합니다.</p>
          <input type="text" name="username" autoComplete="username" defaultValue="review-team" hidden readOnly />
          <div className="form-group" style={{ marginTop: '1.25rem', textAlign: 'start' }}>
            <label htmlFor="review-pin">접속 PIN</label>
            <input
              id="review-pin"
              name="pin"
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="관리자에게 전달받은 PIN 입력"
              disabled={loading}
            />
          </div>
          {authError && <p className="review-error" role="alert">{authError}</p>}
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? '확인 중...' : '열기'}
          </button>
        </form>
      </main>
    )
  }

  return (
    <>
      <a href="#review-main" className="skip-link visually-hidden">본문으로 바로가기</a>
      {busy && <SubmissionProgress />}
      <header className="review-topbar">
        <div className="review-topbar-inner">
          <div className="review-topbar-title">
            <NatureLogo variant="compact" size={34} />
            <span className="review-topbar-divider" aria-hidden="true" />
            <h1>심사팀 입·퇴사 서류 발급</h1>
          </div>
          <div className="review-top-links">
            {sheetUrl && (
              <a href={sheetUrl} target="_blank" rel="noreferrer" className="btn-secondary">
                <i className="ph-bold ph-table" aria-hidden="true" /> 발급대장 시트
              </a>
            )}
            {folderUrl && (
              <a href={folderUrl} target="_blank" rel="noreferrer" className="btn-secondary">
                <i className="ph-bold ph-folder-open" aria-hidden="true" /> 월별 폴더
              </a>
            )}
            <button type="button" className="btn-secondary" onClick={() => loadWorkspace(pin)} disabled={loading || busy}>
              <i className="ph-bold ph-arrows-clockwise" aria-hidden="true" /> 새로고침
            </button>
            <button type="button" className="btn-secondary" onClick={handleLogout} disabled={busy}>
              <i className="ph-bold ph-lock-simple" aria-hidden="true" /> 잠금
            </button>
          </div>
        </div>
      </header>

      <main id="review-main" className="review-page" tabIndex={-1}>
        <section className="step-card review-card">
          <h2>1. 대상자 입력 및 서류 만들기</h2>
          <div className="review-type-group" role="group" aria-label="요청 구분">
            {['입사', '퇴사', '변경'].map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={draft.type === t}
                className={`review-type-btn ${draft.type === t ? 'active' : ''}`}
                onClick={() => handleTypeChange(t)}
              >
                {t === '입사' ? '입사 (3종)' : t === '퇴사' ? '퇴사 (2종)' : '부서변경 (1종)'}
              </button>
            ))}
          </div>

          <div className="review-grid">
            <div className="form-group">
              <label htmlFor="rv-name">직원 선택 또는 이름 입력 *</label>
              <input
                id="rv-name"
                list="review-emp-list"
                value={draft.name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="이름 검색 (신규 인원은 직접 입력)"
                autoComplete="off"
              />
              <datalist id="review-emp-list">
                {employees.map((e, idx) => (
                  <option key={`${e.name}-${e.dept}-${e.birthKey || idx}`} value={formatEmployeeOption(e)}>
                    {`${e.status} · ${e.job || ''}${e.isHomonym && e.hireDate ? ` · 입사 ${e.hireDate}` : ''}`}
                  </option>
                ))}
              </datalist>
            </div>

            <div className="form-group">
              <label htmlFor="rv-dept">{draft.type === '변경' ? '변경 후 부서 *' : '부서 *'}</label>
              <input
                id="rv-dept"
                value={draft.dept}
                onChange={(e) => handleDeptChange(e.target.value)}
                placeholder={draft.type === '변경' && draft.sourceDept ? `현재: ${draft.sourceDept} → 새 부서 입력` : '예: 간호부, 원무과'}
              />
            </div>

            <div className="form-group">
              <label htmlFor="rv-job">직종</label>
              <input
                id="rv-job"
                value={draft.job}
                onChange={(e) => setDraft((p) => ({ ...p, job: e.target.value }))}
                placeholder="예: 간호사, 물리치료사"
              />
            </div>

            <div className="form-group">
              <label htmlFor="rv-date">{draft.type === '퇴사' ? '퇴사일 *' : draft.type === '변경' ? '변경일 *' : '입사일 *'}</label>
              <input
                id="rv-date"
                type="date"
                value={draft.effectiveDate}
                onChange={(e) => handleDateChange(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="rv-req-date">접근권한 요청일 (자동: 직전 평일)</label>
              <input
                id="rv-req-date"
                type="date"
                value={draft.requestDate}
                onChange={(e) => setDraft((p) => ({ ...p, requestDate: e.target.value }))}
              />
            </div>

            {draft.type === '변경' && (
              <div className="form-group">
                <label htmlFor="rv-memo">변경 메모 (선택)</label>
                <input
                  id="rv-memo"
                  value={draft.memo}
                  onChange={(e) => setDraft((p) => ({ ...p, memo: e.target.value }))}
                  placeholder="예: 외래 > 3W"
                />
              </div>
            )}

            {(isHomonymName || (draft.type === '입사' && !matchedEmployee && draft.name.trim())) && (
              <div className="form-group">
                <label htmlFor="rv-birth">
                  {isHomonymName ? '생년월일 6자리 (동명이인 구분 필수) *' : '생년월일 6자리 (미등록 신규자용)'}
                </label>
                <input
                  id="rv-birth"
                  inputMode="numeric"
                  maxLength={6}
                  value={draft.birth}
                  onChange={(e) => setDraft((p) => ({ ...p, birth: e.target.value.replace(/[^0-9]/g, '').slice(0, 6) }))}
                  placeholder="예: 950101"
                />
              </div>
            )}

            {draft.type === '입사' && !matchedEmployee && draft.name.trim() && (
              <div className="form-group">
                <label htmlFor="rv-phone">연락처 (미등록 신규자용)</label>
                <input
                  id="rv-phone"
                  type="tel"
                  value={draft.phone}
                  onChange={(e) => setDraft((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="예: 010-0000-0000"
                />
              </div>
            )}
          </div>

          <div className="review-actions">
            <button type="button" className="btn-secondary" onClick={addToQueue} disabled={busy}>
              <i className="ph-bold ph-plus" /> 목록에 담기 (여러 명 한 번에)
            </button>
            <button type="button" className="btn-primary" onClick={handleIssue} disabled={busy}>
              <i className="ph-bold ph-file-arrow-up" /> {
                queue.length + (draft.name.trim() ? 1 : 0) > 1
                  ? `총 ${queue.length + (draft.name.trim() ? 1 : 0)}명 서류 만들기`
                  : '서류 만들기'
              }
            </button>
          </div>

          {queue.length > 0 && (
            <div className="review-queue">
              <p className="review-queue-title">발급 대기 목록 ({queue.length}명)</p>
              <ul>
                {queue.map((item, idx) => (
                  <li key={`${item.name}-${idx}`}>
                    <span>
                      <strong>[{item.type}]</strong> {item.name} ({item.dept}{item.job ? ` / ${item.job}` : ''}{item.birth ? ` · ${item.birth}` : ''}) · 기준일 {item.effectiveDate}
                    </span>
                    <button type="button" className="review-remove-btn" onClick={() => removeFromQueue(idx)} aria-label={`${item.name} 삭제`}>
                      삭제
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {errorNotice && (
            <p className="form-submit-error" role="alert">
              <i className="ph-bold ph-warning-circle" aria-hidden="true" /> {errorNotice}
            </p>
          )}

          {statusNotice && (
            <div className="review-notice" role="status" aria-live="polite">
              <i className="ph-fill ph-info" /> {statusNotice}
            </div>
          )}
        </section>

        <section className="step-card review-card">
          <div className="review-list-header">
            <h2 id="review-table-heading">
              2. 발급 현황 ({filteredRows.length}건
              {monthFilter || statusFilter !== 'all' || searchQuery.trim() ? ` / 조회 ${rows.length}건` : ''}
              {totalRows > rows.length ? ` · 최근 ${rows.length}건만 표시 / 전체 ${totalRows}건` : ''})
            </h2>
            {pendingCount > 0 && (
              <button type="button" className="btn-primary" onClick={handleRetryPending} disabled={busy}>
                <i className="ph-bold ph-play" aria-hidden="true" /> 미완료·서명누락 {pendingCount}건 다시 발급
              </button>
            )}
          </div>

          <search className="review-search-area" aria-label="발급 현황 필터 및 검색">
            <div className="review-status-chips" role="group" aria-label="상태 필터">
              {[
                ['all', `전체 (${statusCounts.all})`],
                ['done', `완료 (${statusCounts.done})`],
                ['missing', `서명누락 (${statusCounts.missing})`],
                ...(statusCounts.other > 0 ? [['other', `기타/대기 (${statusCounts.other})`]] : [])
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={statusFilter === key}
                  className={`review-status-chip ${statusFilter === key ? 'active' : ''}`}
                  onClick={() => setStatusFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="review-filters">
              <select
                id="rv-month-filter"
                name="monthFilter"
                aria-label="월별 필터"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
              >
                <option value="">전체 월</option>
                {monthOptions.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
              <input
                id="rv-search"
                name="searchQuery"
                type="search"
                aria-label="이름 또는 부서 검색"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="이름·부서·직종 검색"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="search"
              />
            </div>
          </search>

          <div className="review-table-wrap" tabIndex={0} role="region" aria-labelledby="review-table-heading">
            <table className="review-table">
              <thead>
                <tr>
                  <th scope="col">이름 / 부서</th>
                  <th scope="col">구분</th>
                  <th scope="col">기준일</th>
                  <th scope="col">상태</th>
                  <th scope="col">서류 (PDF / 편집용 원본)</th>
                  <th scope="col">비고</th>
                  <th scope="col">관리</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="review-empty-cell" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '2rem' }}>
                      {rows.length === 0
                        ? '아직 발급 기록이 없습니다. 위에서 대상자를 입력하고 서류 만들기를 눌러 주세요.'
                        : '선택한 조건에 맞는 발급 기록이 없습니다.'}
                    </td>
                  </tr>
                ) : filteredRows.map((row) => (
                  <tr key={row.rowNumber} className={row.status === '서명누락' ? 'is-missing' : ''}>
                    <th scope="row" className="review-row-head">
                      <div><strong>{row.name}</strong></div>
                      <small>{row.dept}{row.job ? ` · ${row.job}` : ''}</small>
                    </th>
                    <td data-label="구분"><strong>{row.type}</strong></td>
                    <td data-label="기준일">{row.effectiveDate}</td>
                    <td data-label="상태">
                      <span className={`review-badge ${row.status === '발급완료' ? 'done' : row.status === '서명누락' ? 'missing' : 'warn'}`}>
                        {row.status || '대기'}
                      </span>
                    </td>
                    <td data-label="서류">
                      {row.status === '서명누락' && row.signatureLink ? (
                        <button
                          type="button"
                          className="review-copy-btn"
                          onClick={() => handleCopySignLink(row.signatureLink, row.rowNumber)}
                        >
                          <i className="ph-bold ph-copy" aria-hidden="true" /> {copiedRow === row.rowNumber ? '복사됨!' : '서명 링크 복사'}
                        </button>
                      ) : (
                        <div className="review-doc-chips">
                          <DocLinks label="동의서" doc={row.consent} />
                          <DocLinks label={row.type === '퇴사' ? '정보보호' : '보안서약'} doc={row.pledge} />
                          <DocLinks label="접근권한" doc={row.access} />
                        </div>
                      )}
                    </td>
                    <td data-label="비고"><small>{row.note}</small></td>
                    <td data-label="관리">
                      <div className="review-row-actions">
                        {row.status === '발급완료' && (
                          <button
                            type="button"
                            className="review-sync-btn"
                            disabled={busy}
                            onClick={() => handleSyncPdf(row)}
                            title="Google Docs 원본 수정 후 PDF 다시 만들기"
                            aria-label={`${row.name} PDF 갱신`}
                          >
                            PDF 갱신
                          </button>
                        )}
                        <button
                          type="button"
                          className="review-remove-btn"
                          disabled={busy}
                          onClick={() => handleDeleteRow(row)}
                          aria-label={`${row.name} 기록 삭제`}
                        >
                          삭제
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </>
  )
}

export default ReviewPortal
