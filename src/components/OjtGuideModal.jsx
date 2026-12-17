import React, { useState, useEffect, useRef } from 'react'

const OJT_CACHE_KEY = 'nature_ojt_cache_v1'
const OJT_CACHE_TTL_MS = 5 * 60 * 1000
let memoryOjtCache = null
let inflightOjtRequest = null

function safeExternalUrl(raw) {
  const text = String(raw || '').trim()
  if (!text) return ''
  const candidate = /^https?:\/\//i.test(text) ? text : (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(text) ? `https://${text}` : '')
  try {
    const parsed = new URL(candidate)
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') ? parsed.href : ''
  } catch {
    return ''
  }
}

function readCachedOjt() {
  if (memoryOjtCache) return memoryOjtCache
  try {
    const raw = sessionStorage.getItem(OJT_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && parsed.data) {
      memoryOjtCache = parsed
      return parsed
    }
  } catch {
    return null
  }
  return null
}

function writeCachedOjt(data) {
  const entry = { data, fetchedAt: Date.now() }
  memoryOjtCache = entry
  try {
    sessionStorage.setItem(OJT_CACHE_KEY, JSON.stringify(entry))
  } catch {
    // sessionStorage quota errors are non-fatal
  }
}

function fetchOjtShared(googleAppsScriptUrl) {
  if (inflightOjtRequest) return inflightOjtRequest
  inflightOjtRequest = fetch(`${googleAppsScriptUrl}?action=getOjtData`)
    .then((res) => res.json())
    .then((payload) => {
      if (payload && payload.result === 'success' && payload.data) {
        writeCachedOjt(payload.data)
        return payload.data
      }
      throw new Error('OJT 데이터를 불러오지 못했습니다.')
    })
    .finally(() => {
      inflightOjtRequest = null
    })
  return inflightOjtRequest
}

