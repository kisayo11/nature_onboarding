import React, { Component, Suspense, lazy, useState, useEffect } from 'react'
import NatureLogo from './components/NatureLogo'
import OjtGuideModal from './components/OjtGuideModal'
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
          <button type="button" className="btn-primary wizard-next-btn" onClick={() => window.location.reload()}>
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
  const [mode, setMode] = useState('onboarding')
  const [view, setView] = useState('admin')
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
          <MobileSignView />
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
          <AccessSignatureView />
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
        <header className="header">
          <div className="header-brand-row">
            <NatureLogo size={42} />
          </div>
          <h1>비대면 퇴사 서류 제출</h1>
          <p>모바일에서 서류를 확인하고 전자서명을 제출할 수 있습니다.</p>
        </header>
        <main className="compact-page">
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
      <a href="#main-content" className="skip-link visually-hidden">본문으로 바로가기</a>

      <header className="header">
        <div className="header-brand-row">
          <NatureLogo size={46} />
        </div>
        <h1>
          {mode === 'onboarding'
            ? '입사를 환영합니다'
            : mode === 'offboarding'
              ? '그동안 수고하셨습니다'
              : '재직자 전자서명'}
        </h1>
        <p>
          {mode === 'onboarding'
            ? '신규 직원을 위한 입사 서류 작성 및 병원 생활 안내입니다.'
            : mode === 'offboarding'
              ? '퇴사 서류 확인 및 전자서명 제출을 진행해 주세요.'
              : '이름·부서·생년월일을 확인한 뒤 접근권한 요청서용 전자서명을 등록합니다.'}
        </p>

        <div className="mode-selector mode-selector--hero" role="tablist" aria-label="이용 대상 선택">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'onboarding'}
            className={`mode-tab ${mode === 'onboarding' ? 'active' : ''}`}
            onClick={() => switchMode('onboarding')}
          >
            <i className="ph ph-user-plus" aria-hidden="true"></i> 입사자
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'offboarding'}
            className={`mode-tab ${mode === 'offboarding' ? 'active' : ''}`}
            onClick={() => switchMode('offboarding')}
          >
            <i className="ph ph-user-minus" aria-hidden="true"></i> 퇴사자
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'access'}
            className={`mode-tab ${mode === 'access' ? 'active' : ''}`}
            onClick={() => switchMode('access')}
          >
            <i className="ph ph-identification-card" aria-hidden="true"></i> 재직자
          </button>
        </div>
      </header>

      <main id="main-content" className="timeline" tabIndex={-1}>
        {mode === 'onboarding' ? (
          <>
            {/* 1줄 빠른 OJT 진입 바 (Step 1을 첫 화면 상단에 유지) */}
            <div className="ojt-quick-strip">
              <span className="ojt-quick-strip-text">
                <i className="ph-fill ph-book-open-text" aria-hidden="true"></i>
                <span>내선번호·층별 시설·그룹웨어·복지 안내가 필요하신가요?</span>
              </span>
              <button type="button" className="ojt-quick-strip-btn" onClick={() => setIsOjtOpen(true)}>
                <i className="ph-bold ph-list-magnifying-glass" aria-hidden="true"></i> OJT 퀵 가이드 열기
              </button>
            </div>

            {/* Step 1: 인사기록카드 및 입사서약서 작성 */}
            <article className="step-card step-card--primary">
              <div className="step-header">
                <div className="step-badge">1</div>
                <div className="step-title-wrapper">
                  <h2>인사기록카드 및 입사서약서 작성</h2>
                  <p className="step-desc">기초 인사정보 등록 · 필수 서약·교육·접근권한 확인 · 1회 통합 전자서명</p>
                </div>
              </div>
              <ul className="check-list">
                <li><i className="ph-fill ph-clock" aria-hidden="true"></i> <strong>소요 시간:</strong> 약 5~10분 (1회 작성으로 입사 서류 일괄 완료)</li>
                <li><i className="ph-fill ph-file-text" aria-hidden="true"></i> 개인정보 수집·이용 동의서, 안전보건교육, 개인정보서약서, 접근권한 부여요청을 한 번에 확인·서명합니다.</li>
              </ul>
              <div className="action-group">
                <a href="?view=register" className="btn-primary">
                  <i className="ph-bold ph-pencil-simple" aria-hidden="true"></i> 인사기록카드 및 입사서약 작성하기
                </a>
                <span className="url-hint">작성 중인 내용은 주민번호·서명을 제외하고 임시저장됩니다.</span>
              </div>
            </article>

            {/* Step 2: 범죄경력조회 */}
            <article className="step-card">
              <div className="step-header">
                <div className="step-badge">2</div>
                <div className="step-title-wrapper">
                  <h2>범죄경력조회 사전 동의</h2>
                  <p className="step-desc">의료법 및 관련 복지법 기반 필수 전력 조회</p>
                </div>
              </div>
              <p className="section-subguide">
                경찰청 범죄경력회보서 발급시스템에서 <strong>취업예정자 발급동의</strong>로 진행합니다. 직종별로 조회 항목이 다르니 아래 기준을 확인해 주세요.
              </p>

              <div className="role-breakdown">
                <div className="role-group">
                  <h3><i className="ph-fill ph-stethoscope" aria-hidden="true"></i> 의사 · 간호사(RN)</h3>
                  <p className="role-count">총 3회 신청 (아래 3개 항목 모두 발급)</p>
                  <div className="tag-list">
                    <span className="tag">성범죄경력 및 아동학대</span>
                    <span className="tag">노인학대</span>
                    <span className="tag">장애인 학대</span>
                  </div>
                </div>

                <div className="role-group role-group--therapist">
                  <h3><i className="ph-fill ph-bandaids" aria-hidden="true"></i> 물리·작업치료사 · 간호조무사(AN)</h3>
                  <p className="role-count">총 3회 신청 (아래 3개 항목 모두 발급)</p>
                  <div className="tag-list">
                    <span className="tag">노인학대</span>
                    <span className="tag">장애인 학대</span>
                    <span className="tag">성범죄 경력</span>
                  </div>
                </div>

                <div className="role-group role-group--admin">
                  <h3><i className="ph-fill ph-desktop" aria-hidden="true"></i> 기타 (원무·행정·시설·영양 등)</h3>
                  <p className="role-count">총 1회 신청</p>
                  <div className="tag-list">
                    <span className="tag">노인학대</span>
                  </div>
                </div>
              </div>

              <ul className="check-list">
                <li><i className="ph-bold ph-check-circle" aria-hidden="true"></i> <strong>준비물:</strong> 공동·금융인증서 또는 간편인증(PASS, 카카오톡 등)</li>
              </ul>

              <div className="action-group">
                <div className="action-row">
                  <a href="https://crims.police.go.kr/" target="_blank" rel="noreferrer" className="btn-outline">
                    <i className="ph-bold ph-shield-check" aria-hidden="true"></i> 경찰청 발급시스템 이동
                  </a>
                  <a href="https://drive.google.com/file/d/1iQe7nIehb5H2MHYGlAbEHXIhIJpV8N6d/view?usp=sharing" target="_blank" rel="noreferrer" className="btn-secondary">
                    <i className="ph-bold ph-file-pdf" aria-hidden="true"></i> 발급 안내 매뉴얼 (필독)
                  </a>
                </div>
                <span className="url-hint">https://crims.police.go.kr/</span>
              </div>
            </article>

            {/* Step 3: 당일 준비 */}
            <article className="step-card optional">
              <div className="step-header">
                <div className="step-badge">3</div>
                <div className="step-title-wrapper">
                  <h2>출근 준비 · 실물 서류 및 인프라</h2>
                  <p className="step-desc">첫 출근 시 총무팀·원무과 제출 사항</p>
                </div>
              </div>
              <ul className="check-list">
                <li><i className="ph-bold ph-files" aria-hidden="true"></i> <strong>필수 서류:</strong> 주민등록등본 1통, 급여 통장 사본, 면허·자격증 사본</li>
                <li>
                  <i className="ph-bold ph-thermometer" aria-hidden="true"></i> <strong>건강진단서:</strong> 채용신체검사서
                  <span className="text-warning">잠복결핵 및 B형 간염 검사는 본원(네이처요양병원)에서 진행 가능합니다.</span>
                </li>
                <li>
                  <i className="ph-bold ph-car" aria-hidden="true"></i> <strong>차량 등록:</strong> 출퇴근 차량 번호 원무과 등록
                  <span className="text-warning">SUV 전 차종 및 대형 승용차량은 병원 주차타워 구조상 등록이 불가합니다.</span>
                </li>
              </ul>
            </article>

            {/* Step 4: 원내 인프라 & OJT */}
            <article className="step-card optional">
              <div className="step-header">
                <div className="step-badge">4</div>
                <div className="step-title-wrapper">
                  <h2>원내 Wi-Fi 및 신규직원 OJT 가이드</h2>
                  <p className="step-desc">부서별 내선번호, 층별 시설, 그룹웨어 접속 및 복리후생</p>
                </div>
              </div>
              <div className="info-grid">
                <div className="info-box highlight">
                  <i className="ph-bold ph-wifi-high" aria-hidden="true"></i>
                  <h3>Open Wi-Fi 네트워크</h3>
                  <p><strong>SSID:</strong> NatureHospital</p>
                </div>
                <div className="info-box">
                  <i className="ph-bold ph-book-open-text" aria-hidden="true"></i>
                  <h3>신규직원 OJT 퀵 가이드</h3>
                  <p>내선번호 검색, 층별 시설, bizmeka 그룹웨어, 카페 할인 등</p>
                  <button type="button" onClick={() => setIsOjtOpen(true)} className="btn-outline">
                    <i className="ph-bold ph-list-magnifying-glass" aria-hidden="true"></i> OJT 퀵 가이드 열기
                  </button>
                </div>
              </div>
            </article>
          </>
        ) : mode === 'offboarding' ? (
          <ViewErrorBoundary>
            <Suspense fallback={<ViewFallback />}>
              <OffboardingForm googleAppsScriptUrl={googleAppsScriptUrl} />
            </Suspense>
          </ViewErrorBoundary>
        ) : (
          <ViewErrorBoundary>
            <Suspense fallback={<ViewFallback />}>
              <AccessSignatureView embedded={true} />
            </Suspense>
          </ViewErrorBoundary>
        )}
      </main>

      <footer className="footer">
        <p>진행 중 도움이 필요하시면 총무팀·원무과로 편하게 문의해 주세요.</p>
        <div className="contact-pill-wrap">
          <span className="contact-pill">
            <i className="ph-fill ph-phone" aria-hidden="true"></i> 내선 905
          </span>
          <span className="contact-pill">
            <i className="ph-fill ph-envelope-simple" aria-hidden="true"></i> naturehello3@gmail.com
          </span>
        </div>
        <p className="footer-copy">&copy; 2026 네이처요양병원. All rights reserved.</p>
      </footer>

      <OjtGuideModal isOpen={isOjtOpen} onClose={() => setIsOjtOpen(false)} googleAppsScriptUrl={googleAppsScriptUrl} />
    </div>
  )
}

export default App
