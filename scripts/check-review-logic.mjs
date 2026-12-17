import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const source = fs.readFileSync(new URL('../backend_script.js', import.meta.url), 'utf8')
const context = { Date, Math, Number, String, Array, Object, RegExp, Error, JSON, isNaN }
vm.createContext(context)
vm.runInContext(source, context)

// 1. previousWeekdayIso (주말 건너뛰기 및 월·연 경계)
assert.equal(context.previousWeekdayIso('2026-01-12'), '2026-01-09') // 월 -> 금
assert.equal(context.previousWeekdayIso('2026-01-16'), '2026-01-15') // 금 -> 목
assert.equal(context.previousWeekdayIso('2026-01-31'), '2026-01-30') // 토 -> 금
assert.equal(context.previousWeekdayIso('2026-02-01'), '2026-01-30') // 일 -> 금
assert.equal(context.previousWeekdayIso('2026-03-02'), '2026-02-27') // 월초 월 -> 전월 금
assert.equal(context.previousWeekdayIso('2026-01-01'), '2025-12-31') // 연초 목 -> 전년 말 수
assert.equal(context.previousWeekdayIso(''), '')

// 2. normalizeReviewType
assert.equal(context.normalizeReviewType('입사'), '입사')
assert.equal(context.normalizeReviewType('접근권한 부여'), '입사')
assert.equal(context.normalizeReviewType('퇴사'), '퇴사')
assert.equal(context.normalizeReviewType('접근권한 말소'), '퇴사')
assert.equal(context.normalizeReviewType('변경'), '변경')
assert.equal(context.normalizeReviewType('부서변경'), '변경')
assert.equal(context.normalizeReviewType('기타'), '')

// 3. formatIsoDate
assert.equal(context.formatIsoDate('2026. 1. 2'), '2026-01-02')
assert.equal(context.formatIsoDate('2026-12-05'), '2026-12-05')
assert.equal(context.formatIsoDate('invalid'), '')

// 4. assertReviewPin (보안 경계 검증)
context.loadConfig = () => ({ REVIEW_PIN: '' })
assert.throws(() => context.assertReviewPin('123456'), /설정되지 않았습니다/)

context.loadConfig = () => ({ REVIEW_PIN: '482910' })
const fakeCacheStore = {}
context.CacheService = {
  getScriptCache: () => ({
    get: (k) => fakeCacheStore[k] || null,
    put: (k, v) => { fakeCacheStore[k] = String(v) },
    remove: (k) => { delete fakeCacheStore[k] }
  })
}
assert.throws(() => context.assertReviewPin('000000'), /올바르지 않습니다/)
assert.throws(() => context.assertReviewPin(''), /올바르지 않습니다/)
assert.doesNotThrow(() => context.assertReviewPin('482910'))
assert.doesNotThrow(() => context.assertReviewPin(' 482910 '))

// 4-b. PIN 5회 연속 실패 시 채널별 잠금 검증 (웹 잠금이 시트 메뉴를 차단하지 않음)
for (let i = 0; i < 5; i++) {
  assert.throws(() => context.assertReviewPin('999999', 'web'), /올바르지 않습니다/)
}
assert.throws(() => context.assertReviewPin('482910', 'web'), /1분간 잠겼습니다/)
assert.doesNotThrow(() => context.assertReviewPin('482910', 'sheet'))
delete fakeCacheStore.REVIEW_PIN_FAILS_WEB
assert.doesNotThrow(() => context.assertReviewPin('482910', 'web'))

// 5. isFileInsideFolder (심사팀 전용 폴더 경계 보호 검증)
const makeNode = (id, parents = []) => ({
  getId: () => id,
  getParents: () => {
    let i = 0
    return { hasNext: () => i < parents.length, next: () => parents[i++] }
  }
})
const reviewRoot = makeNode('REVIEW_ROOT')
const yearDir = makeNode('YEAR_2026', [reviewRoot])
const monthDir = makeNode('MONTH_12', [yearDir])
const pdfDir = makeNode('PDF_DIR', [monthDir])
const reviewPdf = makeNode('PDF_FILE', [pdfDir])
const adminArchive = makeNode('ADMIN_ARCHIVE')
const adminPdf = makeNode('ADMIN_PDF', [adminArchive])