// OJT 메인 콘텐츠 컴포넌트 (구글 시트 동적 연동 + Stale-While-Revalidate 공유 캐시)
export const OjtGuideContent = ({ googleAppsScriptUrl }) => {
  const cached = readCachedOjt()
  const [activeTab, setActiveTab] = useState('contacts')
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(!cached)
  const [isLiveSheet, setIsLiveSheet] = useState(Boolean(cached))
  const [loadError, setLoadError] = useState('')

  const [contacts, setContacts] = useState(() => cached?.data?.contacts || [])
  const [floors, setFloors] = useState(() => cached?.data?.floors || [])
  const [tools, setTools] = useState(() => cached?.data?.tools || [])
  const [welfare, setWelfare] = useState(() => cached?.data?.welfare || [])

  useEffect(() => {
    if (!googleAppsScriptUrl) return undefined
    let active = true
    const existing = readCachedOjt()
    const isFresh = existing && (Date.now() - existing.fetchedAt < OJT_CACHE_TTL_MS)
    if (existing) {
      setContacts(existing.data.contacts || [])
      setFloors(existing.data.floors || [])
      setTools(existing.data.tools || [])
      setWelfare(existing.data.welfare || [])
      setIsLiveSheet(true)
      setLoading(false)
      if (isFresh) return undefined
    } else {
      setLoading(true)
    }

    setLoadError('')
    fetchOjtShared(googleAppsScriptUrl)
      .then((sheetData) => {
        if (!active) return
        setContacts(sheetData.contacts || [])
        setFloors(sheetData.floors || [])
        setTools(sheetData.tools || [])
        setWelfare(sheetData.welfare || [])
        setIsLiveSheet(true)
      })
      .catch((err) => {
        console.error('OJT 구글 시트 연동 오류:', err)
        if (active && !existing) setLoadError('OJT 데이터를 불러오는 중 네트워크 오류가 발생했습니다.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [googleAppsScriptUrl])

  const normalizedQuery = searchTerm.trim().toLowerCase()
  const filteredContacts = contacts.filter(
    (c) =>
      !normalizedQuery ||
      String(c.role || '').toLowerCase().includes(normalizedQuery) ||
      String(c.name || '').toLowerCase().includes(normalizedQuery) ||
      String(c.ext || '').toLowerCase().includes(normalizedQuery) ||
      String(c.dept || '').toLowerCase().includes(normalizedQuery)
  )

  return (
    <div className="ojt-inner-wrapper">
      <div className="ojt-sync-bar">
        <span className={`sync-status ${isLiveSheet ? 'live' : 'default'}`}>
          <i className={`ph-fill ${isLiveSheet ? 'ph-check-circle' : 'ph-cloud'}`} aria-hidden="true"></i>
          {isLiveSheet ? '구글 시트 연동 완료 (실시간 동기화)' : '스프레드시트 연동 준비됨'}
        </span>
        {loading && <span className="sync-loading" role="status">데이터 불러오는 중...</span>}
      </div>

      <div className="ojt-nav-tabs" role="tablist" aria-label="OJT 안내 항목">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'contacts'}
          className={`ojt-tab ${activeTab === 'contacts' ? 'active' : ''}`}
          onClick={() => setActiveTab('contacts')}
        >
          <i className="ph-fill ph-phone-call" aria-hidden="true"></i> 내선번호 &amp; 담당자 ({contacts.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'floors'}
          className={`ojt-tab ${activeTab === 'floors' ? 'active' : ''}`}
          onClick={() => setActiveTab('floors')}
        >
          <i className="ph-fill ph-buildings" aria-hidden="true"></i> 층별 주요 시설 ({floors.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'tools'}
          className={`ojt-tab ${activeTab === 'tools' ? 'active' : ''}`}
          onClick={() => setActiveTab('tools')}
        >
          <i className="ph-fill ph-desktop-tower" aria-hidden="true"></i> 업무 협업 도구
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'welfare'}
          className={`ojt-tab ${activeTab === 'welfare' ? 'active' : ''}`}
          onClick={() => setActiveTab('welfare')}
        >
          <i className="ph-fill ph-gift" aria-hidden="true"></i> 복리후생 &amp; 꿀팁
        </button>
      </div>

      <div className="ojt-content-body">
        {activeTab === 'contacts' && (
          <div className="ojt-tab-pane">
            <search className="ojt-search-box">
              <i className="ph-bold ph-magnifying-glass" aria-hidden="true"></i>
              <input
                id="ojt-search"
                name="ojtSearch"
                type="search"
                aria-label="내선번호 및 담당자 검색"
                placeholder="부서, 담당자 이름, 내선번호 빠른 검색 (예: 원무, 905)"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="search"
              />
              {searchTerm && (
                <button type="button" className="search-clear-btn" onClick={() => setSearchTerm('')}>
                  초기화
                </button>
              )}
            </search>

            <div className="contact-grid">
              {filteredContacts.length > 0 ? (
                filteredContacts.map((contact, idx) => (
                  <div className="contact-card" key={`${contact.dept}-${contact.name}-${idx}`}>
                    <div className="contact-role-row">
                      <span className="contact-dept-tag">{contact.dept}</span>
                      <span className="contact-ext">
                        <i className="ph-fill ph-phone" aria-hidden="true"></i> <strong>내선 {contact.ext}</strong>
                      </span>
                    </div>
                    <h4 className="contact-name">{contact.name}</h4>
                    <p className="contact-role">{contact.role}</p>
                  </div>
                ))
              ) : (
                <div className="no-result" role="status">
                  <i className="ph-bold ph-warning-circle" aria-hidden="true"></i>
                  <p>{loadError || (loading ? '내선번호를 불러오는 중입니다...' : '검색 결과가 없습니다.')}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'floors' && (
          <div className="ojt-tab-pane">
            <div className="floor-list">
              {floors.map((item, idx) => (
                <div className="floor-card" key={`${item.floor}-${idx}`}>
                  <div className="floor-badge">{item.floor}</div>
                  <div className="floor-detail">
                    <h4>{item.title}</h4>
                    <p>{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'tools' && (
          <div className="ojt-tab-pane">
            <div className="tools-grid">
              {tools.map((tool, idx) => (
                <div className="tool-card" key={`${tool.name}-${idx}`}>
                  <div className="tool-icon-wrap">
                    <i className={`ph-fill ${tool.icon || 'ph-desktop'}`} aria-hidden="true"></i>
                  </div>
                  <div className="tool-info">
                    <div className="tool-header">
                      <h4>{tool.name}</h4>
                      {tool.badge && <span className="tool-badge">{tool.badge}</span>}
                    </div>
                    <p>{tool.category}</p>
                    {safeExternalUrl(tool.url) ? (
                      <a
                        href={safeExternalUrl(tool.url)}
                        target="_blank"
                        rel="noreferrer"
                        className="tool-link-btn"
                      >
                        접속 페이지 열기 <i className="ph-bold ph-arrow-square-out" aria-hidden="true"></i>
                      </a>
                    ) : (
                      <span className="tool-note">※ 사내 PC 내부 프로그램 실행</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'welfare' && (
          <div className="ojt-tab-pane">
            <div className="welfare-grid">
              {welfare.map((item, idx) => (
                <div className="welfare-card" key={`${item.title}-${idx}`}>
                  <div className="welfare-icon" style={{ background: '#EFF6FF', color: '#2563EB' }}>
                    <i className={`ph-fill ${item.icon || 'ph-gift'}`} aria-hidden="true"></i>
                  </div>
                  <div className="welfare-content">
                    <h4>{item.title}</h4>
                    <p>{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export const OjtGuideSection = ({ googleAppsScriptUrl, defaultOpen = false }) => {
  const [isExpanded, setIsExpanded] = useState(defaultOpen)

  return (
    <article className={`step-card ojt-top-card visible ${isExpanded ? 'expanded' : 'collapsed'}`}>
      <button
        type="button"
        className="step-header ojt-accordion-header"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', textAlign: 'left', minWidth: 0 }}>
          <div className="step-badge ojt-badge-top">OJT</div>
          <div className="step-title-wrapper">
            <h2 style={{ margin: 0, fontSize: '1.15rem', color: '#0F766E', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              🎉 네이처 요양병원 신규직원 퀵 가이드
            </h2>
          </div>
        </div>
        <span className="accordion-toggle-btn">
          <span>{isExpanded ? '가이드 접기' : '가이드 펼쳐보기'}</span>
          <i className={`ph-bold ${isExpanded ? 'ph-caret-up' : 'ph-caret-down'}`} aria-hidden="true" style={{ fontSize: '1.2rem' }}></i>
        </span>
      </button>

      {isExpanded && (
        <div className="step-body ojt-accordion-body" style={{ borderTop: '1px solid #CCFBF1', marginTop: '0.8rem', paddingTop: '1rem', animation: 'fadeIn 0.25s ease-out' }}>
          <OjtGuideContent googleAppsScriptUrl={googleAppsScriptUrl} />
        </div>
      )}
    </article>
  )
}

// 네이티브 <dialog> 모달 (포커스 트랩, Esc/모바일 뒤로가기, 포커스 복귀, light-dismiss 폴백 포함)
const OjtGuideModal = ({ isOpen, onClose, googleAppsScriptUrl }) => {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (isOpen && !dialog.open) {
      dialog.showModal()
    } else if (!isOpen && dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return undefined

    // Safari 등 closedby="any" 미지원 브라우저용 바깥 클릭 닫기 폴백 (드래그 선택 오작동 방지)
    let pressedOutside = false
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect()
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
    }
    const onPointerDown = (e) => { pressedOutside = isOutside(e) }
    const onPointerUp = (e) => { if (pressedOutside && isOutside(e) && dialog.open) dialog.close() }
    dialog.addEventListener('pointerdown', onPointerDown)
    dialog.addEventListener('pointerup', onPointerUp)
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown)
      dialog.removeEventListener('pointerup', onPointerUp)
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="ojt-dialog"
      aria-labelledby="ojt-modal-title"
      closedby="any"
      onClose={onClose}
    >
      <div className="ojt-modal-header">
        <div className="ojt-title-area">
          <span className="ojt-badge">DYNAMIC OJT GUIDE</span>
          <h1 id="ojt-modal-title">네이처요양병원 신규직원 퀵 가이드 📖</h1>
        </div>
        <button type="button" className="ojt-close-btn" onClick={() => dialogRef.current?.close()} aria-label="닫기">
          <i className="ph-bold ph-x" aria-hidden="true"></i>
        </button>
      </div>

      <div className="ojt-modal-body">
        {isOpen && <OjtGuideContent googleAppsScriptUrl={googleAppsScriptUrl} />}
      </div>

      <div className="ojt-modal-footer">
        <a
          href="https://canva.link/g8bugzxr009205c"
          target="_blank"
          rel="noreferrer"
          className="canva-original-btn"
        >
          <i className="ph-bold ph-presentation-chart" aria-hidden="true"></i> Canva 원본 OJT 슬라이드
        </a>
      </div>
    </dialog>
  )
}

export default OjtGuideModal
