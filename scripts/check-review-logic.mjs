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

// 4-b. PIN 5회 연속 실패 시 잠금 검증
for (let i = 0; i < 5; i++) {
  assert.throws(() => context.assertReviewPin('999999'), /올바르지 않습니다/)
}
assert.throws(() => context.assertReviewPin('482910'), /5분간 잠겼습니다/)
delete fakeCacheStore.REVIEW_PIN_FAILS
assert.doesNotThrow(() => context.assertReviewPin('482910'))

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

// 6. SMS 링크 도메인 강제 · 휴대폰 검증 · 중복 발송 차단 검증
assert.throws(() => context.validateSmsTargetLink('https://evil.example.com/phish'), /허용되지 않은/)
assert.throws(() => context.validateSmsTargetLink('https://kisayo11.github.io/nature_onboarding/ bad'), /허용되지 않은/)
assert.equal(
  context.validateSmsTargetLink('https://kisayo11.github.io/nature_onboarding/?view=mobile-sign&token=abcd1234efgh5678'),
  'https://kisayo11.github.io/nature_onboarding/?view=mobile-sign&token=abcd1234efgh5678'
)
assert.throws(() => context.validateKoreanMobilePhone('12345'), /올바른 휴대폰/)
assert.equal(context.validateKoreanMobilePhone('010-1234-5678'), '01012345678')

context.CacheService = {
  getScriptCache: () => ({
    get: (k) => fakeCacheStore[k] || null,
    put: (k, v) => { fakeCacheStore[k] = String(v) },
    putAll: (obj) => { Object.assign(fakeCacheStore, obj) },
    getAll: (keys) => Object.fromEntries(keys.map((k) => [k, fakeCacheStore[k]])),
    remove: (k) => { delete fakeCacheStore[k] }
  })
}
assert.doesNotThrow(() => context.enforceSmsRateLimit('01012345678'))
assert.throws(() => context.enforceSmsRateLimit('01012345678'), /1분 이내/)

// 7. 모바일 서명 토큰 검증 및 청크 저장/복원 검증
assert.throws(() => context.assertValidSignToken('short'), /유효한 모바일 서명 토큰/)
assert.throws(() => context.storeTemporaryMobileSignature('valid_token_12345678', 'not-a-png'), /올바른 PNG/)
const largeFakePng = 'data:image/png;base64,' + 'A'.repeat(100000)
context.storeTemporaryMobileSignature('valid_token_12345678', largeFakePng)
assert.equal(context.loadTemporaryMobileSignature('valid_token_12345678'), largeFakePng)

console.log('All review automation logic checks passed.')