assert.equal(context.isFileInsideFolder(reviewPdf, 'REVIEW_ROOT', 4), true)
assert.equal(context.isFileInsideFolder(adminPdf, 'REVIEW_ROOT', 4), false)

// 6. 심사팀 개인 Slack DM 라우팅 검증 (공용 SLACK_WEBHOOK_URL로는 절대 전송하지 않음)
const normalizeVm = (v) => JSON.parse(JSON.stringify(v))
assert.deepEqual(
  normalizeVm(context.resolveReviewSlackTargets({ SLACK_WEBHOOK_URL: 'https://hooks.slack.com/services/PUBLIC' })),
  { mode: 'none', targets: [] }
)
assert.deepEqual(
  normalizeVm(context.resolveReviewSlackTargets({
    REVIEW_SLACK_BOT_TOKEN: 'xoxb-test-token',
    REVIEW_SLACK_USER_IDS: 'U01KIM, U02LEE'
  })),
  { mode: 'dm', botToken: 'xoxb-test-token', targets: ['U01KIM', 'U02LEE'] }
)
assert.deepEqual(
  normalizeVm(context.resolveReviewSlackTargets({
    REVIEW_SLACK_WEBHOOK_URLS: 'https://hooks.slack.com/services/T1/B1/X1, https://evil.example.com/x'
  })),
  { mode: 'webhook', targets: ['https://hooks.slack.com/services/T1/B1/X1'] }
)

context.CacheService = {
  getScriptCache: () => ({
    get: (k) => fakeCacheStore[k] || null,
    put: (k, v) => { fakeCacheStore[k] = String(v) },
    putAll: (obj) => { Object.assign(fakeCacheStore, obj) },
    getAll: (keys) => Object.fromEntries(keys.map((k) => [k, fakeCacheStore[k]])),
    remove: (k) => { delete fakeCacheStore[k] }
  })
}

// 7. 모바일 서명 토큰 검증 및 청크 저장/복원 검증
assert.throws(() => context.assertValidSignToken('short'), /유효한 모바일 서명 토큰/)
assert.throws(() => context.storeTemporaryMobileSignature('valid_token_12345678', 'not-a-png'), /올바른 PNG/)
const largeFakePng = 'data:image/png;base64,' + 'A'.repeat(100000)
context.storeTemporaryMobileSignature('valid_token_12345678', largeFakePng)
assert.equal(context.loadTemporaryMobileSignature('valid_token_12345678'), largeFakePng)

// 8. 심사팀 파일명 통일 검증 ([구분]_이름_부서_서류명_YYYY-MM-DD, ..pdf 방지)
assert.equal(
  context.buildReviewDocBaseName('입사', '홍길동', '간호부', '접근권한요청서(부여)', '2026-11-09'),
  '[입사]_홍길동_간호부_접근권한요청서(부여)_2026-11-09'
)
assert.equal(
  context.buildReviewDocBaseName('퇴사', '홍길동', '간호부', '정보보호서약서(퇴사)', '2026. 11. 9.'),
  '[퇴사]_홍길동_간호부_정보보호서약서(퇴사)_2026-11-09'
)
assert.equal(
  context.buildReviewDocBaseName('부서변경', '홍길동', '심사/청구', '접근권한요청서(변경)', '2026-12-01'),
  '[변경]_홍길동_심사_청구_접근권한요청서(변경)_2026-12-01'
)

// 9. 비고 태그 갱신 (중복 누적 방지)
assert.equal(
  context.upsertReviewNoteTag('동의서:재사용 · 대장:2026-75행', 'PDF갱신(', 'PDF갱신(12-04 06:50)'),
  '동의서:재사용 · 대장:2026-75행 · PDF갱신(12-04 06:50)'
)
assert.equal(
  context.upsertReviewNoteTag('동의서:재사용 · PDF갱신(12-03 10:00) · 대장:2026-75행', 'PDF갱신(', 'PDF갱신(12-04 06:50)'),
  '동의서:재사용 · 대장:2026-75행 · PDF갱신(12-04 06:50)'
)

