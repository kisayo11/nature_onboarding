import React, { Component, Suspense, lazy, useState, useEffect } from 'react'
import OjtGuideModal, { OjtGuideSection } from './components/OjtGuideModal'
import { GOOGLE_APPS_SCRIPT_URL } from './config/api'

const OffboardingForm = lazy(() => import('./components/OffboardingForm'))
const MobileSignView = lazy(() => import('./components/MobileSignView'))
const RegistrationForm = lazy(() => import('./components/RegistrationForm'))
const AccessSignatureView = lazy(() => import('./components/AccessSignatureView'))
const ReviewPortal = lazy(() => import('./components/ReviewPortal'))

class ViewErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error) {
    console.error('화면 로딩 중 오류:', error)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="view-loading-fallback" role="alert">
          <p>화면을 불러오는 중 오류가 발생했습니다. 새 버전이 배포되었거나 네트워크가 불안정할 수 있습니다.</p>
          <button type="button" className="btn-primary" style={{ maxWidth: '240px' }} onClick={() => window.location.reload()}>
            페이지 새로고침
          </button>
        </main>
      )
    }
    return this.props.children
  }
}

const ViewFallback = () => (
  <div className="view-loading-fallback" role="status" aria-live="polite">
    <span className="submission-spinner" aria-hidden="true" />
    <span>화면을 불러오는 중입니다...</span>
  </div>
)