// 10. 빈 심사팀 하위 폴더 자동 정리 검증 (루트·비어있지 않은 폴더·외부 폴더 보호)
const makeFolder = (id, parent = null) => {
  const folder = {
    id,
    trashed: false,
    files: [],
    subfolders: [],
    parent,
    getId: () => id,
    isTrashed: () => folder.trashed,
    setTrashed: (v) => { folder.trashed = !!v },
    getParents: () => {
      const list = parent ? [parent] : []
      let i = 0
      return { hasNext: () => i < list.length, next: () => list[i++] }
    },
    getFiles: () => {
      const active = folder.files.filter((f) => !f.trashed)
      let i = 0
      return { hasNext: () => i < active.length, next: () => active[i++] }
    },
    getFolders: () => {
      const active = folder.subfolders.filter((f) => !f.trashed)
      let i = 0
      return { hasNext: () => i < active.length, next: () => active[i++] }
    }
  }
  if (parent) parent.subfolders.push(folder)
  return folder
}

const fRoot = makeFolder('REVIEW_ROOT')
const f2025 = makeFolder('YEAR_2025', fRoot)
const f202501 = makeFolder('MONTH_202501', f2025)
const f2025Pdf = makeFolder('PDF_202501', f202501)
const f2026 = makeFolder('YEAR_2026', fRoot)
const f202611 = makeFolder('MONTH_202611', f2026)
const f2026Pdf = makeFolder('PDF_202611', f202611)
f2026Pdf.files.push({ trashed: false })
const fOutside = makeFolder('OUTSIDE_ROOT')

context.pruneEmptyReviewFolders(f2025Pdf, 'REVIEW_ROOT', 4)
assert.equal(f2025Pdf.trashed, true)
assert.equal(f202501.trashed, true)
assert.equal(f2025.trashed, true)
assert.equal(fRoot.trashed, false) // 루트 보호

context.pruneEmptyReviewFolders(f2026Pdf, 'REVIEW_ROOT', 4)
assert.equal(f2026Pdf.trashed, false) // 파일이 남아있으면 보존
assert.equal(f202611.trashed, false)
assert.equal(f2026.trashed, false)

context.pruneEmptyReviewFolders(fOutside, 'REVIEW_ROOT', 4)
assert.equal(fOutside.trashed, false) // 외부 폴더 보호

// 11. 부서 정규화 일관성 검증 (원무 행정 <-> 원무과, 시설 미화팀, 심사팀)
assert.equal(context.normalizeDepartment('원무 행정'), '원무과')
assert.equal(context.normalizeDepartment('원무과'), '원무과')
assert.equal(context.canonicalAccessDepartment('원무 행정'), '원무과')
assert.equal(context.canonicalAccessDepartment('시설팀'), '시설 미화팀')
assert.equal(context.canonicalAccessDepartment('심사/청구'), '심사팀')
assert.equal(context.normalizeDepartment('QPS'), '환자안전전담')
assert.equal(context.canonicalAccessDepartment('QPS실'), '환자안전전담')

// 12. 읽기 전용 doGet 캐시 헬퍼 검증
let loaderCalls = 0
const firstLoad = normalizeVm(context.getCachedValue('TEST_CACHE_KEY', 300, () => {
  loaderCalls++
  return { ok: true, count: 33 }
}))
const secondLoad = normalizeVm(context.getCachedValue('TEST_CACHE_KEY', 300, () => {
  loaderCalls++
  return { ok: false, count: 0 }
}))
assert.equal(loaderCalls, 1)
assert.deepEqual(firstLoad, { ok: true, count: 33 })
assert.deepEqual(secondLoad, { ok: true, count: 33 })

// 13. privacyBirthKey: 휴대폰 번호 오인식 차단 및 앞자리 0 잘린 2000년대생 복원 검증
assert.equal(context.privacyBirthKey('010-1234-5678'), '')
assert.equal(context.privacyBirthKey('01012345678'), '')
assert.equal(context.privacyBirthKey('011-987-6543'), '')
assert.equal(context.privacyBirthKey('10512'), '010512')
assert.equal(context.privacyBirthKey('10512.0'), '010512')
assert.equal(context.privacyBirthKey('315'), '000315')
assert.equal(context.privacyBirthKey('920415-2123456'), '920415')
assert.equal(context.privacyBirthKey('820425-1234567'), '820425')
assert.equal(context.privacyBirthKey('720415-2012345'), '720415')
assert.equal(context.privacyBirthKey('9204152123456'), '920415')
assert.equal(context.privacyBirthKey('1992-04-15'), '920415')
assert.equal(context.privacyBirthKey('1992. 4. 5.'), '920405')
assert.equal(context.privacyBirthKey('19920415'), '920415')

// 14. 동명이인(같은 부서) 서명 겹침 방지 검증 (selectPrivacyConsentSignature & selectAccessSignature)
const homonymCandidates = [
  { id: 'SIG_69', name: '최간호', dept: '간호부', birthKey: '690101', normalizedTitle: '[서명]최간호_690101.png', modified: 2000 },
  { id: 'SIG_72', name: '최간호', dept: '간호부', birthKey: '720505', normalizedTitle: '[서명]최간호_720505.png', modified: 1000 }
]
// sameNameNeedsBirth가 false로 와도 후보에 서로 다른 생년월일이 있으면 강제 구분
const missBlankBirth = normalizeVm(context.selectPrivacyConsentSignature({ name: '최간호', dept: '간호부', birthKey: '' }, homonymCandidates, false))
assert.equal(missBlankBirth.candidate, null)
assert.match(missBlankBirth.reason, /동명이인/)

const match72 = normalizeVm(context.selectPrivacyConsentSignature({ name: '최간호', dept: '간호부', birthKey: '720505' }, homonymCandidates, false))
assert.equal(match72.candidate.id, 'SIG_72')

const matchOther = normalizeVm(context.selectPrivacyConsentSignature({ name: '최간호', dept: '간호부', birthKey: '800303' }, homonymCandidates, false))
assert.equal(matchOther.candidate, null)

const accessBlank = normalizeVm(context.selectAccessSignature({ name: '최간호', dept: '간호부', birthKey: '', requestType: '접근권한 부여', reason: '입사' }, homonymCandidates))
assert.equal(accessBlank.status, '직원정보불일치')
assert.equal(accessBlank.candidate, null)

const access72 = normalizeVm(context.selectAccessSignature({ name: '최간호', dept: '간호부', birthKey: '720505', requestType: '접근권한 부여', reason: '입사' }, homonymCandidates))
assert.equal(access72.status, '있음')
assert.equal(access72.candidate.id, 'SIG_72')

// 15. 동명이인 기존 입사서류 오재사용 방지 및 카탈로그 조회 격리 검증
const existingOnEntries = [
  { name: '최간호', dept: '간호부', birthKey: '690101', privacyPdfUrl: 'pdf69', consentPdfUrl: 'con69' }
]
assert.equal(context.findExistingOnboardingEntry(existingOnEntries, '최간호', '720505', '간호부', true), null)
assert.equal(context.findExistingOnboardingEntry(existingOnEntries, '최간호', '', '간호부', true), null)
assert.equal(normalizeVm(context.findExistingOnboardingEntry(existingOnEntries, '최간호', '690101', '간호부', true)).privacyPdfUrl, 'pdf69')

const fakeCatalogIndex = {
  byEmp: {
    '최간호|간호부': [
      { name: '최간호', dept: '간호부', birthKey: '690101' },
      { name: '최간호', dept: '간호부', birthKey: '720505' }
    ]
  },
  byName: {
    '최간호': [
      { name: '최간호', dept: '간호부', birthKey: '690101' },
      { name: '최간호', dept: '간호부', birthKey: '720505' }
    ]
  }
}
assert.equal(context.findCatalogEmployee(fakeCatalogIndex, '최간호', '간호부', ''), null)
assert.equal(normalizeVm(context.findCatalogEmployee(fakeCatalogIndex, '최간호', '간호부', '720505')).birthKey, '720505')
assert.equal(context.extractBirthHintFromNote('동의서:재사용 · 생년:720505 · 대장:2026-10행'), '720505')
assert.equal(context.extractPhoneHintFromNote('생년:720505 · 연락처:010-1234-5678'), '010-1234-5678')