const App = () => {
  const [mode, setMode] = useState('onboarding') // 'onboarding', 'offboarding', 'access'
  const [view, setView] = useState('admin') // 'admin', 'mobile-sign', 'self-service', 'register'
  const [isOjtOpen, setIsOjtOpen] = useState(false)
  const googleAppsScriptUrl = GOOGLE_APPS_SCRIPT_URL


  useEffect(() => {
    const syncRouteFromLocation = () => {
      const hash = window.location.hash
      const params = new URLSearchParams(window.location.search)
      const modeParam = params.get('mode') || params.get('type')
      const viewParam = params.get('view')

      if (viewParam === 'mobile-sign') {
        setView('mobile-sign')
      } else if (viewParam === 'self-service') {
        setView('self-service')
      } else if (viewParam === 'register') {
        setView('register')
      } else if (viewParam === 'access-signature') {
        setView('access-signature')
      } else if (viewParam === 'simsa' || viewParam === 'review' || hash === '#simsa' || hash === '#심사팀') {
        setView('review')
      } else {
        setView('admin')
      }

      if (modeParam === 'offboarding' || hash === '#off' || hash === '#offboarding' || hash === '#퇴사자') {
        setMode('offboarding')
      } else if (modeParam === 'access' || hash === '#access' || hash === '#재직자') {
        setMode('access')
      } else {
        setMode('onboarding')
      }
    }

    syncRouteFromLocation()
    window.addEventListener('hashchange', syncRouteFromLocation)
    window.addEventListener('popstate', syncRouteFromLocation)
    return () => {
      window.removeEventListener('hashchange', syncRouteFromLocation)
      window.removeEventListener('popstate', syncRouteFromLocation)
    }
  }, [])

  useEffect(() => {
    const titles = {
      'mobile-sign': '모바일 전자서명 | 네이처요양병원',
      register: '인사기록카드 및 입사서약서 작성 | 네이처요양병원',
      'access-signature': '접근권한 요청서 서명 등록 | 네이처요양병원',
      review: '심사팀 입·퇴사 서류 발급 | 네이처요양병원',
      'self-service': mode === 'onboarding' ? '비대면 입사서약 | 네이처요양병원' : '비대면 퇴사서약 | 네이처요양병원',
      admin: '네이처요양병원 온보딩/오프보딩 허브'
    }
    document.title = titles[view] || titles.admin
  }, [view, mode])

  const switchMode = (newMode) => {
    setMode(newMode)
    window.location.hash = newMode === 'offboarding' ? 'off' : newMode === 'access' ? 'access' : 'on'
  }

  if (view === 'mobile-sign') {
    return (
      <ViewErrorBoundary>
        <Suspense fallback={<ViewFallback />}>
          <MobileSignView googleAppsScriptUrl={googleAppsScriptUrl} />
        </Suspense>
      </ViewErrorBoundary>
    )
  }

  if (view === 'register') {
    return (
      <ViewErrorBoundary>
        <Suspense fallback={<ViewFallback />}>
          <RegistrationForm googleAppsScriptUrl={googleAppsScriptUrl} />
        </Suspense>
      </ViewErrorBoundary>
    )
  }

  if (view === 'access-signature') {
    return (
      <ViewErrorBoundary>
        <Suspense fallback={<ViewFallback />}>
          <AccessSignatureView googleAppsScriptUrl={googleAppsScriptUrl} />
        </Suspense>
      </ViewErrorBoundary>
    )
  }

  if (view === 'review') {
    return (
      <ViewErrorBoundary>
        <Suspense fallback={<ViewFallback />}>
          <ReviewPortal />
        </Suspense>
      </ViewErrorBoundary>
    )
  }

  if (view === 'self-service') {
    if (mode === 'onboarding') {
      return (
        <ViewErrorBoundary>
          <Suspense fallback={<ViewFallback />}>
            <RegistrationForm googleAppsScriptUrl={googleAppsScriptUrl} />
          </Suspense>
        </ViewErrorBoundary>
      )
    }
    return (
      <div>
        <header className="header" style={{ padding: '2rem 1rem' }}>
          <div className="hospital-logo-wrap">
            <i className="ph-fill ph-hospital" aria-hidden="true"></i>
          </div>
          <h1>네이처요양병원 퇴사서약</h1>
          <p>모바일 서명 및 제출을 위한 비대면 작성 페이지입니다.</p>
        </header>
        <main style={{ padding: '1rem', maxWidth: '600px', margin: '0 auto' }}>
          <ViewErrorBoundary>
            <Suspense fallback={<ViewFallback />}>
              <OffboardingForm googleAppsScriptUrl={googleAppsScriptUrl} selfService={true} />
            </Suspense>
          </ViewErrorBoundary>
        </main>
      </div>
    )
  }

  return (
    <div>
      <header className="header">
        <div className="hospital-logo-wrap">
          <i className="ph-fill ph-hospital"></i>
        </div>
        <h1>{mode === 'onboarding' ? '입사를 환영합니다! 🎉' : mode === 'offboarding' ? '수고하셨습니다 🍀' : '재직자 전자서명'}</h1>
        <p>
          {mode === 'onboarding'
            ? '네이처요양병원 신규 가족을 위한 온보딩 허브입니다.'
            : mode === 'offboarding'
              ? '네이처요양병원 퇴사 절차를 진행해 주세요. 그동안의 노고에 진심으로 감사드립니다.'
              : '이름과 부서를 확인한 뒤 접근권한 요청서용 전자서명을 등록해 주세요.'}
        </p>

        {/* Mode Selector */}
        <div className="mode-selector" role="tablist" aria-label="이용 대상 선택" style={{ maxWidth: '510px', margin: '2rem auto 0', boxShadow: '0 4px 15px rgba(0,0,0,0.05)' }}>
          <button type="button" role="tab" aria-selected={mode === 'onboarding'} className={`mode-tab ${mode === 'onboarding' ? 'active' : ''}`} onClick={() => switchMode('onboarding')}>
            <i className="ph ph-user-plus" aria-hidden="true" style={{ marginRight: '0.4rem' }}></i> 입사자
          </button>
          <button type="button" role="tab" aria-selected={mode === 'offboarding'} className={`mode-tab ${mode === 'offboarding' ? 'active' : ''}`} onClick={() => switchMode('offboarding')}>
            <i className="ph ph-user-minus" aria-hidden="true" style={{ marginRight: '0.4rem' }}></i> 퇴사자
          </button>
          <button type="button" role="tab" aria-selected={mode === 'access'} className={`mode-tab ${mode === 'access' ? 'active' : ''}`} onClick={() => switchMode('access')}>
            <i className="ph ph-identification-card" aria-hidden="true" style={{ marginRight: '0.4rem' }}></i> 재직자
          </button>
        </div>
      </header>

      <main className={`timeline ${mode !== 'onboarding' ? 'timeline--single' : ''}`}>
        {mode === 'onboarding' ? (
          <>
            {/* Top Fixed OJT Section */}
            <OjtGuideSection googleAppsScriptUrl={googleAppsScriptUrl} />

            {/* Step 1: 인사기록카드 및 입사서약서 작성 */}
            <article className="step-card visible">
              <div className="step-header">
                <div className="step-badge">1</div>
                <div className="step-title-wrapper">
                  <h2>인사기록카드 및 입사서약서 작성</h2>
                  <p className="step-desc">기초 인사정보 등록 + 필수 서약·교육·접근권한 확인 및 1회 통합 전자서명</p>
                </div>
              </div>
              <div className="step-body">
                <ul className="check-list">
                  <li><i className="ph-fill ph-clock" aria-hidden="true"></i> <strong>소요 시간:</strong> 약 5~10분 내외 (단 1회 작성으로 종결)</li>
                  <li><i className="ph-fill ph-file-text" aria-hidden="true"></i> 개인정보 수집·이용 동의서, 안전보건교육, 개인정보서약서, 접근권한 부여요청을 한 번에 확인·서명합니다.</li>
                </ul>
                <div className="action-group">
                  <a href="?view=register" className="btn-primary">
                    <i className="ph-bold ph-pencil-simple" aria-hidden="true"></i> 인사기록카드 및 입사서약 작성
                  </a>
                  <span className="url-hint">웹에서 바로 작성 및 서명할 수 있습니다.</span>
                </div>
              </div>
            </article>

            {/* Step 2: 범죄경력조회 */}
            <article className="step-card visible">
              <div className="step-header">
                <div className="step-badge">2</div>
                <div className="step-title-wrapper">
                  <h2>범죄경력조회 사전 동의</h2>
                  <p className="step-desc">의료법 및 관련 복지법 기반 필수 전력 시스템 조회</p>
                </div>
              </div>
              <div className="step-body">
                <p style={{ fontSize: '0.95rem', color: 'var(--text-main)', marginBottom: '1rem' }}>
                  경찰청 범죄경력회보서 발급시스템에서 <strong>'취업예정자 발급동의'</strong>를 통해 진행합니다.<br />
                  지원하시는 직종에 따라 <strong>조회해야 할 법령 항목이 다르니</strong> 아래 표를 확인해 주의해서 체크해 주세요.
                </p>

                <div className="role-breakdown">
                  <div className="role-group" style={{ borderLeftColor: '#3B82F6' }}>
                    <h3><i className="ph-fill ph-stethoscope" aria-hidden="true"></i> 의사 / 간호사(RN)</h3>
                    <p style={{ marginBottom: '0.5rem', color: '#BE123C' }}><strong>총 3회 신청 (아래 3가지 항목 모두 발급)</strong></p>
                    <div>
                      <span className="tag">성범죄경력 및 아동학대</span>
                      <span className="tag">노인학대</span>
                      <span className="tag">장애인 학대</span>
                    </div>
                  </div>

                  <div className="role-group" style={{ borderLeftColor: '#10B981' }}>
                    <h3><i className="ph-fill ph-bandaids" aria-hidden="true"></i> 물리/작업치료사, 간호조무사(AN)</h3>
                    <p style={{ marginBottom: '0.5rem', color: '#BE123C' }}><strong>총 3회 신청 (아래 3가지 항목 모두 발급)</strong></p>
                    <div>
                      <span className="tag">노인학대</span>
                      <span className="tag">장애인 학대</span>
                      <span className="tag">성범죄 경력</span>
                    </div>
                  </div>

                  <div className="role-group admin" style={{ borderLeftColor: '#64748B' }}>
                    <h3><i className="ph-fill ph-desktop" aria-hidden="true"></i> 기타 (원무/행정/시설/영양 등)</h3>
                    <p style={{ marginBottom: '0.5rem', color: '#BE123C' }}><strong>총 1회 신청</strong></p>
                    <div>
                      <span className="tag">노인학대</span>
                    </div>
                  </div>
                </div>

                <ul className="check-list" style={{ marginTop: 0 }}>
                  <li><i className="ph-bold ph-check-circle"></i> <strong>준비물:</strong> 공동/금융인증서 또는 간편인증(PASS, 카카오톡 등)</li>
                </ul>

                <div className="action-group" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ backgroundColor: 'rgba(255,255,255,0.4)', padding: '1rem', borderRadius: '12px', border: '1px solid rgba(0,0,0,0.05)' }}>
                    <a href="https://crims.police.go.kr/" target="_blank" rel="noreferrer" className="btn-primary btn-outline" style={{ marginBottom: '0.5rem' }}>
                      <i className="ph-bold ph-shield-check"></i> 경찰청 발급시스템 사이트 이동
                    </a>
                    <a href="https://drive.google.com/file/d/1iQe7nIehb5H2MHYGlAbEHXIhIJpV8N6d/view?usp=sharing" target="_blank" rel="noreferrer" className="btn-primary" style={{ background: 'linear-gradient(135deg, #475569, #334155)', marginBottom: '0.5rem', boxShadow: '0 8px 25px rgba(71, 85, 105, 0.4)' }}>
                      <i className="ph-bold ph-file-pdf"></i> 안내 매뉴얼 열기 (필독)
                    </a>
                    <span className="url-hint">https://crims.police.go.kr/</span>
                  </div>
                </div>
              </div>
            </article>

            {/* Step 3: 당일 준비 */}
            <article className="step-card optional visible">
              <div className="step-header">
                <div className="step-badge">3</div>
                <div className="step-title-wrapper">
                  <h2>[출근 준비] 실물 서류 및 인프라</h2>
                  <p className="step-desc">첫 출근 시 총무팀/원무과 제출 사항</p>
                </div>
              </div>
              <div className="step-body">
                <ul className="check-list">
                  <li><i className="ph-bold ph-files"></i> <strong>필수 서류:</strong> 등본 1통, 통장 사본, 면허/자격증 사본</li>
                  <li><i className="ph-bold ph-thermometer"></i> <strong>건강진단서:</strong> 채용신체검사서
                    <span className="text-warning">※ 잠복결핵 및 B형 간염 검사는 본원(네이처요양병원)에서 진행 가능</span>
                  </li>
                  <li><i className="ph-bold ph-car"></i> <strong>차량 등록:</strong> 출퇴근 차량 번호 원무과 등록
                    <span className="text-warning">※ SUV 전 차종 및 대형 승용차량은 병원 주차타워 구조상 등록 불가</span>
                  </li>
                </ul>
              </div>
            </article>

            {/* Step 4: 신규직원 OJT & 병원생활 가이드 */}
            <article className="step-card optional visible">
              <div className="step-header">
                <div className="step-badge">4</div>
                <div className="step-title-wrapper">
                  <h2>신규직원 OJT & 병원생활 가이드</h2>
                  <p className="step-desc">부서별 내선번호, 층별 주요 시설, 그룹웨어 접속 및 복지 혜택</p>
                </div>
              </div>
              <div className="step-body">
                <div className="info-grid">
                  <div className="info-box highlight">
                    <i className="ph-bold ph-wifi-high"></i>
                    <h3>Open Wi-Fi 네트워크</h3>
                    <p><strong>SSID:</strong> NatureHospital</p>
                  </div>
                  <div className="info-box">
                    <i className="ph-bold ph-book-open-text"></i>
                    <h3>신규직원 OJT 퀵 가이드</h3>
                    <p>
                      내선번호 검색, 층별 시설, bizmeka 그룹웨어, 카페 20% 할인 등 꿀팁 모음
                    </p>
                    <button
                      onClick={() => setIsOjtOpen(true)}
                      className="btn-primary"
                      style={{ marginTop: '0.8rem', width: '100%', fontSize: '0.88rem', padding: '0.6rem 1rem' }}
                    >
                      <i className="ph-bold ph-list-magnifying-glass"></i> OJT 퀵 가이드 열기
                    </button>
                  </div>
                </div>
              </div>
            </article>
          </>
        ) : mode === 'offboarding' ? (
          /* Offboarding (Only Form is shown for clean Offboarding flow) */
          <ViewErrorBoundary>
            <Suspense fallback={<ViewFallback />}>
              <OffboardingForm googleAppsScriptUrl={googleAppsScriptUrl} />
            </Suspense>
          </ViewErrorBoundary>
        ) : (
          <ViewErrorBoundary>
            <Suspense fallback={<ViewFallback />}>
              <AccessSignatureView googleAppsScriptUrl={googleAppsScriptUrl} embedded={true} />
            </Suspense>
          </ViewErrorBoundary>
        )}
      </main>

      <footer className="footer">
        <p>온보딩/오프보딩 준비 중 막히는 부분이 있으시다면 언제든 총무팀/원무과로 문의해 주세요.</p>
        <div className="contact-pill-wrap">
          <div className="contact-pill">
            <i className="ph-fill ph-phone"></i> 내선 905
          </div>
          <div className="contact-pill">
            <i className="ph-fill ph-envelope-simple"></i> naturehello3@gmail.com
          </div>
        </div>
        <p style={{ marginTop: '2rem', fontSize: '0.8rem', opacity: 0.6 }}>&copy; 2026 네이처요양병원. All rights reserved.</p>
      </footer>

      {/* OJT Modal */}
      <OjtGuideModal isOpen={isOjtOpen} onClose={() => setIsOjtOpen(false)} googleAppsScriptUrl={googleAppsScriptUrl} />
    </div>
  )
}

export default App