// 16. 퇴사자 YYYY-MM-DD 생년월일 정규화, 타임스탬프 서명 파일명 및 2000년대생 onboardingIdentityKey 검증
assert.equal(context.onboardingIdentityKey('홍길동', '10512'), '홍길동|010512')
assert.equal(context.onboardingIdentityKey('홍길동', '1992-04-15'), '홍길동|920415')
const tsSigName = context.signatureFileName('홍길동', '1992-04-15', new Date('2026-12-17T02:30:00Z'))
assert.match(tsSigName, /^\[서명\] 홍길동_920415_\d{14}\.png$/)
assert.equal(context.extractBirthKeyFromSignatureName(tsSigName), '920415')

// 17. 연도별 통합문서 동적 연도 계산 (2027년 이후 자동 포함)
assert.deepEqual(normalizeVm(context.getSupportedArchiveYears(new Date('2026-12-17T00:00:00Z'))), ['2025', '2026'])
assert.deepEqual(normalizeVm(context.getSupportedArchiveYears(new Date('2027-01-02T00:00:00Z'))), ['2025', '2026', '2027'])

// 18. PNG 서명 엄격 검증 (임의 Drive URL 및 초대용량 차단)
assert.throws(() => context.assertPngDataUrl('https://drive.google.com/uc?id=12345678901234567890123'), /올바른 PNG/)
assert.throws(() => context.assertPngDataUrl('data:image/png;base64,' + 'A'.repeat(400001)), /올바른 PNG/)
assert.doesNotThrow(() => context.assertPngDataUrl('data:image/png;base64,iVBORw0KGgo='))

// 19. 신규 입사 Slack 알림에 서류 3종 링크 전체 포함 검증
const slackMsg = context.formatCompletionSlackMessage(
  { name: '김신입', dept: '간호부', job: '간호사(RN)' },
  false,
  [
    { label: '안전보건교육', url: 'https://example.com/1' },
    { label: '개인정보서약_입사', url: 'https://example.com/2' },
    { label: '개인정보수집이용동의서', url: 'https://example.com/3' }
  ],
  '2026-12-17 11:30'
)
assert.match(slackMsg, /https:\/\/example\.com\/1/)
assert.match(slackMsg, /https:\/\/example\.com\/2/)
assert.match(slackMsg, /https:\/\/example\.com\/3/)

// 20. resolveAccessRule (배열 기반 읽기 전용 매칭, 별칭·기본규칙·비활성 규칙)
const defaultRules = context.defaultAccessRules()
const qpsRule = normalizeVm(context.resolveAccessRule('QPS', 'QPS실', defaultRules))
assert.equal(qpsRule.matched, true)
assert.equal(qpsRule.department, '환자안전전담')
assert.equal(qpsRule.print, 'O')
const nurseFallback = normalizeVm(context.resolveAccessRule('3W', '미등록직종', defaultRules))
assert.equal(nurseFallback.matched, true)
assert.equal(nurseFallback.status, '부서기본규칙')
assert.equal(nurseFallback.department, '간호부')

// 21. 접근권한 조회 실패 레이트리밋 및 중복 제출 방지
delete fakeCacheStore.ACCESS_LOOKUP_FAILS
for (let i = 0; i < 20; i++) context.recordAccessLookupFailure()
assert.throws(() => context.assertAccessLookupRateLimit(), /잠시 제한되었습니다/)
delete fakeCacheStore.ACCESS_LOOKUP_FAILS
assert.doesNotThrow(() => context.assertAccessLookupRateLimit())

context.markRecentSubmission('reg', '김신입', '920415')
assert.throws(() => context.assertNoRecentDuplicateSubmission('reg', '김신입', '920415'), /중복 제출/)
assert.doesNotThrow(() => context.assertNoRecentDuplicateSubmission('reg', '김신입', '950101'))

console.log('All review automation logic checks passed.')
