/* 네이처요양병원 온보딩/오프보딩 허브 - Google Apps Script Backend */

const SPREADSHEET_ID = "1Ed3IXDyNIICR2bLHJX_RbIrVPjSQBhuS5mHoFvR5obY";
const OJT_SPREADSHEET_ID = "1VeROZKInmmQR1wcpDPjSEPSqvZq5qlNvno1X7267OKg";
const REGISTRATION_SPREADSHEET_ID = "1YsuqFN43YXJCYjIlIkGsPAJPAcRTUGEtMWe2E-DUy_U";
const REGISTRATION_SHEET = "설문지 응답 시트1";
const DRIVE_ROOT_FOLDER_ID = "1fOCZbxN4xAy9bcgTweHk0sd2wvlT4G9J";
const CHONGMU_FOLDER_ID = "1N1LOadSe7rvNXMx1Ad60Qibn3a_yOYE5";
const REVIEW_FOLDER_NAME = "심사팀_월별입퇴사서류";
const REVIEW_SPREADSHEET_NAME = "심사팀_입퇴사서류_발급대장";
const REVIEW_REQUEST_SHEET = "서류발급";
const REVIEW_SHARE_EMAIL = "Leesr0420@gmail.com";
const REVIEW_BATCH_SIZE = 5;
const REVIEW_PIN_MAX_FAILS = 5;
const REVIEW_PIN_LOCK_SECONDS = 60;
const ACCESS_LOOKUP_MAX_FAILS = 20;
const ACCESS_LOOKUP_LOCK_SECONDS = 300;
const DUPLICATE_SUBMIT_TTL_SECONDS = 180;
const REVIEW_HEADERS = [
  "구분", "이름", "부서", "직종", "기준일", "요청일",
  "상태", "서명등록링크", "개인정보동의서", "보안/정보보호서약", "접근권한요청서", "비고"
];
const ACCESS_SPREADSHEET_ID = "1jA0_xY3LQJjpaIJcfp7o7IxcSEbmLdGHlkSviNvECD4";
const ACCESS_TEMPLATE_ID = "1jc5Ez2votn4uItriaLUJrbq7vnJZK1mdxKNHwU6De2E";
const EDUCATION_ROOT_FOLDER_ID = "1QboVZaNAR7altzSLrmCLCIgVaPzlsyyA";
const EDUCATION_SPREADSHEET_ID = "1KCKWEIyMc9iOQkRVmHv2i5HchHjYMm5cNCZTyZga17E";
const EDUCATION_SIGNATURE_SHEET = "서명_기록";
const ACCESS_EFFECTIVE_DATE_COLUMN = 13; // M열
const ACCESS_REQUEST_DATE_COLUMN = 14; // N열
const ACCESS_REQUESTER_COLUMN = 15; // O열
const ACCESS_STATUS_COLUMN = 16; // P열
const ACCESS_STATUS_HEADER = "서명 상태";
const ACCESS_REQUESTER_NAME = "김상용";
const ACCESS_PREVIOUS_REQUESTER_NAME = "최창영";
const ACCESS_REQUESTER_CHANGE_DATE_KEY = "20250131";
const ACCESS_REQUESTER_SIGNATURE_FILE_ID = "1-TAYyN575lE1YyrMjcqWOBhhrptcBtJE";
const ACCESS_PREVIOUS_REQUESTER_SIGNATURE_FILE_ID = "1EXEXAtyZIEEpYNTTAdyrDqcdkjZ-XGzv";

const TEMPLATE_SAFETY_ID = "1uQvHrouIG94qp-txtvDrwu1n1F_cu_52QaYg7b9emVU";
const TEMPLATE_PRIVACY_ID = "13b98fzAIaf1UtNVmlqqBFyLWQPMDmlnheIKp4jDBoUk";
const TEMPLATE_REGISTRATION_CONSENT_ID = "1t9FK54inmCx6RLAMxnvvwOVEG8O9MB6DZkSS-KVRNOI";
const TEMPLATE_RESIGNATION_ID = "1RZL9NZKAOHarK2mlo0BI9dqljcN7jasJVZ-gtNUzSDk";
const TEMPLATE_SECURITY_OFF_ID = "1HHaNxruT-k21ftyt1IAJzf6sq0q0n6yaODCX19stLjs";

const ONBOARDING_SHEET = "입사자(Onboarding)";
const OFFBOARDING_SHEET = "퇴사자(Offboarding)";
const ACCESS_SIGNATURE_SHEET = "접근권한 서명";
const ACCESS_RULE_SHEET = "접근권한 기준";
const PRIVACY_CONSENT_MISSING_SHEET = "개인정보동의서 누락명단";
const CONFIG_SHEET = "솔라피&슬랙 설정";
const LOG_SHEET = "처리로그";
const REISSUE_LOG_SHEET = "문서재생성로그";
const TIME_ZONE = "Asia/Seoul";
const PRIVACY_REISSUE_VERSION = "privacy-date-style-v3";
const REISSUE_BATCH_SIZE = 20;
const ACCESS_LEGACY_SCAN_CACHE_MS = 6 * 60 * 60 * 1000;
const PRIVACY_SIGNATURE_URL = "https://kisayo11.github.io/nature_onboarding/?view=access-signature";
const MOBILE_SIG_TTL_SECONDS = 600;
const MOBILE_SIG_CHUNK_SIZE = 85000;
const ACCESS_RULE_START_COLUMN = 17; // Q열
const ACCESS_RULE_HEADERS = ["권한기준", "대상", "작성", "수정", "열람", "출력", "출력조건"];
const ACCESS_RULE_SHEET_HEADERS = [
  "표준부서", "기준직종/세부업무", "목적", "대상", "작성", "수정", "열람", "출력", "출력조건",
  "부서별칭(|구분)", "직종별칭(|구분)", "기본규칙", "사용여부"
];

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  const reissueMenu = ui.createMenu("입사서류 재생성")
    .addItem("선택 행 개인정보서약서 재생성", "regenerateSelectedOnboardingPrivacy")
    .addItem("선택 행 개인정보동의서 재생성", "regenerateSelectedOnboardingConsent")
    .addItem("날짜 누락 개인정보서약서 일괄 재생성", "regenerateMissingDateOnboardingPrivacy")
    .addItem("선택 행 전체 입사서류 재생성", "regenerateSelectedOnboardingDocuments")
    .addSeparator()
    .addItem("기존 개인정보동의서 링크 동기화", "syncOnboardingConsentLinks");
  const currentYear = Utilities.formatDate(new Date(), TIME_ZONE, "yyyy");
  const privacyArchiveMenu = ui.createMenu("개인정보동의서 연도별 통합")
    .addItem("서명 누락명단 갱신", "refreshPrivacyConsentStatuses")
    .addSeparator()
    .addItem(`올해(${currentYear}년) 통합문서 생성/재생성`, "generatePrivacyConsentsCurrentYear")
    .addItem("연도 지정 통합문서 생성/재생성", "generatePrivacyConsentsByYear");

  ui
    .createMenu("🌟 네이처 자동화")
    .addItem("시트 및 설정 초기화", "initializeAllSheets")
    .addSeparator()
    .addSubMenu(reissueMenu)
    .addSubMenu(privacyArchiveMenu)
    .addSeparator()
    .addItem("접근권한 기준표 생성/동기화", "syncAccessRuleAutomation")
    .addItem("접근권한 서명 상태 갱신", "refreshAccessSignatureStatuses")
    .addItem(`올해(${currentYear}년) 접근권한 통합문서 생성`, "generateAccessRequestsCurrentYear")
    .addItem("연도 지정 접근권한 통합문서 생성", "generateAccessRequestsByYear")
    .addSeparator()
    .addItem("심사팀 전용 폴더·시트 초기 세팅", "setupReviewTeamWorkspace")
    .addToUi();
}

function initializeAllSheets() {
  const ss = getSpreadsheet();
  const onboardingSheet = ensureSheet(ss, ONBOARDING_SHEET, [
    "타임스탬프", "이름", "부서", "직종", "생년월일", "연락처", "서류내역", "서명이미지",
    "결과_안전교육", "결과_개인정보", "결과_개인정보동의서"
  ]);
  ensureOnboardingResultHeaders(onboardingSheet);
  ensureSheet(ss, OFFBOARDING_SHEET, [
    "타임스탬프", "이름", "부서", "직종", "사직일", "사직사유", "출입카드 반납여부", "검사및유니폼여부", "개인 IRP 계좌 사본 제출여부", "서류내역", "서명이미지", "결과_사직서", "결과_보안서약"
  ]);
  ensureSheet(ss, ACCESS_SIGNATURE_SHEET, [
    "타임스탬프", "이름", "표준부서", "생년월일6자리", "서명이미지"
  ]);
  ensurePrivacyConsentMissingSheet(ss);
  ensureLogSheet(ss);
  ensureReissueLogSheet(ss);

  let configSheet = ss.getSheetByName(CONFIG_SHEET);
  if (!configSheet) configSheet = ss.insertSheet(CONFIG_SHEET);
  const removedSolapiKeys = [
    "SOLAPI_API_KEY", "SOLAPI_API_SECRET", "SENDER_NUMBER",
    "ENABLE_COMPLETION_SMS", "ON_SMS_TEMPLATE", "OFF_SMS_TEMPLATE"
  ];
  if (configSheet.getLastRow() === 0) {
    const rows = [
      ["설정 항목", "설정 값", "설명"],
      ["SLACK_WEBHOOK_URL", "", "입·퇴사 공용 Slack Incoming Webhook URL"],
      ["REVIEW_PIN", "", "심사팀 서류발급 웹/시트 접속 PIN (필수 설정)"],
      ["REVIEW_SLACK_BOT_TOKEN", "", "심사팀 개인 DM용 Slack Bot Token (xoxb-..., chat:write 권한)"],
      ["REVIEW_SLACK_USER_IDS", "", "심사팀 개인 DM 수신 Slack 멤버 ID (쉼표 구분, 예: U01AAA,U02BBB)"],
      ["REVIEW_SLACK_WEBHOOK_URLS", "", "(선택) Bot Token 대신 사용할 심사팀 개인/2인 DM Webhook URL (쉼표 구분)"]
    ];
    configSheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  } else {
    removeConfigKeys(configSheet, removedSolapiKeys);
    ensureConfigKey(configSheet, "REVIEW_PIN", "", "심사팀 서류발급 웹/시트 접속 PIN (필수 설정)");
    ensureConfigKey(configSheet, "REVIEW_SLACK_BOT_TOKEN", "", "심사팀 개인 DM용 Slack Bot Token (xoxb-..., chat:write 권한)");
    ensureConfigKey(configSheet, "REVIEW_SLACK_USER_IDS", "", "심사팀 개인 DM 수신 Slack 멤버 ID (쉼표 구분, 예: U01AAA,U02BBB)");
    ensureConfigKey(configSheet, "REVIEW_SLACK_WEBHOOK_URLS", "", "(선택) Bot Token 대신 사용할 심사팀 개인/2인 DM Webhook URL (쉼표 구분)");
  }
  configSheet.setFrozenRows(1);
}

function initializeAccessAutomation() {
  const accessSpreadsheet = SpreadsheetApp.openById(ACCESS_SPREADSHEET_ID);
  ensureAccessRuleSheet(accessSpreadsheet);
  accessSpreadsheet.getSheets().forEach(function (sheet) {
    if (/^\d{4}$/.test(sheet.getName())) {
      ensureAccessYearSheetLayout(sheet);
      normalizeAccessRequesterRows(sheet);
    }
  });

  refreshAccessSignatureStatuses();
}

function syncAccessRuleAutomation() {
  const spreadsheet = SpreadsheetApp.openById(ACCESS_SPREADSHEET_ID);
  const sheet = ensureAccessRuleSheet(spreadsheet);
  refreshAccessSignatureStatuses();
  spreadsheet.toast("접근권한 기준표와 연도별 권한 값이 동기화되었습니다.", "접근권한 기준", 8);
  return { sheetName: sheet.getName(), sheetUrl: accessRuleSheetUrl(sheet) };
}

function getSupportedArchiveYears(referenceDate) {
  const now = referenceDate instanceof Date && !isNaN(referenceDate.getTime()) ? referenceDate : new Date();
  const currentYear = typeof Utilities !== "undefined"
    ? Number(Utilities.formatDate(now, TIME_ZONE, "yyyy"))
    : now.getFullYear();
  const endYear = Math.max(2026, currentYear);
  const years = [];
  for (let y = 2025; y <= endYear; y++) years.push(String(y));
  return years;
}

function promptArchiveYear(title) {
  const ui = SpreadsheetApp.getUi();
  const currentYear = Utilities.formatDate(new Date(), TIME_ZONE, "yyyy");
  const response = ui.prompt(title, `대상 연도 4자리를 입력하세요. (예: ${currentYear})`, ui.ButtonSet.OK_CANCEL);
  if (response.getSelectedButton() !== ui.Button.OK) return "";
  const year = response.getResponseText().trim();
  if (!/^20\d{2}$/.test(year)) {
    ui.alert("입력 오류", "2025, 2026, 2027 형식의 연도 4자리를 입력해 주세요.", ui.ButtonSet.OK);
    return "";
  }
  return year;
}

function generateAccessRequestsCurrentYear() {
  return generateAccessRequestArchive(Utilities.formatDate(new Date(), TIME_ZONE, "yyyy"));
}

function generateAccessRequestsByYear() {
  const year = promptArchiveYear("접근권한 통합문서 생성");
  return year ? generateAccessRequestArchive(year) : null;
}

function generateAccessRequests2025() {
  return generateAccessRequestArchive("2025");
}

function generateAccessRequests2026() {
  return generateAccessRequestArchive("2026");
}

function generatePrivacyConsentsCurrentYear() {
  return generatePrivacyConsentArchive(Utilities.formatDate(new Date(), TIME_ZONE, "yyyy"));
}

function generatePrivacyConsentsByYear() {
  const year = promptArchiveYear("개인정보동의서 통합문서 생성");
  return year ? generatePrivacyConsentArchive(year) : null;
}

function generatePrivacyConsents2025() {
  return generatePrivacyConsentArchive("2025");
}

function generatePrivacyConsents2026() {
  return generatePrivacyConsentArchive("2026");
}

function regenerateSelectedOnboardingPrivacy() {
  runSelectedOnboardingReissue(["privacy"], "관리자 선택 재생성");
}

function regenerateSelectedOnboardingConsent() {
  runSelectedOnboardingReissue(["consent"], "관리자 선택 재생성");
}

function regenerateSelectedOnboardingDocuments() {
  runSelectedOnboardingReissue(["safety", "privacy", "consent"], "관리자 선택 전체 재생성");
}

function runSelectedOnboardingReissue(documentTypes, reason) {
  const ui = SpreadsheetApp.getUi();
  try {
    assertPrivacyTemplateReady(documentTypes);
    const sheet = SpreadsheetApp.getActiveSheet();
    if (!sheet || sheet.getName() !== ONBOARDING_SHEET) {
      throw new Error(`'${ONBOARDING_SHEET}' 시트에서 대상 직원 행을 선택해 주세요.`);
    }
    const range = sheet.getActiveRange();
    if (!range || range.getRow() < 2 || range.getNumRows() !== 1) {
      throw new Error("재생성할 직원의 데이터 행 하나를 선택해 주세요.");
    }
    const record = readOnboardingRecord(sheet, range.getRow());
    const labels = documentTypes.map(onboardingDocumentLabel).join(", ");
    const answer = ui.alert(
      "입사서류 재생성",
      `${record.name}님의 ${labels}를 최초 제출일 기준으로 재생성할까요?\n기존 서명은 재사용하고 알림은 발송하지 않습니다.`,
      ui.ButtonSet.YES_NO
    );
    if (answer !== ui.Button.YES) return;

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) throw new Error("다른 문서 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.");
    try {
      regenerateOnboardingRow(record, documentTypes, reason, "manual");
    } finally {
      lock.releaseLock();
    }
    ui.alert("재생성 완료", `${record.name}님의 ${labels} 링크가 새 문서로 교체되었습니다.`, ui.ButtonSet.OK);
  } catch (error) {
    ui.alert("재생성 실패", error.message || String(error), ui.ButtonSet.OK);
  }
}

function regenerateMissingDateOnboardingPrivacy() {
  const ui = SpreadsheetApp.getUi();
  try {
    assertPrivacyTemplateReady(["privacy"]);
    const answer = ui.alert(
      "개인정보서약서 날짜 보정",
      `기존 개인정보서약서를 최초 제출일과 기존 서명으로 재생성합니다.\n한 번에 최대 ${REISSUE_BATCH_SIZE}건을 처리하며, 완료된 건은 다음 실행에서 자동으로 제외합니다. 계속할까요?`,
      ui.ButtonSet.YES_NO
    );
    if (answer !== ui.Button.YES) return;

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) throw new Error("다른 문서 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.");
    let completed = 0;
    let failed = 0;
    let remaining = 0;
    try {
      const sheet = getSpreadsheet().getSheetByName(ONBOARDING_SHEET);
      if (!sheet || sheet.getLastRow() < 2) throw new Error("재생성할 입사자 기록이 없습니다.");
      const completedKeys = loadCompletedReissueKeys("privacy", PRIVACY_REISSUE_VERSION);
      for (let rowNumber = 2; rowNumber <= sheet.getLastRow(); rowNumber++) {
        let record;
        try {
          record = readOnboardingRecord(sheet, rowNumber);
        } catch (error) {
          failed++;
          continue;
        }
        if (!record.previousPrivacyUrl || completedKeys[record.recordKey]) continue;
        if (completed >= REISSUE_BATCH_SIZE) {
          remaining++;
          continue;
        }
        try {
          regenerateOnboardingRow(record, ["privacy"], "날짜 누락 일괄 보정", PRIVACY_REISSUE_VERSION);
          completedKeys[record.recordKey] = true;
          completed++;
        } catch (error) {
          failed++;
        }
      }
    } finally {
      lock.releaseLock();
    }
    ui.alert(
      "날짜 보정 처리 결과",
      `완료 ${completed}건 / 실패 또는 데이터 누락 ${failed}건 / 남은 대상 ${remaining}건` +
        (remaining ? "\n남은 건은 같은 메뉴를 다시 실행하면 이어서 처리됩니다." : ""),
      ui.ButtonSet.OK
    );
  } catch (error) {
    ui.alert("일괄 재생성 실패", error.message || String(error), ui.ButtonSet.OK);
  }
}

function syncOnboardingConsentLinks() {
  const ui = SpreadsheetApp.getUi();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    ui.alert("동기화 실패", "다른 문서 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.", ui.ButtonSet.OK);
    return;
  }
  try {
    const onboardingSheet = getSpreadsheet().getSheetByName(ONBOARDING_SHEET);
    if (!onboardingSheet || onboardingSheet.getLastRow() < 2) throw new Error("입사자 마스터 기록이 없습니다.");
    ensureOnboardingResultHeaders(onboardingSheet);

    const registrationSheet = SpreadsheetApp.openById(REGISTRATION_SPREADSHEET_ID).getSheetByName(REGISTRATION_SHEET);
    if (!registrationSheet || registrationSheet.getLastRow() < 2) throw new Error("인사등록 응답 기록이 없습니다.");
    const consentIndex = buildRegistrationConsentIndex(registrationSheet);
    const rows = onboardingSheet.getRange(2, 1, onboardingSheet.getLastRow() - 1, 11).getValues();
    let updated = 0;
    let alreadyLinked = 0;
    let unmatched = 0;
    const consentValues = rows.map(function (row) {
      const currentUrl = String(row[10] || "").trim();
      if (currentUrl) {
        alreadyLinked++;
        return [currentUrl];
      }
      const key = onboardingIdentityKey(row[1], row[4]);
      const match = consentIndex[key];
      if (!match) {
        unmatched++;
        return [""];
      }
      updated++;
      return [match.url];
    });
    onboardingSheet.getRange(2, 11, consentValues.length, 1).setValues(consentValues);
    SpreadsheetApp.flush();
    ui.alert(
      "개인정보동의서 링크 동기화 완료",
      `신규 연결 ${updated}건 / 기존 연결 ${alreadyLinked}건 / 일치 자료 없음 ${unmatched}건`,
      ui.ButtonSet.OK
    );
  } catch (error) {
    ui.alert("동기화 실패", error.message || String(error), ui.ButtonSet.OK);
  } finally {
    lock.releaseLock();
  }
}

function buildRegistrationConsentIndex(sheet) {
  const values = sheet.getDataRange().getValues();
  const displayValues = sheet.getDataRange().getDisplayValues();
  const result = {};
  for (let i = 1; i < values.length; i++) {
    const url = String(displayValues[i][15] || "").trim();
    if (!url) continue;
    const key = onboardingIdentityKey(displayValues[i][2], displayValues[i][5]);
    if (!key) continue;
    const timestamp = values[i][0] instanceof Date ? values[i][0].getTime() : new Date(values[i][0]).getTime();
    if (!result[key] || timestamp > result[key].timestamp) result[key] = { url: url, timestamp: timestamp || 0 };
  }
  return result;
}

function onboardingIdentityKey(name, birthValue) {
  const normalizedName = normalizePersonName(name);
  const birthKey = privacyBirthKey(birthValue);
  return normalizedName && birthKey.length === 6 ? normalizedName + "|" + birthKey : "";
}

function ensureOnboardingResultHeaders(sheet) {
  if (!sheet) return;
  sheet.getRange(1, 9, 1, 3).setValues([["결과_안전교육", "결과_개인정보", "결과_개인정보동의서"]]);
}

function readOnboardingRecord(sheet, rowNumber) {
  const values = sheet.getRange(rowNumber, 1, 1, 11).getValues()[0];
  const submittedAt = values[0] instanceof Date ? values[0] : new Date(values[0]);
  if (!values[1] || isNaN(submittedAt.getTime())) throw new Error(`${rowNumber}행의 이름 또는 최초 제출일이 올바르지 않습니다.`);
  const record = {
    sheet: sheet,
    rowNumber: rowNumber,
    submittedAt: submittedAt,
    name: String(values[1] || "").trim(),
    dept: String(values[2] || "").trim(),
    job: String(values[3] || "").trim(),
    birth: normalizeDate(values[4]),
    phone: String(values[5] || "").trim(),
    docType: String(values[6] || "신규안전+개인정보").trim(),
    signatureUrl: String(values[7] || "").trim(),
    previousSafetyUrl: String(values[8] || "").trim(),
    previousPrivacyUrl: String(values[9] || "").trim(),
    previousConsentUrl: String(values[10] || "").trim()
  };
  record.recordKey = [record.rowNumber, record.name, Utilities.formatDate(record.submittedAt, TIME_ZONE, "yyyyMMddHHmmss")].join("|");
  if (!record.dept || !record.job || !record.birth || !record.signatureUrl) {
    throw new Error(`${rowNumber}행의 부서, 직종, 생년월일 또는 서명 정보가 없습니다.`);
  }
  return record;
}

function regenerateOnboardingRow(record, documentTypes, reason, version) {
  const signatureId = extractDriveFileId(record.signatureUrl);
  if (!signatureId) throw new Error(`${record.name}님의 기존 서명 파일을 확인할 수 없습니다.`);
  DriveApp.getFileById(signatureId).getBlob();

  const folders = getStorageFolders(false, record.submittedAt);
  const createdFileIds = [];
  const generated = {};
  const jobId = Utilities.getUuid();
  let linksUpdated = false;
  const data = {
    name: record.name,
    dept: record.dept,
    job: record.job,
    birth: record.birth,
    phone: record.phone,
    docType: record.docType,
    privacyConsent: "동의함"
  };

  try {
    if (documentTypes.indexOf("safety") !== -1) {
      generated.safety = generateDocument(TEMPLATE_SAFETY_ID, "안전보건교육", data, signatureId, record.submittedAt, folders, createdFileIds);
      validateRegeneratedDocument(generated.safety.docId, record.submittedAt, "안전보건교육");
    }
    if (documentTypes.indexOf("privacy") !== -1) {
      generated.privacy = generateDocument(TEMPLATE_PRIVACY_ID, "개인정보서약_입사", data, signatureId, record.submittedAt, folders, createdFileIds);
      validateRegeneratedDocument(generated.privacy.docId, record.submittedAt, "개인정보서약서");
    }
    if (documentTypes.indexOf("consent") !== -1) {
      generated.consent = generateDocument(TEMPLATE_REGISTRATION_CONSENT_ID, "개인정보수집이용동의서", data, signatureId, record.submittedAt, folders, createdFileIds);
      validateRegeneratedDocument(generated.consent.docId, record.submittedAt, "개인정보 수집·이용 동의서");
    }

    const newLinks = [[
      generated.safety ? generated.safety.url : record.previousSafetyUrl,
      generated.privacy ? generated.privacy.url : record.previousPrivacyUrl,
      generated.consent ? generated.consent.url : record.previousConsentUrl
    ]];
    ensureOnboardingResultHeaders(record.sheet);
    record.sheet.getRange(record.rowNumber, 9, 1, 3).setValues(newLinks);
    SpreadsheetApp.flush();
    linksUpdated = true;

    if (generated.safety) {
      const previousId = archiveSupersededDocument(record.previousSafetyUrl, generated.safety.docId, folders);
      safeAppendReissueLog(jobId, record, "안전보건교육", version, reason, previousId, generated.safety, "완료", "");
    }
    if (generated.privacy) {
      const previousId = archiveSupersededDocument(record.previousPrivacyUrl, generated.privacy.docId, folders);
      safeAppendReissueLog(jobId, record, "개인정보서약서", version, reason, previousId, generated.privacy, "완료", "");
    }
    if (generated.consent) {
      const previousId = archiveSupersededDocument(record.previousConsentUrl, generated.consent.docId, folders);
      safeAppendReissueLog(jobId, record, "개인정보 수집·이용 동의서", version, reason, previousId, generated.consent, "완료", "");
    }
    return generated;
  } catch (error) {
    if (!linksUpdated) trashFiles(createdFileIds);
    documentTypes.forEach(function (type) {
      safeAppendReissueLog(jobId, record, onboardingDocumentLabel(type), version, reason, "", generated[type] || {}, "실패", error.message || String(error));
    });
    throw error;
  }
}

function onboardingDocumentLabel(type) {
  if (type === "privacy") return "개인정보서약서";
  if (type === "consent") return "개인정보 수집·이용 동의서";
  return "안전보건교육";
}

function assertPrivacyTemplateReady(documentTypes) {
  if (documentTypes.indexOf("privacy") === -1) return;
  const text = DocumentApp.openById(TEMPLATE_PRIVACY_ID).getBody().getText();
  if (text.indexOf("{{날짜}}") === -1) throw new Error("개인정보서약서 템플릿에서 {{날짜}} 태그를 찾을 수 없습니다.");
}

function validateRegeneratedDocument(documentId, submittedAt, label) {
  const text = DocumentApp.openById(documentId).getBody().getText();
  const expectedDate = Utilities.formatDate(submittedAt, TIME_ZONE, "yyyy. MM. dd.");
  if (text.indexOf(expectedDate) === -1) throw new Error(`${label}에 최초 제출일이 정상적으로 입력되지 않았습니다.`);
  if (/\{\{[^}]+\}\}/.test(text)) throw new Error(`${label}에 치환되지 않은 템플릿 태그가 남아 있습니다.`);
}

function archiveSupersededDocument(previousPdfUrl, newDocId, folders) {
  const previousPdfId = extractDriveFileId(previousPdfUrl);
  if (!previousPdfId) return "";
  try {
    const previousPdf = DriveApp.getFileById(previousPdfId);
    const baseName = previousPdf.getName().replace(/\.pdf$/i, "");
    previousPdf.moveTo(getOrCreateFolder(folders.pdf, "이전버전"));
    const originals = folders.original.getFilesByName(baseName);
    const originalArchive = getOrCreateFolder(folders.original, "이전버전");
    while (originals.hasNext()) {
      const file = originals.next();
      if (file.getId() !== newDocId) file.moveTo(originalArchive);
    }
  } catch (error) {
    Logger.log("이전 문서 보관 실패: " + error);
  }
  return previousPdfId;
}

function loadCompletedReissueKeys(documentType, version) {
  const sheet = ensureReissueLogSheet(getSpreadsheet());
  const result = {};
  if (sheet.getLastRow() < 2) return result;
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 13).getDisplayValues();
  rows.forEach(function (row) {
    if (row[5] === "개인정보서약서" && documentType === "privacy" && row[6] === version && row[11] === "완료") result[row[3]] = true;
  });
  return result;
}

function appendReissueLog(jobId, record, documentType, version, reason, previousPdfId, generated, status, error) {
  ensureReissueLogSheet(getSpreadsheet()).appendRow([
    jobId, new Date(), record.rowNumber, record.recordKey, record.name, documentType, version, reason,
    previousPdfId || "", generated.docId || "", generated.pdfId || "", status, error || ""
  ]);
}

function safeAppendReissueLog(jobId, record, documentType, version, reason, previousPdfId, generated, status, error) {
  try {
    appendReissueLog(jobId, record, documentType, version, reason, previousPdfId, generated, status, error);
  } catch (logError) {
    Logger.log("문서 재생성 로그 기록 실패: " + logError);
  }
}

function ensureReissueLogSheet(ss) {
  return ensureSheet(ss, REISSUE_LOG_SHEET, [
    "작업ID", "처리시각", "시트행", "원본키", "이름", "문서종류", "템플릿버전", "재생성사유",
    "기존PDFID", "신규원본ID", "신규PDFID", "상태", "오류"
  ]);
}

function getCachedValue(cacheKey, ttlSeconds, loader) {
  const cache = typeof CacheService !== "undefined" ? CacheService.getScriptCache() : null;
  if (cache) {
    const cached = cache.get(cacheKey);
    if (cached) {
      try { return JSON.parse(cached); } catch (ignored) {}
    }
  }
  const fresh = loader();
  if (cache) {
    try {
      const serialized = JSON.stringify(fresh);
      if (serialized.length < 90000) cache.put(cacheKey, serialized, ttlSeconds);
    } catch (ignored) {}
  }
  return fresh;
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    if (params.action === "getOjtData") {
      return jsonResponse({ result: "success", data: getCachedValue("OJT_DATA_V1", 300, loadOjtDataFromSheet) });
    }
    if (params.action === "getRegistrationConsent") {
      return jsonResponse({ result: "success", blocks: getCachedValue("REG_CONSENT_V1", 300, loadRegistrationConsentDocument) });
    }
    if (params.action === "getAccessRule") {
      return getAccessRuleResponse(params);
    }
    if (params.action === "getSignature") {
      const token = assertValidSignToken(params.token);
      const signatureData = loadTemporaryMobileSignature(token);
      if (!signatureData) return jsonResponse({ result: "success", exists: false });
      return jsonResponse({
        result: "success",
        exists: true,
        signatureData: signatureData
      });
    }
    return jsonResponse({ result: "error", message: "잘못된 요청입니다." });
  } catch (error) {
    return errorResponse(error);
  }
}

function loadRegistrationConsentDocument() {
  const body = DocumentApp.openById(TEMPLATE_REGISTRATION_CONSENT_ID).getBody();
  const blocks = [];
  for (let i = 0; i < body.getNumChildren(); i++) {
    const child = body.getChild(i);
    const type = child.getType();
    if (type === DocumentApp.ElementType.PARAGRAPH) {
      const text = child.asParagraph().getText().trim();
      if (text) blocks.push({ type: "paragraph", text: text });
    } else if (type === DocumentApp.ElementType.TABLE) {
      const table = child.asTable();
      const rows = [];
      for (let rowIndex = 0; rowIndex < table.getNumRows(); rowIndex++) {
        const row = table.getRow(rowIndex);
        const cells = [];
        for (let cellIndex = 0; cellIndex < row.getNumCells(); cellIndex++) {
          cells.push(row.getCell(cellIndex).getText().trim());
        }
        rows.push(cells);
      }
      blocks.push({ type: "table", rows: rows });
    }
  }
  return blocks;
}

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (error) {
    return jsonResponse({ result: "error", message: "요청 본문이 올바른 JSON이 아닙니다." });
  }

  try {
    if (data.action === "lookupAccessEmployee") return lookupAccessEmployeeResponse(data);
    if (data.action === "saveAccessSignature") return saveAccessSignature(data);
    if (data.action === "saveSignatureOnly") return saveSignatureOnly(data);
    if (data.action === "registerEmployee") return registerEmployee(data);
    if (data.action === "reviewBootstrap") return reviewBootstrapResponse(data);
    if (data.action === "reviewSubmit") return reviewSubmitResponse(data);
    if (data.action === "reviewRetryPending") return reviewRetryPendingResponse(data);
    if (data.action === "reviewSyncPdf") return reviewSyncPdfResponse(data);
    if (data.action === "reviewDeleteRow") return reviewDeleteRowResponse(data);
    if (data.action === "accessGenerateDoc") return accessGenerateDocResponse(data);
    return processSubmission(data);
  } catch (error) {
    return errorResponse(error);
  }
}

function accessGenerateDocResponse(data) {
  assertReviewPin(data.pin, "sheet");
  const year = String(data.year || "").trim();
  const rowNumber = Number(data.rowNumber);
  if (!/^20\d{2}$/.test(year) || !Number.isInteger(rowNumber) || rowNumber < 2) {
    throw new Error("연도(예: 2026)와 2행 이후의 행 번호가 필요합니다.");
  }
  const result = generateAccessRequestDocument(year, rowNumber);
  return jsonResponse({ result: "success", name: result.name, docUrl: result.docUrl, year: result.year, rowNumber: result.rowNumber });
}

function registerEmployee(data) {
  requireFields(data, ["privacyConsent", "name", "residentNumber", "phone", "email", "emergencyContact", "hireDate", "signature"]);
  if (data.privacyConsent !== "동의함") throw new Error("개인정보 수집·이용 동의가 필요합니다.");
  if (data.accessConsent !== true) throw new Error("접근권한 부여요청 확인 및 동의가 필요합니다.");
  const birthKey = privacyBirthKey(data.residentNumber || data.birth);
  if (!birthKey) throw new Error("주민등록번호 앞 6자리(생년월일)가 올바르지 않습니다.");
  assertPngDataUrl(data.signature);
  assertNoRecentDuplicateSubmission("reg", data.name, birthKey);

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error("다른 요청을 처리 중입니다. 잠시 후 다시 시도해 주세요.");
  const jobId = Utilities.getUuid();
  const timestamp = new Date();
  const createdFileIds = [];
  let logRow = 0;
  let regSheet = null;
  let regAppendedRow = 0;
  try {
    logRow = startProcessingLog(jobId, timestamp, data.name, "입사(인사등록)");
    const folders = getStorageFolders(false);
    data.birth = birthKey;
    data.dept = data.dept || data.department || "";
    data.job = data.job || "";
    data.docType = data.docType || "신규안전+개인정보";

    const signatureData = Object.assign({}, data, { birth: birthKey });
    const signature = resolveSignature(signatureData, folders.signature);
    updateProcessingLog(logRow, "문서 생성", { signatureId: signature.id });

    // 1회 서명으로 3대 입사 서류 생성
    const docConsent = generateDocument(TEMPLATE_REGISTRATION_CONSENT_ID, "개인정보수집이용동의서", data, signature.id, timestamp, folders, createdFileIds);
    const docSafety = generateDocument(TEMPLATE_SAFETY_ID, "안전보건교육", data, signature.id, timestamp, folders, createdFileIds);
    const docPrivacy = generateDocument(TEMPLATE_PRIVACY_ID, "개인정보서약_입사", data, signature.id, timestamp, folders, createdFileIds);

    updateProcessingLog(logRow, "시트 기록", {
      doc1Id: docSafety.docId,
      pdf1Id: docSafety.pdfId,
      doc2Id: docPrivacy.docId,
      pdf2Id: docPrivacy.pdfId
    });

    // 시트 1: 인사기록 응답 시트 (설문지 응답 시트1)
    regSheet = SpreadsheetApp.openById(REGISTRATION_SPREADSHEET_ID).getSheetByName(REGISTRATION_SHEET);
    if (!regSheet) throw new Error("인사기록 응답 시트를 찾을 수 없습니다.");
    if (!regSheet.getRange(1, 15).getValue()) {
      regSheet.getRange(1, 15, 1, 3).setValues([["개인정보동의서_원본", "개인정보동의서_PDF", "서명이미지"]]);
    }
    regSheet.appendRow([
      timestamp, data.privacyConsent, data.name, data.department || "", data.englishName || "",
      data.residentNumber, data.address || "", data.phone, data.email, data.emergencyContact,
      data.education || "", data.career || "", data.license || "", data.opinion || "",
      docConsent.docUrl, docConsent.url, signature.url
    ]);
    regAppendedRow = regSheet.getLastRow();

    // 시트 2: 입사자 온보딩 관리 시트 (입사자(Onboarding))
    upsertSubmission(data, false, signature.url, docSafety.url, docPrivacy.url, timestamp, docConsent.url);
    regAppendedRow = 0; // 두 시트 기록 완료 후 롤백 대상 해제
    const accessSync = safeSyncAccessRequest(data, false, signature.url, timestamp);
    markRecentSubmission("reg", data.name, birthKey);

    // 알림 발송 (입·퇴사 공용 Slack)
    const notificationErrors = sendCompletionNotifications(data, false, [docSafety, docPrivacy, docConsent], timestamp);
    const completionErrors = notificationErrors.slice();
    if (accessSync.status === "failed") completionErrors.push("접근권한: " + accessSync.message);
    finishProcessingLog(logRow, completionErrors.length ? "완료(일부오류)" : "완료", completionErrors.join(" | "));

    return jsonResponse({
      result: "success",
      jobId: jobId,
      consentUrl: docConsent.url,
      safetyUrl: docSafety.url,
      privacyUrl: docPrivacy.url,
      notificationStatus: notificationErrors.length ? "failed" : "success",
      notificationErrors: notificationErrors,
      accessStatus: accessSync.status,
      accessMessage: accessSync.message || "",
      accessRuleStatus: accessSync.accessRuleStatus || ""
    });
  } catch (error) {
    if (regSheet && regAppendedRow >= 2) {
      try {
        if (String(regSheet.getRange(regAppendedRow, 3).getValue() || "").trim() === String(data.name).trim()) {
          regSheet.deleteRow(regAppendedRow);
        }
      } catch (rollbackError) {
        Logger.log("인사기록 행 롤백 실패: " + rollbackError);
      }
    }
    trashFiles(createdFileIds);
    if (logRow) finishProcessingLog(logRow, "실패", error.message || String(error));
    throw error;
  } finally {
    lock.releaseLock();
  }
}

function assertAccessLookupRateLimit() {
  const cache = typeof CacheService !== "undefined" ? CacheService.getScriptCache() : null;
  if (!cache) return;
  const fails = Number(cache.get("ACCESS_LOOKUP_FAILS") || 0);
  if (fails >= ACCESS_LOOKUP_MAX_FAILS) {
    throw new Error("조회 실패가 반복되어 잠시 제한되었습니다. 5분 후 다시 시도해 주세요.");
  }
}

function recordAccessLookupFailure() {
  const cache = typeof CacheService !== "undefined" ? CacheService.getScriptCache() : null;
  if (!cache) return;
  const fails = Number(cache.get("ACCESS_LOOKUP_FAILS") || 0);
  cache.put("ACCESS_LOOKUP_FAILS", String(fails + 1), ACCESS_LOOKUP_LOCK_SECONDS);
}

function assertNoRecentDuplicateSubmission(kind, name, keyDate) {
  const cache = typeof CacheService !== "undefined" ? CacheService.getScriptCache() : null;
  if (!cache) return;
  const key = "DUP_" + kind + "_" + normalizePersonName(name) + "_" + String(keyDate || "");
  if (cache.get(key)) {
    throw new Error("방금 동일한 서류가 접수되었습니다. 중복 제출을 방지하기 위해 잠시 후 다시 확인해 주세요.");
  }
}

function markRecentSubmission(kind, name, keyDate) {
  const cache = typeof CacheService !== "undefined" ? CacheService.getScriptCache() : null;
  if (!cache) return;
  const key = "DUP_" + kind + "_" + normalizePersonName(name) + "_" + String(keyDate || "");
  cache.put(key, "1", DUPLICATE_SUBMIT_TTL_SECONDS);
}

function lookupAccessEmployeeResponse(data) {
  assertAccessLookupRateLimit();
  requireFields(data, ["name", "dept", "birth"]);
  const birthKey = privacyBirthKey(data.birth);
  if (!birthKey) throw new Error("생년월일 6자리를 정확히 입력해 주세요.");
  const lookup = findSignatureRegistrationEmployee(data.name, data.dept, birthKey);
  if (!lookup.matches.length) {
    recordAccessLookupFailure();
    return jsonResponse({
      result: "success",
      found: false,
      status: "없음",
      message: "입력하신 이름·부서·생년월일과 일치하는 직원을 찾을 수 없습니다. 오타가 없는지 확인하거나 담당자에게 문의해 주세요."
    });
  }

  const employee = lookup.matches[0];
  const alreadySigned = lookup.accessRecords.some(function (match) { return match.status === "있음"; }) ||
    hasRecordedAccessSignature(employee.name, employee.dept, birthKey);
  return jsonResponse({
    result: "success",
    found: true,
    alreadySigned: alreadySigned,
    name: employee.name,
    dept: employee.dept,
    message: alreadySigned ? "이미 등록된 서명이 있습니다." : "직원 정보가 확인되었습니다."
  });
}

function saveAccessSignature(data) {
  assertAccessLookupRateLimit();
  requireFields(data, ["name", "dept", "birth", "signature"]);
  const birthKey = privacyBirthKey(data.birth);
  if (!birthKey) throw new Error("생년월일 6자리를 정확히 입력해 주세요.");
  assertPngDataUrl(data.signature);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error("다른 요청을 처리 중입니다. 잠시 후 다시 시도해 주세요.");
  try {
    const lookup = findSignatureRegistrationEmployee(data.name, data.dept, birthKey);
    if (!lookup.matches.length) {
      recordAccessLookupFailure();
      throw new Error("입력하신 이름·부서·생년월일과 일치하는 직원을 찾을 수 없습니다.");
    }
    const employee = lookup.matches[0];
    if (lookup.accessRecords.some(function (match) { return match.status === "있음"; }) ||
        hasRecordedAccessSignature(employee.name, employee.dept, birthKey)) {
      throw new Error("이미 등록된 서명이 있습니다. 재서명은 필요하지 않습니다.");
    }

    const saved = saveSignature(employee.name, birthKey, data.signature);
    recordAccessSignature(employee.name, employee.dept, birthKey, saved.url);
    updateNamedAccessRows(lookup.accessRecords, "있음");
    SpreadsheetApp.flush();
    return jsonResponse({ result: "success", driveUrl: saved.url, status: "있음" });
  } finally {
    lock.releaseLock();
  }
}

function findAccessEmployee(name, dept) {
  const targetName = normalizePersonName(name);
  const targetDept = normalizeDepartment(dept);
  const matches = [];
  const nameMatches = [];
  const spreadsheet = SpreadsheetApp.openById(ACCESS_SPREADSHEET_ID);

  spreadsheet.getSheets().forEach(function (sheet) {
    if (!/^\d{4}$/.test(sheet.getName()) || sheet.getLastRow() < 2) return;
    const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, ACCESS_STATUS_COLUMN).getDisplayValues();
    values.forEach(function (row, offset) {
      if (normalizePersonName(row[1]) !== targetName) return;
      const record = accessRowRecord(sheet, offset + 2, row);
      nameMatches.push(record);
      if (normalizeDepartment(row[7]) === targetDept) matches.push(record);
    });
  });
  const birthIndex = buildEmployeeBirthIndex();
  nameMatches.forEach(function (record) {
    if (!record.birthKey) record.birthKey = birthIndex[employeeKey(record.name, record.dept)] || "";
  });
  return { matches: matches, nameMatches: nameMatches };
}

function findSignatureRegistrationEmployee(name, dept, birthKey) {
  const accessLookup = findAccessEmployee(name, dept);
  const privacyLookup = findPrivacyConsentEmployee(name, dept);
  const reviewLookup = findReviewSheetEmployee(name, dept);
  const departmentMatches = accessLookup.matches.concat(privacyLookup.matches, reviewLookup.matches);
  const distinctBirths = uniqueValues(departmentMatches.map(function (r) { return r.birthKey; }).filter(Boolean));
  const isSameDeptHomonym = distinctBirths.length > 1 || hasRecordedAccessSignatureForOtherBirth(name, dept, birthKey);
  const exactMatches = departmentMatches.filter(function (record) {
    return record.birthKey && record.birthKey === birthKey;
  });
  const matches = exactMatches.length
    ? exactMatches
    : departmentMatches.filter(function (record) { return !record.birthKey; });
  const accessRecords = matches.filter(function (record) {
    return record.sourceType === "access" && (record.birthKey === birthKey || !isSameDeptHomonym);
  });
  return {
    matches: matches,
    departmentMatches: departmentMatches,
    accessRecords: accessRecords,
    accessNameMatches: accessLookup.nameMatches,
    nameMatches: accessLookup.nameMatches.concat(privacyLookup.nameMatches, reviewLookup.nameMatches),
    isSameDeptHomonym: isSameDeptHomonym
  };
}

function findPrivacyConsentEmployee(name, dept) {
  const targetName = normalizePersonName(name);
  const targetDept = normalizeDepartment(dept);
  const birthIndex = buildPrivacyEmployeeBirthIndex();
  const records = [];
  buildPrivacyConsentRoster("").forEach(function (record) {
    const employeeBirth = birthIndex.byEmployee[employeeKey(record.name, record.dept)] || "";
    const nameBirths = birthIndex.byName[normalizePersonName(record.name)] || [];
    record.birthKey = record.birthKey || employeeBirth || (nameBirths.length === 1 ? nameBirths[0] : "");
    record.sourceType = "privacy";
    records.push(record);
  });
  const nameMatches = deduplicatePrivacyConsentRoster(records).filter(function (record) {
    return normalizePersonName(record.name) === targetName;
  });
  const matches = nameMatches.filter(function (record) {
    return normalizeDepartment(record.dept) === targetDept;
  });
  return { matches: matches, nameMatches: nameMatches };
}

function hasRecordedAccessSignature(name, dept, birthKey) {
  const sheet = getSpreadsheet().getSheetByName(ACCESS_SIGNATURE_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return false;
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getDisplayValues();
  return rows.some(function (row) {
    return normalizePersonName(row[1]) === normalizePersonName(name) &&
      normalizeDepartment(row[2]) === normalizeDepartment(dept) &&
      privacyBirthKey(row[3]) === birthKey &&
      !!extractDriveFileId(row[4]);
  });
}

function hasRecordedAccessSignatureForOtherBirth(name, dept, birthKey) {
  const sheet = getSpreadsheet().getSheetByName(ACCESS_SIGNATURE_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return false;
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getDisplayValues();
  return rows.some(function (row) {
    const rowBirth = privacyBirthKey(row[3]);
    return normalizePersonName(row[1]) === normalizePersonName(name) &&
      normalizeDepartment(row[2]) === normalizeDepartment(dept) &&
      !!rowBirth && rowBirth !== birthKey &&
      !!extractDriveFileId(row[4]);
  });
}

function accessRowRecord(sheet, rowNumber, row) {
  return {
    sourceType: "access",
    sheet: sheet,
    rowNumber: rowNumber,
    values: row,
    name: String(row[1] || "").trim(),
    requestType: String(row[2] || "").trim(),
    reason: String(row[3] || "").trim(),
    job: String(row[6] || "").trim(),
    dept: String(row[7] || "").trim(),
    birthKey: privacyBirthKey(row[10]) || privacyBirthKey(row[9]),
    date: String(row[12] || "").trim(),
    requestDate: String(row[13] || "").trim(),
    requester: String(row[14] || accessRequesterNameForDate(row[13] || row[12])).trim() || accessRequesterNameForDate(row[13] || row[12]),
    status: String(row[15] || "").trim()
  };
}

function updateNamedAccessRows(records, status) {
  records.forEach(function (record) {
    record.sheet.getRange(record.rowNumber, ACCESS_STATUS_COLUMN).setValue(status);
  });
}

function recordAccessSignature(name, dept, birthKey, signatureUrl) {
  const sheet = ensureSheet(getSpreadsheet(), ACCESS_SIGNATURE_SHEET, [
    "타임스탬프", "이름", "표준부서", "생년월일6자리", "서명이미지"
  ]);
  const values = sheet.getDataRange().getDisplayValues();
  const targetBirthKey = privacyBirthKey(birthKey);
  let rowNumber = 0;
  for (let i = 1; i < values.length; i++) {
    if (normalizePersonName(values[i][1]) !== normalizePersonName(name) ||
        normalizeDepartment(values[i][2]) !== normalizeDepartment(dept)) continue;
    const rowBirth = privacyBirthKey(values[i][3]);
    if (targetBirthKey ? rowBirth === targetBirthKey : !rowBirth) {
      rowNumber = i + 1;
      break;
    }
  }
  const row = [new Date(), name, normalizeDepartment(dept), targetBirthKey, signatureUrl];
  const writeRow = rowNumber || Math.max(sheet.getLastRow() + 1, 2);
  // 2000년대생(00~09년생) 앞자리 0 유실을 막기 위해 생년월일 열을 텍스트 서식으로 고정
  sheet.getRange(writeRow, 4).setNumberFormat("@");
  sheet.getRange(writeRow, 1, 1, row.length).setValues([row]);
}

function defaultAccessRules() {
  return [
    ["진료부", "의사", "진료", "해당 환자", "O", "O", "O", "X", "", "진료과|의료진", "의사|전문의", "TRUE", "TRUE"],
    ["진료부", "당직의", "진료", "재원 환자", "O", "O", "O", "X", "", "진료과|의료진", "당직의", "FALSE", "TRUE"],
    ["간호부", "간호사", "환자간호", "재원 환자", "O", "O", "O", "X", "퇴원간호계획지·향정신성의약품 관련 지정 서식만 출력 가능", "간호과|병동|외래", "간호사|RN", "TRUE", "TRUE"],
    ["간호부", "간호조무사", "환자간호", "재원 환자", "O", "O", "O", "X", "", "간호과|병동", "간호조무사|AN", "FALSE", "TRUE"],
    ["간호부", "외래간호", "외래환자", "해당 환자", "X", "X", "O", "X", "", "외래", "외래간호|외래간호사", "FALSE", "TRUE"],
    ["환자안전전담", "QPS실", "환자안전 관리담당", "재원 환자", "X", "X", "O", "O", "권한을 부여받은 지정 서식만 작성·수정 가능", "환자안전|QPS", "QPS실|환자안전전담", "TRUE", "TRUE"],
    ["감염관리실", "감염관리", "감염 관리", "재원 환자", "X", "X", "O", "X", "권한을 부여받은 지정 서식만 작성·수정 가능", "감염관리", "감염관리|감염관리전담", "TRUE", "TRUE"],
    ["약제과", "약사", "약물관리", "해당 환자", "X", "X", "O", "X", "처방전만 출력 가능", "약제실|약국", "약사", "TRUE", "TRUE"],
    ["임상병리실", "임상병리사", "검사시행·결과확인", "해당 환자", "O", "O", "O", "X", "", "검사실", "임상병리사", "TRUE", "TRUE"],
    ["영상검사실", "방사선사", "검사시행·결과확인", "해당 환자", "X", "X", "O", "X", "지정 검사만 가능", "영상의학과|방사선실", "방사선사", "TRUE", "TRUE"],
    ["재활치료센터", "물리치료사", "물리치료", "해당 환자", "O", "O", "O", "X", "권한을 부여받은 지정 서식만 작성·수정 가능", "물리치료센터|재활센터", "물리치료사|PT", "TRUE", "TRUE"],
    ["재활치료센터", "작업치료사", "작업치료", "해당 환자", "O", "O", "O", "X", "권한을 부여받은 지정 서식만 작성·수정 가능", "작업치료센터|재활센터", "작업치료사|OT", "FALSE", "TRUE"],
    ["재활치료센터", "언어재활사", "언어치료", "해당 환자", "O", "O", "O", "X", "권한을 부여받은 지정 서식만 작성·수정 가능", "언어치료실|재활센터", "언어재활사|언어치료사|ST", "FALSE", "TRUE"],
    ["사회사업실", "사회복지사", "사회사업·상담", "해당 환자", "O", "O", "O", "X", "권한을 부여받은 지정 서식만 작성·수정 가능", "사회사업", "사회복지사", "TRUE", "TRUE"],
    ["영양팀", "영양사", "영양관리", "재원 환자", "O", "O", "O", "X", "영양 상담 관련 업무 서식 출력 가능", "영양실", "영양사", "TRUE", "TRUE"],
    ["영양팀", "조리원", "급식업무", "해당 없음", "X", "X", "X", "X", "의무기록 접근권한 해당 없음", "영양실|조리실", "조리원|조리사", "FALSE", "TRUE"],
    ["원무과", "원무행정", "원무행정", "재원 환자", "X", "X", "O", "O", "", "원무|원무행정", "원무행정|원무과", "TRUE", "TRUE"],
    ["심사팀", "심사/청구", "심사·청구", "재원 환자", "X", "X", "O", "O", "", "심사과|보험심사", "심사|청구|보건정보관리사", "TRUE", "TRUE"],
    ["보건의료정보관리", "의무기록관리", "의무기록관리", "재원 환자", "X", "X", "O", "O", "", "의무기록실", "보건의료정보관리사|의무기록사", "TRUE", "TRUE"],
    ["전산", "전산관리", "전산관리", "프로그램 관리", "X", "X", "O", "X", "", "전산실", "전산|전산관리", "TRUE", "TRUE"],
    ["시설 미화팀", "시설관리", "시설관리", "해당 없음", "X", "X", "X", "X", "의무기록 접근권한 해당 없음", "시설팀|시설관리", "시설관리", "TRUE", "TRUE"],
    ["시설 미화팀", "미화", "환경관리", "해당 없음", "X", "X", "X", "X", "의무기록 접근권한 해당 없음", "미화팀|환경미화", "미화|환경미화", "FALSE", "TRUE"]
  ];
}

function ensureAccessRuleSheet(spreadsheet) {
  spreadsheet = spreadsheet || SpreadsheetApp.openById(ACCESS_SPREADSHEET_ID);
  let sheet = spreadsheet.getSheetByName(ACCESS_RULE_SHEET);
  const isNew = !sheet;
  if (!sheet) sheet = spreadsheet.insertSheet(ACCESS_RULE_SHEET);
  sheet.getRange(1, 1, 1, ACCESS_RULE_SHEET_HEADERS.length).setValues([ACCESS_RULE_SHEET_HEADERS]);
  if (sheet.getLastRow() < 2) {
    const rules = defaultAccessRules();
    sheet.getRange(2, 1, rules.length, ACCESS_RULE_SHEET_HEADERS.length).setValues(rules);
  }
  sheet.setFrozenRows(1);
  sheet.setTabColor("#0F766E");
  sheet.getRange(1, 1, 1, ACCESS_RULE_SHEET_HEADERS.length)
    .setBackground("#E2E8F0")
    .setFontWeight("bold")
    .setHorizontalAlignment("center");
  sheet.getRange(2, 5, Math.max(sheet.getLastRow() - 1, 1), 4).setHorizontalAlignment("center");
  sheet.getRange(1, 1, Math.max(sheet.getLastRow(), 2), ACCESS_RULE_SHEET_HEADERS.length).setWrap(true);
  sheet.setColumnWidths(1, 4, 120);
  sheet.setColumnWidths(5, 4, 65);
  sheet.setColumnWidth(9, 260);
  sheet.setColumnWidths(10, 2, 190);
  sheet.setColumnWidths(12, 2, 85);

  if (isNew || !sheet.getFilter()) {
    if (sheet.getFilter()) sheet.getFilter().remove();
    sheet.getRange(1, 1, sheet.getLastRow(), ACCESS_RULE_SHEET_HEADERS.length).createFilter();
  }
  const oxValidation = SpreadsheetApp.newDataValidation().requireValueInList(["O", "X"], true).setAllowInvalid(false).build();
  const boolValidation = SpreadsheetApp.newDataValidation().requireValueInList(["TRUE", "FALSE"], true).setAllowInvalid(false).build();
  if (sheet.getMaxRows() >= 2) {
    sheet.getRange(2, 5, sheet.getMaxRows() - 1, 4).setDataValidation(oxValidation);
    sheet.getRange(2, 12, sheet.getMaxRows() - 1, 2).setDataValidation(boolValidation);
  }
  if (typeof CacheService !== "undefined") {
    try { CacheService.getScriptCache().remove("ACCESS_RULES_V1"); } catch (ignored) {}
  }
  return sheet;
}

function readAccessRuleRowsReadOnly() {
  try {
    const sheet = SpreadsheetApp.openById(ACCESS_SPREADSHEET_ID).getSheetByName(ACCESS_RULE_SHEET);
    if (sheet && sheet.getLastRow() >= 2) {
      return sheet.getRange(2, 1, sheet.getLastRow() - 1, ACCESS_RULE_SHEET_HEADERS.length).getDisplayValues();
    }
  } catch (error) {
    Logger.log("접근권한 기준표 읽기 실패(기본값 사용): " + error);
  }
  return defaultAccessRules();
}

function getCachedAccessRuleRows() {
  return getCachedValue("ACCESS_RULES_V1", 300, readAccessRuleRowsReadOnly);
}

function accessRuleSheetUrl(sheet) {
  return "https://docs.google.com/spreadsheets/d/" + ACCESS_SPREADSHEET_ID + "/edit#gid=" + sheet.getSheetId();
}

function getAccessRuleResponse(data) {
  const ruleRows = getCachedAccessRuleRows();
  const rule = resolveAccessRule(data.dept || "", data.job || "", ruleRows);
  return jsonResponse({
    result: "success",
    templateId: ACCESS_TEMPLATE_ID,
    rule: rule
  });
}

function resolveAccessRule(dept, job, ruleSource) {
  const targetDept = normalizeRuleText(normalizeDepartment(dept));
  const targetJob = normalizeRuleText(job);
  if (!targetDept && !targetJob) return { matched: false, status: "입력대기" };
  let rows;
  if (Array.isArray(ruleSource)) {
    rows = ruleSource;
  } else if (ruleSource && typeof ruleSource.getRange === "function") {
    rows = ruleSource.getLastRow() >= 2
      ? ruleSource.getRange(2, 1, ruleSource.getLastRow() - 1, ACCESS_RULE_SHEET_HEADERS.length).getDisplayValues()
      : defaultAccessRules();
  } else {
    rows = getCachedAccessRuleRows();
  }
  const candidates = [];

  rows.forEach(function (row) {
    if (String(row[12] || "TRUE").toUpperCase() === "FALSE") return;
    const deptTokens = ruleTokens([row[0], row[9]].join("|"));
    const jobTokens = ruleTokens([row[1], row[10]].join("|"));
    const deptScore = ruleMatchScore(targetDept, deptTokens);
    if (!deptScore) return;
    const jobScore = ruleMatchScore(targetJob, jobTokens);
    candidates.push({ row: row, score: (deptScore * 10) + (jobScore * 100), jobScore: jobScore });
  });

  let selected = candidates.filter(function (candidate) { return candidate.jobScore > 0; })
    .sort(function (a, b) { return b.score - a.score; })[0];
  let status = "자동결정";
  if (!selected) {
    selected = candidates.filter(function (candidate) {
      return String(candidate.row[11] || "").toUpperCase() === "TRUE";
    })[0];
    status = selected ? "부서기본규칙" : "기준확인필요";
  }
  if (!selected) return { matched: false, status: "기준확인필요", dept: dept, job: job };

  const row = selected.row;
  return {
    matched: true,
    status: status,
    department: row[0],
    role: row[1],
    purpose: row[2],
    target: row[3],
    create: row[4],
    edit: row[5],
    read: row[6],
    print: row[7],
    printCondition: row[8]
  };
}

function normalizeRuleText(value) {
  return String(value || "").toLowerCase().replace(/[\s()/_-]+/g, "").trim();
}

function ruleTokens(value) {
  return String(value || "").split("|").map(function (token) {
    return normalizeRuleText(normalizeDepartment(token));
  }).filter(Boolean);
}

function ruleMatchScore(target, tokens) {
  if (!target) return 0;
  let score = 0;
  tokens.forEach(function (token) {
    if (target === token) score = Math.max(score, 3);
    else if (target.indexOf(token) !== -1 || token.indexOf(target) !== -1) score = Math.max(score, 2);
  });
  return score;
}

function safeSyncAccessRequest(data, isOffboarding, signatureUrl, timestamp) {
  try {
    const result = syncAccessRequest(data, isOffboarding, signatureUrl, timestamp);
    return {
      status: "success",
      message: "",
      year: result.year,
      rowNumber: result.rowNumber,
      accessRuleStatus: result.accessRuleStatus
    };
  } catch (error) {
    Logger.log("접근권한 대장 자동 연결 실패: " + error);
    return { status: "failed", message: error.message || String(error) };
  }
}

function syncAccessRequest(data, isOffboarding, signatureUrl, timestamp, options) {
  options = options || {};
  const actionType = options.actionType || (isOffboarding ? "말소" : "부여");
  const isChange = actionType === "변경";
  const isRevoke = actionType === "말소";
  const eventDate = options.eventDate || (isRevoke ? data.resignDate : data.hireDate);
  const dateParts = accessDateParts(eventDate);
  if (!dateParts) throw new Error(isRevoke ? "퇴사일을 확인할 수 없습니다." : (isChange ? "변경일을 확인할 수 없습니다." : "입사일을 확인할 수 없습니다."));

  const spreadsheet = SpreadsheetApp.openById(ACCESS_SPREADSHEET_ID);
  const sheet = getOrCreateAccessYearSheet(spreadsheet, dateParts.year);
  ensureAccessYearSheetLayout(sheet);
  const lastRow = sheet.getLastRow();
  const values = lastRow >= 2
    ? sheet.getRange(2, 1, lastRow - 1, ACCESS_STATUS_COLUMN).getDisplayValues()
    : [];
  const targetName = normalizePersonName(data.name);
  const targetDept = normalizeDepartment(data.dept || data.department);
  const birthKey = privacyBirthKey(data.birth || data.residentNumber);
  const requestType = "접근권한 " + actionType;
  const reason = isRevoke ? "퇴사" : (isChange ? "부서변경" : "입사");
  const dateKey = dateParts.key;
  let rowNumber = 0;

  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    if (normalizePersonName(row[1]) !== targetName || normalizeDepartment(row[7]) !== targetDept) continue;
    if (String(row[2] || "").indexOf(actionType) === -1) continue;
    if (String(row[3] || "").indexOf(reason) === -1) continue;
    const existingBirth = privacyBirthKey(row[10]);
    if (birthKey && existingBirth && existingBirth !== birthKey) continue;
    const existingDate = accessDateParts(row[12] || (isRevoke ? row[5] : row[4]));
    if (existingDate && existingDate.key === dateKey) {
      rowNumber = i + 2;
      break;
    }
  }

  const displayDate = `${dateParts.year}. ${dateParts.month}. ${dateParts.day}.`;
  const requestDateParts = accessDateParts(options.requestDate || timestamp) || dateParts;
  const requestDisplayDate = `${requestDateParts.year}. ${requestDateParts.month}. ${requestDateParts.day}.`;
  const requesterName = accessRequesterNameForDate(requestDisplayDate);
  const department = canonicalAccessDepartment(data.dept || data.department);
  const accessRule = resolveAccessRule(department, data.job || "");
  const ruleValues = accessRuleColumnValues(accessRule);
  const nextSequence = values.reduce(function (max, row) {
    const value = Number(String(row[0] || "").replace(/[^0-9]/g, ""));
    return isNaN(value) ? max : Math.max(max, value);
  }, 0) + 1;
  const hireColValue = isRevoke ? "" : (isChange && options.memo ? `${displayDate} (${options.memo})` : displayDate);
  const newRow = [
    nextSequence,
    data.name,
    requestType,
    reason,
    hireColValue,
    isRevoke ? displayDate : "",
    data.job || "",
    department,
    data.position || "",
    data.phone || findPhoneByNameAndBirth(data.name, birthKey),
    birthKey,
    "",
    displayDate,
    requestDisplayDate,
    requesterName,
    "있음"
  ].concat(ruleValues);

  if (!rowNumber) {
    rowNumber = Math.max(lastRow + 1, 2);
    const formatSourceRow = lastRow >= 2 ? lastRow : 2;
    if (sheet.getMaxRows() < rowNumber) sheet.insertRowAfter(sheet.getMaxRows());
    if (sheet.getMaxRows() >= formatSourceRow) {
      sheet.getRange(formatSourceRow, 1, 1, ACCESS_RULE_START_COLUMN + ACCESS_RULE_HEADERS.length - 1)
        .copyTo(sheet.getRange(rowNumber, 1, 1, ACCESS_RULE_START_COLUMN + ACCESS_RULE_HEADERS.length - 1), SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);
    }
    // 2000년대생 앞자리 0 유실 방지 및 주민번호 뒷자리 미보관(생년월일 6자리만 저장)
    sheet.getRange(rowNumber, 11).setNumberFormat("@");
    sheet.getRange(rowNumber, 1, 1, newRow.length).setValues([newRow]);
  } else {
    const current = sheet.getRange(rowNumber, 1, 1, newRow.length).getDisplayValues()[0];
    sheet.getRange(rowNumber, 11).setNumberFormat("@");
    newRow.forEach(function (value, index) {
      if (!String(current[index] || "").trim() || [2, 3, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22].indexOf(index) !== -1) {
        sheet.getRange(rowNumber, index + 1).setValue(value);
      }
    });
  }

  recordAccessSignature(data.name, department, birthKey, signatureUrl);
  sheet.getRange(rowNumber, ACCESS_STATUS_COLUMN).setValue("있음");
  SpreadsheetApp.flush();
  return { year: dateParts.year, rowNumber: rowNumber, accessRuleStatus: accessRule.status };
}

function getOrCreateAccessYearSheet(spreadsheet, year) {
  let sheet = spreadsheet.getSheetByName(String(year));
  if (!sheet) {
    const source = spreadsheet.getSheets().filter(function (candidate) {
      return /^\d{4}$/.test(candidate.getName());
    }).sort(function (a, b) {
      return Number(b.getName()) - Number(a.getName());
    })[0];

    if (source) {
      sheet = source.copyTo(spreadsheet).setName(String(year));
      if (sheet.getMaxRows() > 1) {
        sheet.getRange(2, 1, sheet.getMaxRows() - 1, sheet.getMaxColumns()).clearContent();
      }
    } else {
      sheet = spreadsheet.insertSheet(String(year));
      sheet.getRange(1, 1, 1, ACCESS_RULE_START_COLUMN + ACCESS_RULE_HEADERS.length - 1).setValues([[
        "순번", "직원명", "접근권한 요청항목", "요청사유", "입사일", "퇴사일", "직종",
        "부서", "직위", "휴대폰", "주민등록번호", "면허번호", "날짜", "요청날짜", "요청자", ACCESS_STATUS_HEADER
      ].concat(ACCESS_RULE_HEADERS)]);
    }
  }
  ensureAccessYearSheetLayout(sheet);
  return sheet;
}

function ensureAccessYearSheetLayout(sheet) {
  const requiredColumns = ACCESS_RULE_START_COLUMN + ACCESS_RULE_HEADERS.length - 1;
  if (sheet.getMaxColumns() < requiredColumns) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), requiredColumns - sheet.getMaxColumns());
  }
  sheet.getRange(1, ACCESS_REQUEST_DATE_COLUMN).setValue("요청날짜");
  sheet.getRange(1, ACCESS_REQUESTER_COLUMN).setValue("요청자");
  sheet.getRange(1, ACCESS_STATUS_COLUMN).setValue(ACCESS_STATUS_HEADER);
  sheet.getRange(1, ACCESS_RULE_START_COLUMN, 1, ACCESS_RULE_HEADERS.length).setValues([ACCESS_RULE_HEADERS]);
  sheet.setFrozenRows(1);
}

function normalizeAccessRequesterRows(sheet) {
  if (sheet.getLastRow() < 2) return;
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, ACCESS_REQUEST_DATE_COLUMN).getDisplayValues();
  const requesters = rows.map(function (row) {
    return [String(row[1] || "").trim() ? accessRequesterNameForDate(row[13] || row[12]) : ""];
  });
  sheet.getRange(2, ACCESS_REQUESTER_COLUMN, requesters.length, 1).setValues(requesters);
}

function accessRequesterNameForDate(value) {
  const parts = accessDateParts(value);
  if (!parts) return ACCESS_REQUESTER_NAME;
  return parts.key < ACCESS_REQUESTER_CHANGE_DATE_KEY ? ACCESS_PREVIOUS_REQUESTER_NAME : ACCESS_REQUESTER_NAME;
}

function accessRuleColumnValues(accessRule) {
  return accessRule && accessRule.matched
    ? [`${accessRule.department} / ${accessRule.role} / ${accessRule.purpose}`, accessRule.target, accessRule.create, accessRule.edit, accessRule.read, accessRule.print, accessRule.printCondition || ""]
    : ["기준확인필요", "", "", "", "", "", ""];
}

function accessDateParts(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return {
      year: Utilities.formatDate(value, TIME_ZONE, "yyyy"),
      month: Number(Utilities.formatDate(value, TIME_ZONE, "M")),
      day: Number(Utilities.formatDate(value, TIME_ZONE, "d")),
      key: Utilities.formatDate(value, TIME_ZONE, "yyyyMMdd")
    };
  }
  const match = String(value || "").match(/(20\d{2})\D*(\d{1,2})\D*(\d{1,2})/);
  if (!match) return null;
  return {
    year: match[1],
    month: Number(match[2]),
    day: Number(match[3]),
    key: match[1] + ("0" + match[2]).slice(-2) + ("0" + match[3]).slice(-2)
  };
}

function canonicalAccessDepartment(value) {
  const normalized = normalizeDepartment(value);
  const known = [
    "진료부", "영양팀", "간호부", "재활치료센터", "감염관리실", "헤모필리아센터",
    "상담실", "환자안전전담", "원무과", "심사팀", "시설 미화팀"
  ];
  for (let i = 0; i < known.length; i++) {
    if (normalized === normalizeDepartment(known[i])) return known[i];
  }
  return String(value || "").trim();
}

function normalizePersonName(value) {
  return String(value || "").replace(/\s+/g, "").trim();
}

function normalizeDepartment(value) {
  const text = String(value || "").replace(/\s+/g, "").toLowerCase();
  if (!text) return "";
  if (/감염관리/.test(text)) return "감염관리실";
  if (/헤모필리아/.test(text)) return "헤모필리아센터";
  if (/상담실/.test(text)) return "상담실";
  if (/환자안전전담|qps/i.test(text)) return "환자안전전담";
  if (/간호부|간호과|병동|외래|수간호|\b[356]w\b/i.test(text)) return "간호부";
  if (/물리치료센터|작업치료센터|재활.*센터|재활치료/.test(text)) return "재활치료센터";
  if (/영양/.test(text)) return "영양팀";
  if (/원무/.test(text)) return "원무과";
  if (/심사/.test(text)) return "심사팀";
  if (/시설|미화/.test(text)) return "시설미화팀";
  return text;
}

function uniqueValues(values) {
  const seen = {};
  return values.filter(function (value) {
    const key = String(value);
    if (seen[key]) return false;
    seen[key] = true;
    return true;
  });
}

function employeeKey(name, dept) {
  return normalizePersonName(name) + "|" + normalizeDepartment(dept);
}

function buildEmployeeBirthIndex() {
  const byKey = {};
  const add = function (name, dept, birthValue) {
    const birthKey = privacyBirthKey(birthValue);
    if (!normalizePersonName(name) || !normalizeDepartment(dept) || birthKey.length !== 6) return;
    const key = employeeKey(name, dept);
    if (!byKey[key]) byKey[key] = birthKey;
    else if (byKey[key] !== birthKey) byKey[key] = "__AMBIGUOUS__";
  };

  const accessSpreadsheet = SpreadsheetApp.openById(ACCESS_SPREADSHEET_ID);
  accessSpreadsheet.getSheets().forEach(function (sheet) {
    if (!/^\d{4}$/.test(sheet.getName()) || sheet.getLastRow() < 2) return;
    const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 11).getDisplayValues();
    rows.forEach(function (row) { add(row[1], row[7], row[10]); });
  });

  const onboarding = getSpreadsheet().getSheetByName(ONBOARDING_SHEET);
  if (onboarding && onboarding.getLastRow() >= 2) {
    onboarding.getDataRange().getDisplayValues().slice(1).forEach(function (row) {
      add(row[1], row[2], row[4]);
    });
  }

  try {
    const registration = SpreadsheetApp.openById(REGISTRATION_SPREADSHEET_ID).getSheetByName(REGISTRATION_SHEET);
    if (registration && registration.getLastRow() >= 2) {
      registration.getDataRange().getDisplayValues().slice(1).forEach(function (row) {
        add(row[2], row[3], row[5]);
      });
    }
  } catch (error) {
    Logger.log("접근권한 직원 생년월일 보완 조회 실패: " + error);
  }

  const result = {};
  Object.keys(byKey).forEach(function (key) {
    if (byKey[key] !== "__AMBIGUOUS__") result[key] = byKey[key];
  });
  return result;
}

function assertValidSignToken(value) {
  const token = String(value || "").trim();
  if (!/^[A-Za-z0-9_-]{16,80}$/.test(token)) {
    throw new Error("유효한 모바일 서명 토큰이 필요합니다.");
  }
  return token;
}

function assertPngDataUrl(dataUrl) {
  const text = String(dataUrl || "");
  if (text.indexOf("data:image/png;base64,") !== 0 || text.length > 400000) {
    throw new Error("올바른 PNG 서명 데이터가 아닙니다.");
  }
  return text;
}

function storeTemporaryMobileSignature(token, dataUrl) {
  const text = assertPngDataUrl(dataUrl);
  const cache = CacheService.getScriptCache();
  const count = Math.ceil(text.length / MOBILE_SIG_CHUNK_SIZE);
  const payload = {};
  payload["MSIG_N_" + token] = String(count);
  for (let i = 0; i < count; i++) {
    payload["MSIG_" + token + "_" + i] = text.slice(i * MOBILE_SIG_CHUNK_SIZE, (i + 1) * MOBILE_SIG_CHUNK_SIZE);
  }
  cache.putAll(payload, MOBILE_SIG_TTL_SECONDS);
}

function loadTemporaryMobileSignature(token) {
  const cache = CacheService.getScriptCache();
  const count = Number(cache.get("MSIG_N_" + token) || 0);
  if (!count || count > 10) return "";
  const keys = [];
  for (let i = 0; i < count; i++) keys.push("MSIG_" + token + "_" + i);
  const values = cache.getAll(keys);
  let joined = "";
  for (let i = 0; i < keys.length; i++) {
    if (!values[keys[i]]) return "";
    joined += values[keys[i]];
  }
  return joined;
}

function saveSignatureOnly(data) {
  const token = assertValidSignToken(data.token);
  requireFields(data, ["signature"]);
  storeTemporaryMobileSignature(token, data.signature);
  return jsonResponse({ result: "success" });
}

function processSubmission(data) {
  requireFields(data, ["name", "dept", "job", "birth", "docType", "signature", "resignDate", "resignReason"]);
  const isOffboarding = data.docType.indexOf("사직원") !== -1 || data.docType.indexOf("보안서약") !== -1;
  if (!isOffboarding) {
    throw new Error("신규 입사 서류는 인사기록카드 등록(registerEmployee) 경로로 제출해 주세요.");
  }
  const birthKey = privacyBirthKey(data.birth);
  if (!birthKey) throw new Error("생년월일이 올바르지 않습니다.");
  assertPngDataUrl(data.signature);
  assertNoRecentDuplicateSubmission("off", data.name, data.resignDate);

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error("다른 제출을 처리 중입니다. 잠시 후 다시 시도해 주세요.");

  const jobId = Utilities.getUuid();
  const startedAt = new Date();
  const createdFileIds = [];
  let logRow = 0;

  try {
    logRow = startProcessingLog(jobId, startedAt, data.name, "퇴사");
    const folders = getStorageFolders(true);
    const signature = resolveSignature(Object.assign({}, data, { birth: birthKey }), folders.signature);
    updateProcessingLog(logRow, "문서 생성", { signatureId: signature.id });

    const documents = [
      generateDocument(TEMPLATE_RESIGNATION_ID, "사직원", data, signature.id, startedAt, folders, createdFileIds),
      generateDocument(TEMPLATE_SECURITY_OFF_ID, "보안서약_퇴사", data, signature.id, startedAt, folders, createdFileIds)
    ];

    updateProcessingLog(logRow, "시트 기록", {
      doc1Id: documents[0].docId,
      pdf1Id: documents[0].pdfId,
      doc2Id: documents[1].docId,
      pdf2Id: documents[1].pdfId
    });
    upsertSubmission(data, true, signature.url, documents[0].url, documents[1].url, startedAt);
    const accessSync = safeSyncAccessRequest(data, true, signature.url, startedAt);
    markRecentSubmission("off", data.name, data.resignDate);

    const notificationErrors = sendCompletionNotifications(data, true, documents, startedAt);
    const completionErrors = notificationErrors.slice();
    if (accessSync.status === "failed") completionErrors.push("접근권한: " + accessSync.message);
    finishProcessingLog(logRow, completionErrors.length ? "완료(일부오류)" : "완료", completionErrors.join(" | "));

    return jsonResponse({
      result: "success",
      jobId: jobId,
      notificationStatus: notificationErrors.length ? "failed" : "success",
      notificationErrors: notificationErrors,
      accessStatus: accessSync.status,
      accessMessage: accessSync.message || "",
      accessRuleStatus: accessSync.accessRuleStatus || ""
    });
  } catch (error) {
    trashFiles(createdFileIds);
    if (logRow) finishProcessingLog(logRow, "실패", error.message || String(error));
    return jsonResponse({ result: "error", jobId: jobId, message: error.message || String(error) });
  } finally {
    lock.releaseLock();
  }
}

function resolveSignature(data, signatureFolder) {
  assertPngDataUrl(data.signature);
  return saveSignature(data.name, data.birth, data.signature, signatureFolder);
}

function saveSignature(name, birth, dataUrl, folder) {
  const validUrl = assertPngDataUrl(dataUrl);
  const parts = validUrl.split(",");
  if (parts.length !== 2) throw new Error("서명 이미지 데이터가 올바르지 않습니다.");
  folder = folder || getStorageFolders(false).signature;
  const normalizedBirth = privacyBirthKey(birth) || sanitizeFileName(birth);
  const fileName = signatureFileName(name, normalizedBirth, new Date());
  const blob = Utilities.newBlob(Utilities.base64Decode(parts[1]), "image/png", fileName);
  // 기존 입·퇴사 시트의 과거 서명 파일 ID가 깨지지 않도록 이전 파일은 휴지통으로 보내지 않고 새 파일로 보존한다.
  const file = folder.createFile(blob);
  return { id: file.getId(), url: driveContentUrl(file.getId()) };
}

function generateDocument(templateId, label, data, signatureId, timestamp, folders, createdFileIds, customFileName) {
  const dateText = Utilities.formatDate(timestamp, TIME_ZONE, "yyyy. MM. dd.");
  const department = data.dept || data.department || "";
  const fileName = customFileName || `${sanitizeFileName(data.name)}_${sanitizeFileName(department)}_${label}_${dateText}`;
  const docFile = DriveApp.getFileById(templateId).makeCopy(fileName, folders.original);
  createdFileIds.push(docFile.getId());

  const doc = DocumentApp.openById(docFile.getId());
  const body = doc.getBody();
  const replacements = {
    "{{이름}}": data.name,
    "{{ 이름 }}": data.name,
    "{{성명}}": data.name,
    "{{소속}}": department,
    "{{부서}}": department,
    "{{직종}}": data.job,
    "{{직위}}": data.job,
    "{{생년월일}}": formatInputDate(data.birth),
    "{{연락처}}": data.phone || "",
    "{{010-1234-5678}}": data.phone || "",
    "{{사직일}}": formatInputDate(data.resignDate),
    "{{사유}}": data.resignReason || "",
    "{{사직사유}}": data.resignReason || "",
    "{{입사일}}": data.hireDate ? formatInputDate(data.hireDate) : getJoinDate(data.name, data.phone, data.birth)
  };
  replaceTextWithNearbyStyle(body, "{{날짜}}", dateText);
  Object.keys(replacements).forEach(function (tag) {
    body.replaceText(escapeRegExp(tag), String(replacements[tag]));
  });
  if (data.privacyConsent === "동의함") {
    body.replaceText(escapeRegExp("□동의함 □동의하지 않음"), "■동의함 □동의하지 않음");
  }

  const signatureLocation = body.findText(escapeRegExp("{{서명}}"));
  if (!signatureLocation) {
    doc.saveAndClose();
    throw new Error(`${label} 템플릿에서 {{서명}} 태그를 찾을 수 없습니다.`);
  }
  const textElement = signatureLocation.getElement().asText();
  textElement.deleteText(signatureLocation.getStartOffset(), signatureLocation.getEndOffsetInclusive());
  const image = textElement.getParent().asParagraph().appendInlineImage(DriveApp.getFileById(signatureId).getBlob());
  image.setWidth(100).setHeight(60);
  const hasUnreplacedTags = /\{\{[^}]+\}\}/.test(body.getText());
  doc.saveAndClose();

  const pdfFile = folders.pdf.createFile(docFile.getAs(MimeType.PDF)).setName(fileName + ".pdf");
  createdFileIds.push(pdfFile.getId());
  return { label: label, docId: docFile.getId(), pdfId: pdfFile.getId(), docUrl: docFile.getUrl(), url: pdfFile.getUrl(), hasUnreplacedTags: hasUnreplacedTags };
}

function replaceTextWithNearbyStyle(body, tag, replacement) {
  const pattern = escapeRegExp(tag);
  let location = body.findText(pattern);
  while (location) {
    const textElement = location.getElement().asText();
    const start = location.getStartOffset();
    const end = location.getEndOffsetInclusive();
    const attributes = getNearbyTextAttributes(textElement, start, end);
    textElement.deleteText(start, end);
    textElement.insertText(start, String(replacement));
    if (String(replacement).length && attributes) {
      textElement.setAttributes(start, start + String(replacement).length - 1, attributes);
    }
    location = body.findText(pattern);
  }
}

function getNearbyTextAttributes(textElement, start, end) {
  const text = textElement.getText();
  for (let i = start - 1; i >= 0; i--) {
    if (!/\s/.test(text.charAt(i))) return textElement.getAttributes(i);
  }
  for (let i = end + 1; i < text.length; i++) {
    if (!/\s/.test(text.charAt(i))) return textElement.getAttributes(i);
  }

  const parent = textElement.getParent();
  if (parent && parent.getChildIndex && parent.getNumChildren) {
    const childIndex = parent.getChildIndex(textElement);
    for (let i = childIndex - 1; i >= 0; i--) {
      const sibling = parent.getChild(i);
      if (sibling.getType() !== DocumentApp.ElementType.TEXT) continue;
      const siblingText = sibling.asText();
      const value = siblingText.getText();
      for (let offset = value.length - 1; offset >= 0; offset--) {
        if (!/\s/.test(value.charAt(offset))) return siblingText.getAttributes(offset);
      }
    }
    for (let i = childIndex + 1; i < parent.getNumChildren(); i++) {
      const sibling = parent.getChild(i);
      if (sibling.getType() !== DocumentApp.ElementType.TEXT) continue;
      const siblingText = sibling.asText();
      const value = siblingText.getText();
      for (let offset = 0; offset < value.length; offset++) {
        if (!/\s/.test(value.charAt(offset))) return siblingText.getAttributes(offset);
      }
    }
  }
  return textElement.getAttributes(start);
}

function upsertSubmission(data, isOffboarding, signatureUrl, docUrl1, docUrl2, timestamp, docUrl3) {
  const sheet = getSpreadsheet().getSheetByName(isOffboarding ? OFFBOARDING_SHEET : ONBOARDING_SHEET);
  if (!sheet) throw new Error("대상 기록 시트가 없습니다. 먼저 시트 초기화를 실행해 주세요.");
  if (!isOffboarding) ensureOnboardingResultHeaders(sheet);

  const values = sheet.getDataRange().getValues();
  const targetName = normalizePersonName(data.name);
  const targetDept = normalizeDepartment(data.dept || data.department);
  const birthKey = privacyBirthKey(data.birth || data.residentNumber);
  const keyDate = isOffboarding ? data.resignDate : birthKey;
  let rowNumber = 0;
  for (let i = 1; i < values.length; i++) {
    if (normalizePersonName(values[i][1]) !== targetName) continue;
    if (isOffboarding) {
      if (normalizeDate(values[i][4]) !== keyDate) continue;
      if (targetDept && values[i][2] && normalizeDepartment(values[i][2]) !== targetDept) continue;
      if (data.job && values[i][3] && String(values[i][3]).trim() !== String(data.job).trim()) continue;
      rowNumber = i + 1;
      break;
    } else if (birthKey && privacyBirthKey(values[i][4]) === birthKey) {
      rowNumber = i + 1;
      break;
    }
  }

  const storedBirth = birthKey || data.birth;
  const row = isOffboarding
    ? [timestamp, data.name, data.dept, data.job, data.resignDate, data.resignReason, data.checkCard, data.checkUniform, data.checkIrp, data.docType, signatureUrl, docUrl1, docUrl2]
    : [timestamp, data.name, data.dept, data.job, storedBirth, data.phone, data.docType, signatureUrl, docUrl1, docUrl2, docUrl3 || ""];
  if (!rowNumber) rowNumber = Math.max(sheet.getLastRow() + 1, 2);
  if (!isOffboarding) sheet.getRange(rowNumber, 5).setNumberFormat("@");
  sheet.getRange(rowNumber, 1, 1, row.length).setValues([row]);
}

function formatCompletionSlackMessage(data, isOffboarding, documents, timestamp) {
  const typeLabel = isOffboarding ? "퇴사자 서류 제출" : "신규 입사자 서류 제출";
  const dateText = typeof Utilities !== "undefined"
    ? Utilities.formatDate(timestamp, TIME_ZONE, "yyyy-MM-dd HH:mm")
    : String(timestamp);
  const docLines = (documents || [])
    .filter(function (doc) { return doc && doc.url; })
    .map(function (doc) { return `• ${doc.label || "서류"}: ${doc.url}`; })
    .join("\n");
  return `📢 *[${typeLabel}] ${data.name} (${data.dept} / ${data.job})*\n• 날짜: ${dateText}` + (docLines ? "\n" + docLines : "");
}

function sendCompletionNotifications(data, isOffboarding, documents, timestamp) {
  const config = loadConfig();
  const errors = [];

  if (config.SLACK_WEBHOOK_URL) {
    const slackMessage = formatCompletionSlackMessage(data, isOffboarding, documents, timestamp);
    try {
      withRetry(function () { sendSlackNotification(config.SLACK_WEBHOOK_URL, slackMessage); }, 3);
    } catch (error) {
      errors.push("Slack: " + error.message);
    }
  }
  return errors;
}

function sendSlackNotification(webhookUrl, message) {
  const response = UrlFetchApp.fetch(webhookUrl, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify({ text: message }),
    muteHttpExceptions: true
  });
  assertHttpSuccess(response, "Slack");
}

function sendSlackDirectMessage(botToken, channelId, message) {
  const response = UrlFetchApp.fetch("https://slack.com/api/chat.postMessage", {
    method: "post",
    contentType: "application/json; charset=utf-8",
    headers: { Authorization: "Bearer " + botToken },
    payload: JSON.stringify({ channel: channelId, text: message }),
    muteHttpExceptions: true
  });
  assertHttpSuccess(response, "Slack DM");
  const body = JSON.parse(response.getContentText() || "{}");
  if (!body.ok) throw new Error("Slack DM 오류(" + channelId + "): " + (body.error || "unknown"));
}

function refreshAccessSignatureStatuses() {
  const spreadsheet = SpreadsheetApp.openById(ACCESS_SPREADSHEET_ID);
  const ruleSheet = ensureAccessRuleSheet(spreadsheet);
  const birthIndex = buildEmployeeBirthIndex();
  const counts = { "있음": 0, "없음": 0, "직원정보불일치": 0 };
  const groups = [];
  const allRecords = [];

  spreadsheet.getSheets().forEach(function (sheet) {
    if (!/^\d{4}$/.test(sheet.getName())) return;
    ensureAccessYearSheetLayout(sheet);
    normalizeAccessRequesterRows(sheet);
    if (sheet.getLastRow() < 2) return;

    const range = sheet.getRange(2, 1, sheet.getLastRow() - 1, ACCESS_STATUS_COLUMN);
    const values = range.getDisplayValues();
    const records = values.map(function (row, offset) {
      if (!String(row[0] || row[1] || "").trim()) return null;
      const record = accessRowRecord(sheet, offset + 2, row);
      if (!record.birthKey) record.birthKey = birthIndex[employeeKey(record.name, record.dept)] || "";
      allRecords.push(record);
      return record;
    });
    groups.push({ sheet: sheet, records: records });
  });

  const homonymNames = {};
  const birthsByName = {};
  allRecords.forEach(function (record) {
    const nk = normalizePersonName(record.name);
    if (!nk) return;
    if (!birthsByName[nk]) birthsByName[nk] = [];
    if (record.birthKey && birthsByName[nk].indexOf(record.birthKey) === -1) birthsByName[nk].push(record.birthKey);
    if (birthsByName[nk].length > 1) homonymNames[nk] = true;
  });

  const signatureIndex = buildAccessSignatureIndex(allRecords, { forceLegacyScan: true, cacheKey: "all" });
  groups.forEach(function (group) {
    const statuses = group.records.map(function (record) {
      if (!record) return [""];
      const match = selectAccessSignature(record, signatureIndex, !!homonymNames[normalizePersonName(record.name)]);
      counts[match.status] = (counts[match.status] || 0) + 1;
      return [match.status];
    });
    group.sheet.getRange(2, ACCESS_STATUS_COLUMN, statuses.length, 1).setValues(statuses);
    const ruleValues = group.records.map(function (record) {
      if (!record) return ["", "", "", "", "", "", ""];
      return accessRuleColumnValues(resolveAccessRule(record.dept, record.job, ruleSheet));
    });
    group.sheet.getRange(2, ACCESS_RULE_START_COLUMN, ruleValues.length, ACCESS_RULE_HEADERS.length).setValues(ruleValues);
  });
  SpreadsheetApp.flush();
  spreadsheet.toast(
    `있음 ${counts["있음"]}건 / 없음 ${counts["없음"]}건 / 정보불일치 ${counts["직원정보불일치"]}건`,
    "서명 상태 갱신 완료",
    8
  );
  return counts;
}

function buildAccessSignatureIndex(records, options) {
  options = options || {};
  const metadataById = loadSignatureMetadataById();
  const candidates = [];
  const candidateIds = {};
  const targetNames = {};
  (records || []).forEach(function (record) {
    const key = normalizePersonName(record.name);
    if (key) targetNames[key] = true;
  });
  const hasTargetNames = Object.keys(targetNames).length > 0;

  Object.keys(metadataById).forEach(function (id) {
    const metadata = metadataById[id];
    if (hasTargetNames && !targetNames[normalizePersonName(metadata.name)]) return;
    if (options.verifyFiles) {
      try {
        const file = DriveApp.getFileById(id);
        if (file.isTrashed() || file.getMimeType().indexOf("image/") !== 0) return;
        candidates.push(signatureCandidate(file, metadata, {}));
        candidateIds[id] = true;
      } catch (error) {
        Logger.log("기록된 서명 파일 조회 실패(" + id + "): " + error);
      }
    } else {
      // 대량 상태 점검·통합 시 건별 DriveApp.getFileById(N+1 RPC)를 생략하고, 실제 문서 삽입 시점에 지연 조회한다.
      candidates.push({
        id: id,
        file: null,
        title: metadata.name || "",
        normalizedTitle: normalizePersonName(metadata.name),
        name: metadata.name || "",
        dept: metadata.dept || "",
        birthKey: metadata.birthKey || "",
        modified: metadata.modified || 0
      });
      candidateIds[id] = true;
    }
  });

  const unresolved = (records || []).filter(function (record) {
    return selectAccessSignature(record, candidates).status !== "있음";
  });
  if (!unresolved.length) return candidates;

  const properties = PropertiesService.getScriptProperties();
  const globalScanAt = Number(properties.getProperty("ACCESS_LEGACY_SCAN_AT_all") || 0);
  const scopedProperty = "ACCESS_LEGACY_SCAN_AT_" + String(options.cacheKey || "default");
  const scopedScanAt = Number(properties.getProperty(scopedProperty) || 0);
  const lastScanAt = Math.max(globalScanAt, scopedScanAt);
  if (!options.forceLegacyScan && lastScanAt && Date.now() - lastScanAt < ACCESS_LEGACY_SCAN_CACHE_MS) {
    return candidates;
  }

  const employeeMetadataByName = buildAccessEmployeeMetadataByName();
  const unresolvedNames = {};
  unresolved.forEach(function (record) {
    const key = normalizePersonName(record.name);
    if (key) unresolvedNames[key] = true;
  });
  const root = DriveApp.getFolderById(DRIVE_ROOT_FOLDER_ID);
  const signatureRoots = [];
  const signatureFolders = root.getFoldersByName("01_서명보관");
  if (signatureFolders.hasNext()) signatureRoots.push(signatureFolders.next());
  signatureRoots.push(DriveApp.getFolderById(EDUCATION_ROOT_FOLDER_ID));

  signatureRoots.forEach(function (folder) {
    collectSignatureImages(folder, candidates, candidateIds, metadataById, employeeMetadataByName, unresolvedNames, 0);
  });
  cacheResolvedAccessSignatures(unresolved, candidates, metadataById);
  properties.setProperty(scopedProperty, String(Date.now()));
  return candidates;
}

function collectSignatureImages(folder, candidates, candidateIds, metadataById, employeeMetadataByName, targetNames, depth) {
  if (depth > 8) return;
  const files = folder.getFiles();
  while (files.hasNext()) {
    const file = files.next();
    if (candidateIds[file.getId()] || file.getMimeType().indexOf("image/") !== 0) continue;
    const metadata = metadataById[file.getId()] || {};
    const employeeMetadata = inferEmployeeMetadataFromSignatureName(file.getName(), employeeMetadataByName);
    const candidate = signatureCandidate(file, metadata, employeeMetadata);
    const candidateName = normalizePersonName(candidate.name);
    const titleMatches = Object.keys(targetNames).some(function (name) {
      return candidate.normalizedTitle.indexOf(name) !== -1;
    });
    if (targetNames[candidateName] || titleMatches) {
      candidates.push(candidate);
      candidateIds[candidate.id] = true;
    }
  }
  const folders = folder.getFolders();
  while (folders.hasNext()) {
    collectSignatureImages(folders.next(), candidates, candidateIds, metadataById, employeeMetadataByName, targetNames, depth + 1);
  }
}

function signatureCandidate(file, metadata, employeeMetadata) {
  const title = file.getName();
  return {
    id: file.getId(),
    file: file,
    title: title,
    normalizedTitle: normalizePersonName(title),
    name: metadata.name || employeeMetadata.name || "",
    dept: metadata.dept || inferDepartmentFromSignatureName(title) || employeeMetadata.dept || "",
    birthKey: metadata.birthKey || employeeMetadata.birthKey || extractBirthKeyFromSignatureName(title),
    modified: file.getLastUpdated().getTime()
  };
}

function cacheResolvedAccessSignatures(records, candidates, metadataById) {
  const sheet = ensureSheet(getSpreadsheet(), ACCESS_SIGNATURE_SHEET, [
    "타임스탬프", "이름", "표준부서", "생년월일6자리", "서명이미지"
  ]);
  const existingRows = sheet.getDataRange().getDisplayValues();
  const existingKeys = {};
  existingRows.slice(1).forEach(function (row) {
    existingKeys[employeeKey(row[1], row[2]) + "|" + privacyBirthKey(row[3])] = true;
  });
  const additions = [];

  records.forEach(function (record) {
    const match = selectAccessSignature(record, candidates);
    if (!match.candidate) return;
    const birthKey = record.birthKey || match.candidate.birthKey || "";
    const indexed = metadataById[match.candidate.id] || {};
    const correctlyIndexed = normalizePersonName(indexed.name) === normalizePersonName(record.name) &&
      normalizeDepartment(indexed.dept) === normalizeDepartment(record.dept) &&
      (!birthKey || !indexed.birthKey || indexed.birthKey === birthKey);
    if (correctlyIndexed) return;
    const key = employeeKey(record.name, record.dept) + "|" + birthKey;
    if (existingKeys[key]) return;
    existingKeys[key] = true;
    additions.push([new Date(), record.name, normalizeDepartment(record.dept), birthKey, driveContentUrl(match.candidate.id)]);
  });

  if (additions.length) {
    const startRow = sheet.getLastRow() + 1;
    sheet.getRange(startRow, 4, additions.length, 1).setNumberFormat("@");
    sheet.getRange(startRow, 1, additions.length, additions[0].length).setValues(additions);
  }
}

function loadSignatureMetadataById() {
  const metadata = {};
  const spreadsheet = getSpreadsheet();
  const layouts = [
    { name: ACCESS_SIGNATURE_SHEET, nameIndex: 1, deptIndex: 2, birthIndex: 3, signatureIndex: 4 },
    { name: ONBOARDING_SHEET, nameIndex: 1, deptIndex: 2, birthIndex: 4, signatureIndex: 7 },
    { name: OFFBOARDING_SHEET, nameIndex: 1, deptIndex: 2, birthIndex: -1, signatureIndex: 10 }
  ];
  layouts.forEach(function (layout) {
    const sheet = spreadsheet.getSheetByName(layout.name);
    if (!sheet || sheet.getLastRow() < 2) return;
    const rawValues = sheet.getDataRange().getValues();
    const rows = sheet.getDataRange().getDisplayValues();
    for (let i = 1; i < rows.length; i++) {
      const id = extractDriveFileId(rows[i][layout.signatureIndex]);
      if (!id) continue;
      const ts = rawValues[i][0] instanceof Date ? rawValues[i][0].getTime() : Date.parse(rows[i][0]);
      metadata[id] = mergeSignatureMetadata(metadata[id], {
        name: String(rows[i][layout.nameIndex] || "").trim(),
        dept: normalizeDepartment(rows[i][layout.deptIndex]),
        birthKey: layout.birthIndex >= 0
          ? privacyBirthKey(rows[i][layout.birthIndex])
          : "",
        modified: isNaN(ts) ? 0 : ts
      });
    }
  });

  const educationSpreadsheet = SpreadsheetApp.openById(EDUCATION_SPREADSHEET_ID);
  const educationSheet = educationSpreadsheet.getSheetByName(EDUCATION_SIGNATURE_SHEET);
  if (educationSheet && educationSheet.getLastRow() >= 2) {
    const rows = educationSheet.getDataRange().getDisplayValues();
    const headers = rows[0].map(privacyRosterHeaderKey);
    const deptIndex = privacyRosterColumnIndex(headers, ["부서", "소속"]);
    const nameIndex = privacyRosterColumnIndex(headers, ["성명", "이름"]);
    const signatureIndex = privacyRosterColumnIndex(headers, ["서명이미지링크", "서명이미지", "서명링크"]);
    if (deptIndex === -1 || nameIndex === -1 || signatureIndex === -1) {
      Logger.log("교육 서명_기록 시트에서 부서/성명/서명이미지링크 헤더를 찾을 수 없습니다.");
      return metadata;
    }
    for (let i = 1; i < rows.length; i++) {
      const id = extractDriveFileId(rows[i][signatureIndex]);
      if (!id) continue;
      metadata[id] = mergeSignatureMetadata(metadata[id], {
        name: String(rows[i][nameIndex] || "").trim(),
        dept: normalizeDepartment(rows[i][deptIndex]),
        birthKey: ""
      });
    }
  }
  return metadata;
}

function mergeSignatureMetadata(existing, incoming) {
  existing = existing || {};
  return {
    name: existing.name || incoming.name || "",
    dept: existing.dept || incoming.dept || "",
    birthKey: existing.birthKey || incoming.birthKey || "",
    modified: Math.max(Number(existing.modified || 0), Number(incoming.modified || 0))
  };
}

function buildAccessEmployeeMetadataByName() {
  const aggregated = {};
  const spreadsheet = SpreadsheetApp.openById(ACCESS_SPREADSHEET_ID);
  spreadsheet.getSheets().forEach(function (sheet) {
    if (!/^\d{4}$/.test(sheet.getName()) || sheet.getLastRow() < 2) return;
    const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 11).getDisplayValues();
    rows.forEach(function (row) {
      const name = String(row[1] || "").trim();
      const key = normalizePersonName(name);
      if (!key) return;
      if (!aggregated[key]) aggregated[key] = { names: [], depts: [], birthKeys: [] };
      aggregated[key].names.push(name);
      const dept = normalizeDepartment(row[7]);
      const birthKey = privacyBirthKey(row[10]) || privacyBirthKey(row[9]);
      if (dept) aggregated[key].depts.push(dept);
      if (birthKey.length === 6) aggregated[key].birthKeys.push(birthKey);
    });
  });

  const result = {};
  Object.keys(aggregated).forEach(function (key) {
    const entry = aggregated[key];
    const depts = uniqueValues(entry.depts);
    const birthKeys = uniqueValues(entry.birthKeys);
    result[key] = {
      name: entry.names[0] || "",
      dept: depts.length === 1 ? depts[0] : "",
      birthKey: birthKeys.length === 1 ? birthKeys[0] : ""
    };
  });
  return result;
}

function inferEmployeeMetadataFromSignatureName(fileName, employeeMetadataByName) {
  const normalizedTitle = normalizePersonName(fileName);
  const matches = Object.keys(employeeMetadataByName).filter(function (name) {
    return name && normalizedTitle.indexOf(name) !== -1;
  });
  if (matches.length !== 1) return {};
  return employeeMetadataByName[matches[0]];
}

function inferDepartmentFromSignatureName(fileName) {
  const normalized = normalizeDepartment(fileName);
  const knownDepartments = [
    "간호부", "재활치료센터", "영양팀", "진료부", "원무과", "심사팀",
    "감염관리실", "헤모필리아센터", "상담실", "환자안전전담"
  ];
  for (let i = 0; i < knownDepartments.length; i++) {
    if (normalized.indexOf(knownDepartments[i]) !== -1) return knownDepartments[i];
  }
  return "";
}

function extractBirthKeyFromSignatureName(fileName) {
  // YYYY-MM-DD 형식은 서명일일 가능성이 높으므로 생년월일로 사용하지 않는다.
  const shortDate = String(fileName).match(/(?:^|[_\s])(\d{6})(?:[_\s.]|$)/);
  return shortDate ? shortDate[1] : "";
}

function selectAccessSignature(record, candidates, sameNameNeedsBirth) {
  const name = normalizePersonName(record.name);
  const dept = normalizeDepartment(record.dept);
  const nameMatches = candidates.filter(function (candidate) {
    return normalizePersonName(candidate.name) === name || candidate.normalizedTitle.indexOf(name) !== -1;
  });
  if (!nameMatches.length) return { status: "없음", candidate: null };

  const distinctCandidateBirths = uniqueValues(nameMatches.map(function (c) { return c.birthKey; }).filter(Boolean));
  const needsBirth = Boolean(sameNameNeedsBirth) || distinctCandidateBirths.length > 1;
  if (needsBirth) {
    if (!record.birthKey) return { status: "직원정보불일치", candidate: null };
    const exactBirth = nameMatches.filter(function (candidate) { return candidate.birthKey === record.birthKey; });
    if (!exactBirth.length) return { status: "직원정보불일치", candidate: null };
    exactBirth.sort(function (a, b) {
      const aDept = a.dept && normalizeDepartment(a.dept) === dept ? 1 : 0;
      const bDept = b.dept && normalizeDepartment(b.dept) === dept ? 1 : 0;
      if (aDept !== bDept) return bDept - aDept;
      return b.modified - a.modified;
    });
    return { status: "있음", candidate: exactBirth[0] };
  }

  const isDepartmentChange = record.requestType.indexOf("변경") !== -1 || record.reason.indexOf("부서변경") !== -1;
  const valid = nameMatches.filter(function (candidate) {
    if (candidate.dept && normalizeDepartment(candidate.dept) === dept) {
      if (record.birthKey && candidate.birthKey) return candidate.birthKey === record.birthKey;
      return true;
    }
    return isDepartmentChange && record.birthKey && candidate.birthKey === record.birthKey;
  });
  if (!valid.length) return { status: "직원정보불일치", candidate: null };
  valid.sort(function (a, b) {
    const aExactBirth = record.birthKey && a.birthKey === record.birthKey ? 1 : 0;
    const bExactBirth = record.birthKey && b.birthKey === record.birthKey ? 1 : 0;
    if (aExactBirth !== bExactBirth) return bExactBirth - aExactBirth;
    return b.modified - a.modified;
  });
  return { status: "있음", candidate: valid[0] };
}

function generateAccessRequestArchive(year) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error("다른 요청서 생성 작업이 진행 중입니다.");
  try {
    const spreadsheet = SpreadsheetApp.openById(ACCESS_SPREADSHEET_ID);
    const sheet = spreadsheet.getSheetByName(String(year));
    if (!sheet || sheet.getLastRow() < 2) throw new Error(`${year}년 데이터가 없습니다.`);
    ensureAccessYearSheetLayout(sheet);
    normalizeAccessRequesterRows(sheet);

    const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, ACCESS_STATUS_COLUMN).getDisplayValues();
    const records = rows.map(function (row, offset) {
      return accessRowRecord(sheet, offset + 2, row);
    }).filter(function (record) {
      return String(record.values[0] || record.name || "").trim();
    });
    const birthIndex = buildEmployeeBirthIndex();
    const ruleSheet = ensureAccessRuleSheet(spreadsheet);
    records.forEach(function (record) {
      if (!record.birthKey) record.birthKey = birthIndex[employeeKey(record.name, record.dept)] || "";
      record.accessRule = resolveAccessRule(record.dept, record.job, ruleSheet);
    });
    const homonymNames = {};
    const birthsByName = {};
    records.forEach(function (record) {
      const nk = normalizePersonName(record.name);
      if (!nk) return;
      if (!birthsByName[nk]) birthsByName[nk] = [];
      if (record.birthKey && birthsByName[nk].indexOf(record.birthKey) === -1) birthsByName[nk].push(record.birthKey);
      if (birthsByName[nk].length > 1) homonymNames[nk] = true;
    });
    const signatureIndex = buildAccessSignatureIndex(records, { cacheKey: "archive_" + String(year) });
    const signatureMatches = records.map(function (record) {
      return selectAccessSignature(record, signatureIndex, !!homonymNames[normalizePersonName(record.name)]);
    });
    const statusByRow = {};
    const recordByRow = {};
    records.forEach(function (record, index) {
      statusByRow[record.rowNumber] = signatureMatches[index].status;
      recordByRow[record.rowNumber] = record;
    });
    const statuses = rows.map(function (row, offset) {
      return [statusByRow[offset + 2] || ""];
    });
    sheet.getRange(2, ACCESS_STATUS_COLUMN, statuses.length, 1).setValues(statuses);
    const accessRuleValues = rows.map(function (row, offset) {
      const record = recordByRow[offset + 2];
      return record ? accessRuleColumnValues(record.accessRule) : ["", "", "", "", "", "", ""];
    });
    sheet.getRange(2, ACCESS_RULE_START_COLUMN, accessRuleValues.length, ACCESS_RULE_HEADERS.length).setValues(accessRuleValues);

    const outputFolder = getAccessArchiveFolder(String(year));
    const createdAt = Utilities.formatDate(new Date(), TIME_ZONE, "yyyyMMdd_HHmmss");
    const baseName = `${year}년 접근권한 요청서_통합_${createdAt}`;
    const docFile = DriveApp.getFileById(ACCESS_TEMPLATE_ID).makeCopy(baseName, outputFolder);
    const templateDoc = DocumentApp.openById(ACCESS_TEMPLATE_ID);
    const templateTable = getFirstBodyTable(templateDoc.getBody());
    if (!templateTable) throw new Error("접근권한 요청서 템플릿의 본문 표를 찾을 수 없습니다.");

    const outputDoc = DocumentApp.openById(docFile.getId());
    const outputBody = outputDoc.getBody();
    outputBody.clear();
    const signatureBlobCache = {};
    const requesterSignatures = {};

    records.forEach(function (record, index) {
      if (index > 0) outputBody.appendPageBreak();
      const pageTable = outputBody.appendTable(templateTable.copy());
      const requesterName = record.requester || accessRequesterNameForDate(record.requestDate || record.date);
      const requesterSignature = requesterSignatures[requesterName] || getAccessRequesterSignatureCandidate(requesterName);
      requesterSignatures[requesterName] = requesterSignature;
      populateAccessRequestPage(pageTable, record, requesterSignature, signatureBlobCache);
    });
    outputDoc.saveAndClose();
    SpreadsheetApp.flush();

    const pdfFile = outputFolder.createFile(docFile.getAs(MimeType.PDF)).setName(baseName + ".pdf");
    const logSheet = ensureLogSheet(getSpreadsheet());
    logSheet.appendRow([
      Utilities.getUuid(), new Date(), new Date(), `접근권한 ${year}`, "연도별 통합", "완료", "PDF 생성",
      "", docFile.getId(), pdfFile.getId(), "", "", ""
    ]);
    spreadsheet.toast(`${year}년 Google Doc 및 PDF 생성이 완료되었습니다.`, "접근권한 요청서", 8);
    return { docUrl: docFile.getUrl(), pdfUrl: pdfFile.getUrl() };
  } finally {
    lock.releaseLock();
  }
}

function generateAccessRequestDocument(year, rowNumber) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error("다른 요청서 생성 작업이 진행 중입니다.");
  try {
    const spreadsheet = SpreadsheetApp.openById(ACCESS_SPREADSHEET_ID);
    const sheet = spreadsheet.getSheetByName(String(year));
    if (!sheet) throw new Error(`${year}년 시트를 찾을 수 없습니다.`);
    ensureAccessYearSheetLayout(sheet);
    if (rowNumber < 2 || rowNumber > sheet.getLastRow()) throw new Error(`${year}년 ${rowNumber}행을 찾을 수 없습니다.`);

    const row = sheet.getRange(rowNumber, 1, 1, ACCESS_STATUS_COLUMN).getDisplayValues()[0];
    const record = accessRowRecord(sheet, rowNumber, row);
    if (!record.name) throw new Error(`${year}년 ${rowNumber}행에 직원명이 없습니다.`);
    record.requester = accessRequesterNameForDate(record.requestDate || record.date);
    record.accessRule = resolveAccessRule(record.dept, record.job, ensureAccessRuleSheet(spreadsheet));
    sheet.getRange(rowNumber, ACCESS_REQUESTER_COLUMN).setValue(record.requester);
    sheet.getRange(rowNumber, ACCESS_RULE_START_COLUMN, 1, ACCESS_RULE_HEADERS.length)
      .setValues([accessRuleColumnValues(record.accessRule)]);

    const outputFolder = getAccessIndividualFolder(String(year));
    const createdAt = Utilities.formatDate(new Date(), TIME_ZONE, "yyyyMMdd_HHmmss");
    const sequence = String(row[0] || rowNumber).trim();
    const baseName = `${year}년 접근권한 요청서_${sequence}_${sanitizeFileName(record.name)}_${createdAt}`;
    const docFile = DriveApp.getFileById(ACCESS_TEMPLATE_ID).makeCopy(baseName, outputFolder);
    const outputDoc = DocumentApp.openById(docFile.getId());
    const outputBody = outputDoc.getBody();
    const pageTable = getFirstBodyTable(outputBody);
    if (!pageTable) throw new Error("접근권한 요청서 템플릿의 본문 표를 찾을 수 없습니다.");
    populateAccessRequestPage(pageTable, record, getAccessRequesterSignatureCandidate(record.requester), {});
    const hasUnreplaced = /\{\{[^}]+\}\}/.test(outputBody.getText());
    outputDoc.saveAndClose();
    if (hasUnreplaced) {
      trashFiles([docFile.getId()]);
      throw new Error("접근권한 요청서에 치환되지 않은 템플릿 태그가 남아 있습니다.");
    }

    ensureLogSheet(getSpreadsheet()).appendRow([
      Utilities.getUuid(), new Date(), new Date(), `${record.name} 접근권한`, "행별 개별", "완료", "Google Doc 생성",
      "", docFile.getId(), "", "", "", ""
    ]);
    SpreadsheetApp.flush();
    return { name: baseName, docUrl: docFile.getUrl(), rowNumber: rowNumber, year: String(year) };
  } finally {
    lock.releaseLock();
  }
}

function getAccessRequesterSignatureCandidate(requesterName) {
  const name = requesterName === ACCESS_PREVIOUS_REQUESTER_NAME ? ACCESS_PREVIOUS_REQUESTER_NAME : ACCESS_REQUESTER_NAME;
  const fileId = name === ACCESS_PREVIOUS_REQUESTER_NAME
    ? ACCESS_PREVIOUS_REQUESTER_SIGNATURE_FILE_ID
    : ACCESS_REQUESTER_SIGNATURE_FILE_ID;
  const file = DriveApp.getFileById(fileId);
  if (file.getMimeType().indexOf("image/") !== 0) throw new Error(`${name} 요청자 서명 파일이 이미지가 아닙니다.`);
  return signatureCandidate(file, { name: name }, {});
}

function refreshPrivacyConsentStatuses() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error("다른 개인정보동의서 작업이 진행 중입니다.");
  try {
    const resolved = resolvePrivacyConsentRecords(getSupportedArchiveYears(), { forceLegacyScan: true });
    writePrivacyConsentMissingSheet(resolved);
    const summary = privacyConsentResolutionSummary(resolved);
    getSpreadsheet().toast(
      `서명 확인 ${summary.signed}명 / 누락 ${summary.missing}명`,
      "개인정보동의서 서명 상태",
      8
    );
    return summary;
  } finally {
    lock.releaseLock();
  }
}

function generatePrivacyConsentArchive(year) {
  const targetYear = String(year || "").trim();
  if (!/^20\d{2}$/.test(targetYear)) throw new Error("지원하는 연도 형식(예: 2025, 2026, 2027)이 올바르지 않습니다.");

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error("다른 개인정보동의서 작업이 진행 중입니다.");
  const createdFileIds = [];
  try {
    const years = getSupportedArchiveYears();
    if (years.indexOf(targetYear) === -1) years.push(targetYear);
    const resolved = resolvePrivacyConsentRecords(years, { cacheKey: "privacy_archive" });
    writePrivacyConsentMissingSheet(resolved);
    const yearRecords = resolved.byYear[targetYear] || [];
    const signedRecords = yearRecords.filter(function (record) { return !!record.signatureMatch.candidate; });
    const missingCount = yearRecords.length - signedRecords.length;
    if (!yearRecords.length) throw new Error(`${targetYear}년 입사자가 재직자/퇴사자현황 시트에서 확인되지 않습니다.`);
    if (!signedRecords.length) {
      throw new Error(`${targetYear}년 서명이 확인된 입사자가 없습니다. 개인정보동의서 누락명단을 확인해 주세요.`);
    }

    const templateDoc = DocumentApp.openById(TEMPLATE_REGISTRATION_CONSENT_ID);
    const templateBody = templateDoc.getBody();
    assertPrivacyConsentArchiveTemplate(templateBody);

    const outputFolder = getPrivacyConsentArchiveFolder(targetYear);
    const createdAt = Utilities.formatDate(new Date(), TIME_ZONE, "yyyyMMdd_HHmmss");
    const baseName = `${targetYear}년 개인정보 수집·이용 동의서_통합_${createdAt}`;
    const docFile = DriveApp.getFileById(TEMPLATE_REGISTRATION_CONSENT_ID).makeCopy(baseName, outputFolder);
    createdFileIds.push(docFile.getId());
    const outputDoc = DocumentApp.openById(docFile.getId());
    const outputBody = outputDoc.getBody();
    outputBody.clear();
    outputBody.setMarginBottom(28);
    const signatureBlobCache = {};

    signedRecords.forEach(function (record, index) {
      appendPrivacyConsentTemplateBody(outputBody, templateBody);
      const signatureParagraph = populatePrivacyConsentPage(
        outputBody,
        record,
        record.signatureMatch.candidate,
        signatureBlobCache
      );
      // 별도 페이지 나누기 문단은 문서 끝에서 다음 장으로 밀리며 백지를 만든다.
      // 서명 문단 안에서 바로 나누면 다음 직원은 항상 새 페이지에서 시작한다.
      if (index < signedRecords.length - 1) signatureParagraph.appendPageBreak();
    });
    outputDoc.saveAndClose();

    validatePrivacyConsentArchive(docFile.getId(), signedRecords.length);
    const pdfFile = outputFolder.createFile(docFile.getAs(MimeType.PDF)).setName(baseName + ".pdf");
    createdFileIds.push(pdfFile.getId());
    ensureLogSheet(getSpreadsheet()).appendRow([
      Utilities.getUuid(), new Date(), new Date(), `개인정보동의서 ${targetYear}`, "연도별 통합", "완료", "PDF 생성",
      "", docFile.getId(), pdfFile.getId(), "", `서명 ${signedRecords.length}명 / 누락 ${missingCount}명`, ""
    ]);
    getSpreadsheet().toast(
      `${targetYear}년 서명 ${signedRecords.length}명 통합 완료 / 누락 ${missingCount}명`,
      "개인정보동의서",
      8
    );
    return {
      docUrl: docFile.getUrl(),
      pdfUrl: pdfFile.getUrl(),
      signedCount: signedRecords.length,
      missingCount: missingCount
    };
  } catch (error) {
    trashFiles(createdFileIds);
    throw error;
  } finally {
    lock.releaseLock();
  }
}

function resolvePrivacyConsentRecords(years, options) {
  options = options || {};
  const birthIndex = buildPrivacyEmployeeBirthIndex();

  const records = [];
  years.forEach(function (year) {
    buildPrivacyConsentRoster(String(year)).forEach(function (record) {
      const employeeBirth = birthIndex.byEmployee[employeeKey(record.name, record.dept)] || "";
      const nameBirths = birthIndex.byName[normalizePersonName(record.name)] || [];
      record.birthKey = record.birthKey || employeeBirth || (nameBirths.length === 1 ? nameBirths[0] : "");
      record.requestType = "접근권한 부여";
      record.reason = "입사";
      records.push(record);
    });
  });

  const deduped = deduplicatePrivacyConsentRoster(records);
  const nameCounts = {};
  deduped.forEach(function (record) {
    const nameKey = normalizePersonName(record.name);
    nameCounts[nameKey] = (nameCounts[nameKey] || 0) + 1;
  });
  const signatureIndex = buildAccessSignatureIndex(deduped, {
    forceLegacyScan: options.forceLegacyScan === true,
    cacheKey: options.cacheKey || "privacy_status"
  });
  const byYear = {};
  years.forEach(function (year) { byYear[String(year)] = []; });
  deduped.forEach(function (record) {
    record.signatureMatch = selectPrivacyConsentSignature(
      record,
      signatureIndex,
      (nameCounts[normalizePersonName(record.name)] || 0) > 1
    );
    byYear[record.year].push(record);
  });
  Object.keys(byYear).forEach(function (year) {
    byYear[year].sort(function (a, b) {
      if (a.dateParts.key !== b.dateParts.key) return a.dateParts.key.localeCompare(b.dateParts.key);
      return a.name.localeCompare(b.name, "ko");
    });
  });
  return { byYear: byYear, records: deduped };
}

function buildPrivacyEmployeeBirthIndex() {
  const entries = {};
  const allBirthsByName = {};
  const add = function (name, dept, birthValue, priority) {
    const nameKey = normalizePersonName(name);
    const deptKey = normalizeDepartment(dept);
    const birthKey = privacyBirthKey(birthValue);
    if (!nameKey || !birthKey) return;
    if (!allBirthsByName[nameKey]) allBirthsByName[nameKey] = [];
    if (allBirthsByName[nameKey].indexOf(birthKey) === -1) allBirthsByName[nameKey].push(birthKey);
    const key = nameKey + "|" + deptKey;
    if (!entries[key] || priority > entries[key].priority) {
      entries[key] = { birthKey: birthKey, priority: priority, ambiguous: false };
    } else if (priority === entries[key].priority && entries[key].birthKey !== birthKey) {
      entries[key].ambiguous = true;
    }
  };

  const master = getSpreadsheet();
  const signatureSheet = master.getSheetByName(ACCESS_SIGNATURE_SHEET);
  if (signatureSheet && signatureSheet.getLastRow() >= 2) {
    signatureSheet.getDataRange().getValues().slice(1).forEach(function (row) {
      add(row[1], row[2], row[3], 4);
    });
  }
  const onboarding = master.getSheetByName(ONBOARDING_SHEET);
  if (onboarding && onboarding.getLastRow() >= 2) {
    onboarding.getDataRange().getValues().slice(1).forEach(function (row) {
      add(row[1], row[2], row[4], 3);
    });
  }
  try {
    const registration = SpreadsheetApp.openById(REGISTRATION_SPREADSHEET_ID).getSheetByName(REGISTRATION_SHEET);
    if (registration && registration.getLastRow() >= 2) {
      registration.getDataRange().getValues().slice(1).forEach(function (row) {
        add(row[2], row[3], row[5], 3);
      });
    }
  } catch (error) {
    Logger.log("개인정보동의서 생년월일 인사응답 조회 실패: " + error);
  }
  buildPrivacyConsentRoster("").forEach(function (record) {
    add(record.name, record.dept, record.birthKey, 2);
  });
  const accessSpreadsheet = SpreadsheetApp.openById(ACCESS_SPREADSHEET_ID);
  accessSpreadsheet.getSheets().forEach(function (sheet) {
    if (!/^\d{4}$/.test(sheet.getName()) || sheet.getLastRow() < 2) return;
    sheet.getRange(2, 1, sheet.getLastRow() - 1, 11).getValues().forEach(function (row) {
      const birthValue = privacyBirthKey(row[10]) ? row[10] : row[9];
      add(row[1], row[7], birthValue, 1);
    });
  });

  const byEmployee = {};
  const byName = {};
  const homonymNames = {};
  Object.keys(allBirthsByName).forEach(function (nameKey) {
    byName[nameKey] = allBirthsByName[nameKey].slice();
    if (byName[nameKey].length > 1) homonymNames[nameKey] = true;
  });
  Object.keys(entries).forEach(function (key) {
    const entry = entries[key];
    const nameKey = key.split("|")[0];
    if (entry.ambiguous) {
      homonymNames[nameKey] = true;
      return;
    }
    byEmployee[key] = entry.birthKey;
  });
  return { byEmployee: byEmployee, byName: byName, homonymNames: homonymNames };
}

function privacyBirthKey(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, TIME_ZONE, "yyMMdd");
  }
  const text = String(value || "").trim();
  if (!text) return "";
  // 휴대폰 번호(010/011/016/017/018/019)가 생년월일로 오인식되는 것을 차단
  const digitsOnly = text.replace(/[^0-9]/g, "");
  if (/^01[016789]\d{7,8}$/.test(digitsOnly)) return "";

  // 1) 주민등록번호(YYMMDD-XXXXXXX)가 중간의 19/20 숫자로 인해 YYYY 날짜로 오파싱되지 않도록 우선 처리
  const rrnMatch = text.match(/^(\d{6})[-\s]\d{7}$/);
  if (rrnMatch && isPlausibleBirthKey(rrnMatch[1])) return rrnMatch[1];

  // 2) 4자리 연도 날짜(YYYY-MM-DD / YYYY. M. D. / YYYY년 M월 D일 / YYYYMMDD)
  const fullDate = text.match(/^(?:19|20)(\d{2})[-./\s년]+(\d{1,2})[-./\s월]+(\d{1,2})[\s.일]*$/);
  if (fullDate) {
    const candidate = fullDate[1] + ("0" + fullDate[2]).slice(-2) + ("0" + fullDate[3]).slice(-2);
    return isPlausibleBirthKey(candidate) ? candidate : "";
  }
  const compactFullDate = text.match(/^(?:19|20)(\d{2})(\d{2})(\d{2})$/);
  if (compactFullDate) {
    const candidate = compactFullDate[1] + compactFullDate[2] + compactFullDate[3];
    return isPlausibleBirthKey(candidate) ? candidate : "";
  }

  // 3) Google Sheets 숫자 자동변환으로 앞자리 0이 잘린 2000년대생(3~5자리 정수) 복원
  if (/^\d{3,5}(?:\.0+)?$/.test(text)) {
    const padded = ("000000" + text.split(".")[0]).slice(-6);
    return isPlausibleBirthKey(padded) ? padded : "";
  }
  const candidate = digitsOnly.slice(0, 6);
  return isPlausibleBirthKey(candidate) ? candidate : "";
}

function isPlausibleBirthKey(value) {
  if (!/^\d{6}$/.test(String(value || ""))) return false;
  const month = Number(String(value).slice(2, 4));
  const day = Number(String(value).slice(4, 6));
  return month >= 1 && month <= 12 && day >= 1 && day <= 31;
}

function buildPrivacyConsentRoster(year) {
  const spreadsheet = getSpreadsheet();
  const result = [];
  [
    { sheetName: "재직자현황", employmentStatus: "재직자" },
    { sheetName: "퇴사자현황", employmentStatus: "퇴사자" }
  ].forEach(function (source) {
    const sheet = spreadsheet.getSheetByName(source.sheetName);
    if (!sheet || sheet.getLastRow() < 2) return;
    readPrivacyRosterSheet(sheet, source.employmentStatus).forEach(function (record) {
      if (!year || record.year === year) result.push(record);
    });
  });
  return result;
}

function readPrivacyRosterSheet(sheet, employmentStatus) {
  const values = sheet.getDataRange().getValues();
  const maxHeaderRows = Math.min(values.length, 10);
  let headerRowIndex = -1;
  let headers = [];
  for (let rowIndex = 0; rowIndex < maxHeaderRows; rowIndex++) {
    const candidate = values[rowIndex].map(privacyRosterHeaderKey);
    if (candidate.indexOf("이름") !== -1 && candidate.indexOf("입사일") !== -1) {
      headerRowIndex = rowIndex;
      headers = candidate;
      break;
    }
  }
  if (headerRowIndex === -1) throw new Error(`${sheet.getName()} 시트에서 이름/입사일 헤더를 찾을 수 없습니다.`);

  const nameIndex = privacyRosterColumnIndex(headers, ["이름", "성명"]);
  const hireDateIndex = privacyRosterColumnIndex(headers, ["입사일", "입사일자"]);
  const resignDateIndex = privacyRosterColumnIndex(headers, ["퇴사일", "퇴사일자", "사직일"]);
  const deptIndex = privacyRosterColumnIndex(headers, ["부서", "소속"]);
  const dept2Index = privacyRosterColumnIndex(headers, ["부서2", "소속2"]);
  const jobIndex = privacyRosterColumnIndex(headers, ["직종", "직위"]);
  const phoneIndex = privacyRosterColumnIndex(headers, ["휴대폰", "연락처", "전화번호"]);
  const birthIndex = privacyRosterColumnIndex(headers, ["생년월일", "주민등록번호", "주민번호"]);
  const result = [];

  for (let rowIndex = headerRowIndex + 1; rowIndex < values.length; rowIndex++) {
    const row = values[rowIndex];
    const name = nameIndex >= 0 ? String(row[nameIndex] || "").trim() : "";
    if (!name) continue;
    const dateParts = accessDateParts(row[hireDateIndex]);
    if (!dateParts) continue;
    const department = deptIndex >= 0 && String(row[deptIndex] || "").trim()
      ? String(row[deptIndex]).trim()
      : (dept2Index >= 0 ? String(row[dept2Index] || "").trim() : "");
    result.push({
      year: dateParts.year,
      name: name,
      dept: department,
      job: jobIndex >= 0 ? String(row[jobIndex] || "").trim() : "",
      phone: phoneIndex >= 0 ? String(row[phoneIndex] || "").trim() : "",
      birthKey: birthIndex >= 0 ? privacyBirthKey(row[birthIndex]) : "",
      dateParts: dateParts,
      hireDate: privacyDateFromParts(dateParts),
      hireIso: dateParts.year + "-" + ("0" + dateParts.month).slice(-2) + "-" + ("0" + dateParts.day).slice(-2),
      resignIso: resignDateIndex >= 0 ? formatIsoDate(row[resignDateIndex]) : "",
      employmentStatus: employmentStatus,
      sourceSheet: sheet.getName(),
      sourceRow: rowIndex + 1
    });
  }
  return result;
}

function privacyRosterHeaderKey(value) {
  return String(value || "").replace(/[\s()]/g, "").trim();
}

function privacyRosterColumnIndex(headers, aliases) {
  for (let index = 0; index < headers.length; index++) {
    if (aliases.indexOf(headers[index]) !== -1) return index;
  }
  return -1;
}

function privacyDateFromParts(parts) {
  return new Date(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
}

function deduplicatePrivacyConsentRoster(records) {
  const result = [];
  const indexByKey = {};
  records.forEach(function (record) {
    const identity = normalizePersonName(record.name) + "|" + (record.birthKey || normalizeDepartment(record.dept));
    const key = identity + "|" + record.dateParts.key;
    if (indexByKey[key] === undefined) {
      indexByKey[key] = result.length;
      result.push(record);
      return;
    }
    const existing = result[indexByKey[key]];
    if (existing.employmentStatus.indexOf(record.employmentStatus) === -1) {
      existing.employmentStatus += "/" + record.employmentStatus;
    }
    if (!existing.dept && record.dept) existing.dept = record.dept;
    if (!existing.job && record.job) existing.job = record.job;
    if (!existing.birthKey && record.birthKey) existing.birthKey = record.birthKey;
  });
  return result;
}

function selectPrivacyConsentSignature(record, candidates, sameNameNeedsBirth) {
  const name = normalizePersonName(record.name);
  const dept = normalizeDepartment(record.dept);
  const nameMatches = candidates.filter(function (candidate) {
    return normalizePersonName(candidate.name) === name || candidate.normalizedTitle.indexOf(name) !== -1;
  });
  if (!nameMatches.length) return { status: "없음", reason: "서명 파일 없음", candidate: null };

  const distinctCandidateBirths = uniqueValues(nameMatches.map(function (c) { return c.birthKey; }).filter(Boolean));
  const needsBirth = Boolean(sameNameNeedsBirth) || distinctCandidateBirths.length > 1;

  if (needsBirth && !record.birthKey) {
    return { status: "직원정보불일치", reason: "동명이인 확인용 생년월일 없음", candidate: null };
  }
  if (needsBirth) {
    const exactBirth = nameMatches.filter(function (candidate) { return candidate.birthKey === record.birthKey; });
    if (!exactBirth.length) {
      return { status: "직원정보불일치", reason: "동명이인 생년월일과 일치하는 서명 없음", candidate: null };
    }
    exactBirth.sort(function (a, b) {
      const aDept = a.dept && normalizeDepartment(a.dept) === dept ? 1 : 0;
      const bDept = b.dept && normalizeDepartment(b.dept) === dept ? 1 : 0;
      if (aDept !== bDept) return bDept - aDept;
      return b.modified - a.modified;
    });
    return { status: "있음", reason: "", candidate: exactBirth[0] };
  }

  let valid = nameMatches;
  if (record.birthKey) {
    const hasOtherBirthCandidate = nameMatches.some(function (c) { return c.birthKey && c.birthKey !== record.birthKey; });
    valid = nameMatches.filter(function (candidate) {
      return hasOtherBirthCandidate ? candidate.birthKey === record.birthKey : (!candidate.birthKey || candidate.birthKey === record.birthKey);
    });
    if (!valid.length) {
      return { status: "직원정보불일치", reason: "생년월일과 일치하는 서명 없음", candidate: null };
    }
  }
  valid.sort(function (a, b) {
    const aBirth = record.birthKey && a.birthKey === record.birthKey ? 1 : 0;
    const bBirth = record.birthKey && b.birthKey === record.birthKey ? 1 : 0;
    if (aBirth !== bBirth) return bBirth - aBirth;
    const aDept = a.dept && normalizeDepartment(a.dept) === dept ? 1 : 0;
    const bDept = b.dept && normalizeDepartment(b.dept) === dept ? 1 : 0;
    if (aDept !== bDept) return bDept - aDept;
    return b.modified - a.modified;
  });
  return { status: "있음", reason: "", candidate: valid[0] };
}

function privacyConsentResolutionSummary(resolved) {
  return resolved.records.reduce(function (summary, record) {
    if (record.signatureMatch && record.signatureMatch.candidate) summary.signed += 1;
    else summary.missing += 1;
    return summary;
  }, { signed: 0, missing: 0 });
}

function ensurePrivacyConsentMissingSheet(spreadsheet) {
  const headers = ["연도", "이름", "부서", "입사일", "누락 사유", "후속조치", "서명 등록 링크", "최근 확인"];
  const sheet = ensureSheet(spreadsheet, PRIVACY_CONSENT_MISSING_SHEET, headers);
  sheet.getRange(1, 1, 1, headers.length).setValues([headers])
    .setBackground("#991B1B").setFontColor("#FFFFFF").setFontWeight("bold");
  sheet.setFrozenRows(1);
  sheet.setTabColor("#DC2626");
  [70, 100, 130, 100, 240, 330, 360, 150].forEach(function (width, index) {
    sheet.setColumnWidth(index + 1, width);
  });
  return sheet;
}

function writePrivacyConsentMissingSheet(resolved) {
  const sheet = ensurePrivacyConsentMissingSheet(getSpreadsheet());
  if (sheet.getMaxRows() > 1) {
    sheet.getRange(2, 1, sheet.getMaxRows() - 1, 8).clearContent().clearFormat();
  }
  const checkedAt = new Date();
  const rows = resolved.records.filter(function (record) {
    return !record.signatureMatch || !record.signatureMatch.candidate;
  }).sort(function (a, b) {
    if (a.year !== b.year) return a.year.localeCompare(b.year);
    if (a.dateParts.key !== b.dateParts.key) return a.dateParts.key.localeCompare(b.dateParts.key);
    return a.name.localeCompare(b.name, "ko");
  }).map(function (record) {
    return [
      record.year,
      record.name,
      record.dept,
      record.hireDate,
      record.signatureMatch ? record.signatureMatch.reason : "서명 확인 실패",
      "서명 등록 후 '서명 누락명단 갱신'을 실행하고 해당 연도 통합문서를 다시 생성",
      PRIVACY_SIGNATURE_URL,
      checkedAt
    ];
  });
  if (rows.length) {
    if (sheet.getMaxRows() < rows.length + 1) sheet.insertRowsAfter(sheet.getMaxRows(), rows.length + 1 - sheet.getMaxRows());
    const range = sheet.getRange(2, 1, rows.length, 8);
    range.setValues(rows).setBackground("#FEF2F2").setVerticalAlignment("middle").setWrap(true);
    sheet.getRange(2, 4, rows.length, 1).setNumberFormat("yyyy. m. d.");
    sheet.getRange(2, 8, rows.length, 1).setNumberFormat("yyyy. m. d. hh:mm");
  }
  ensurePrivacyConsentMissingSheet(getSpreadsheet());
}

function assertPrivacyConsentArchiveTemplate(body) {
  const text = body.getText();
  ["{{이름}}", "{{날짜}}", "{{서명}}"].forEach(function (tag) {
    if (text.indexOf(tag) === -1 && !(tag === "{{이름}}" && text.indexOf("{{ 이름 }}") !== -1)) {
      throw new Error(`개인정보동의서 템플릿에서 ${tag} 태그를 찾을 수 없습니다.`);
    }
  });
  const consentCount = (text.match(/□동의함 □동의하지 않음/g) || []).length;
  if (consentCount !== 3) throw new Error(`개인정보동의서 템플릿의 동의 항목이 3개가 아닙니다. 현재 ${consentCount}개입니다.`);
}

function appendPrivacyConsentTemplateBody(outputBody, templateBody) {
  for (let index = 0; index < templateBody.getNumChildren(); index++) {
    const child = templateBody.getChild(index);
    const type = child.getType();
    if (type === DocumentApp.ElementType.PARAGRAPH) {
      outputBody.appendParagraph(child.copy().asParagraph());
    } else if (type === DocumentApp.ElementType.TABLE) {
      outputBody.appendTable(child.copy().asTable());
    } else if (type === DocumentApp.ElementType.LIST_ITEM) {
      outputBody.appendListItem(child.copy().asListItem());
    } else {
      throw new Error(`개인정보동의서 템플릿의 지원하지 않는 본문 요소입니다: ${type}`);
    }
  }
}

function populatePrivacyConsentPage(body, record, signatureCandidate, signatureBlobCache) {
  replaceTextWithNearbyStyle(body, "{{날짜}}", `${record.dateParts.year}. ${("0" + record.dateParts.month).slice(-2)}. ${("0" + record.dateParts.day).slice(-2)}.`);
  replaceTextWithNearbyStyle(body, "{{이름}}", record.name);
  replaceTextWithNearbyStyle(body, "{{ 이름 }}", record.name);
  body.replaceText(escapeRegExp("□동의함 □동의하지 않음"), "■동의함 □동의하지 않음");

  const signatureLocation = body.findText(escapeRegExp("{{서명}}"));
  if (!signatureLocation) throw new Error(`${record.name}님의 서명 위치를 템플릿에서 찾을 수 없습니다.`);
  const textElement = signatureLocation.getElement().asText();
  textElement.deleteText(signatureLocation.getStartOffset(), signatureLocation.getEndOffsetInclusive());
  const signatureBlob = signatureBlobCache[signatureCandidate.id] ||
    (signatureCandidate.file || DriveApp.getFileById(signatureCandidate.id)).getBlob();
  signatureBlobCache[signatureCandidate.id] = signatureBlob;
  const signatureParagraph = textElement.getParent().asParagraph();
  signatureParagraph.setSpacingBefore(0).setSpacingAfter(0).setLineSpacing(1);
  signatureParagraph.appendInlineImage(signatureBlob).setWidth(80).setHeight(40);
  return signatureParagraph;
}

function validatePrivacyConsentArchive(documentId, employeeCount) {
  const body = DocumentApp.openById(documentId).getBody();
  const text = body.getText();
  if (/\{\{\s*(이름|날짜|서명)\s*\}\}/.test(text)) throw new Error("통합 개인정보동의서에 미치환 태그가 남아 있습니다.");
  const checkedCount = (text.match(/■동의함 □동의하지 않음/g) || []).length;
  if (checkedCount !== employeeCount * 3) {
    throw new Error(`통합 개인정보동의서 동의 체크 수가 올바르지 않습니다. 예상 ${employeeCount * 3}개 / 실제 ${checkedCount}개`);
  }
  const pageBreakCount = countDocumentElements(body, DocumentApp.ElementType.PAGE_BREAK);
  if (pageBreakCount !== Math.max(0, employeeCount - 1)) {
    throw new Error(`통합 개인정보동의서 페이지 구분 수가 올바르지 않습니다. 예상 ${Math.max(0, employeeCount - 1)}개 / 실제 ${pageBreakCount}개`);
  }
}

function countDocumentElements(element, elementType) {
  let count = element.getType && element.getType() === elementType ? 1 : 0;
  if (!element.getNumChildren) return count;
  for (let index = 0; index < element.getNumChildren(); index++) {
    count += countDocumentElements(element.getChild(index), elementType);
  }
  return count;
}

function getPrivacyConsentArchiveFolder(year) {
  const root = DriveApp.getFolderById(DRIVE_ROOT_FOLDER_ID);
  const documents = getOrCreateFolder(root, "02_서류보관");
  const consent = getOrCreateFolder(documents, "개인정보 수집·이용 동의서");
  return getOrCreateFolder(consent, String(year) + "년");
}

function getAccessArchiveFolder(year) {
  const root = DriveApp.getFolderById(DRIVE_ROOT_FOLDER_ID);
  const documents = getOrCreateFolder(root, "02_서류보관");
  const access = getOrCreateFolder(documents, "접근권한 요청서");
  return getOrCreateFolder(access, year + "년");
}

function getAccessIndividualFolder(year) {
  return getOrCreateFolder(getAccessArchiveFolder(year), "개별 GDoc");
}

function getFirstBodyTable(body) {
  for (let i = 0; i < body.getNumChildren(); i++) {
    const child = body.getChild(i);
    if (child.getType() === DocumentApp.ElementType.TABLE) return child.asTable();
  }
  return null;
}

function populateAccessRequestPage(pageTable, record, signatureCandidate, signatureBlobCache) {
  const detailsTable = findAccessDetailsTable(pageTable);
  if (!detailsTable) throw new Error(`${record.name} 요청서의 상세 표를 찾을 수 없습니다.`);

  const valueRow = detailsTable.getRow(1);
  valueRow.getCell(0).setText(record.name);
  valueRow.getCell(3).setText(record.job);
  valueRow.getCell(4).setText(record.dept);

  const accessCell = valueRow.getCell(1);
  ["부여", "변경", "말소"].forEach(function (label) {
    accessCell.replaceText(`□ 접근권한 ${label}`, record.requestType.indexOf(label) !== -1 ? `■ 접근권한 ${label}` : `□ 접근권한 ${label}`);
  });
  const reasonCell = valueRow.getCell(2);
  ["입사", "부서변경", "퇴사"].forEach(function (label) {
    reasonCell.replaceText(`□ ${label}`, record.reason.indexOf(label) !== -1 ? `■ ${label}` : `□ ${label}`);
  });

  const effectiveDateText = formatAccessDate(record.date);
  const effectiveDateParagraph = findParagraphContaining(pageTable, "상기직원은");
  if (effectiveDateParagraph) {
    effectiveDateParagraph.replaceText("20\\s*년\\s*월\\s*일", effectiveDateText);
  }
  const requestDateText = formatAccessDate(record.requestDate || record.date);
  const requestDateParagraph = findParagraphMatching(pageTable, /^\s*20\s*년\s*월\s*일\s*$/);
  if (requestDateParagraph) {
    requestDateParagraph.replaceText("20\\s*년\\s*월\\s*일", requestDateText);
  }
  const accessRule = record.accessRule || { matched: false };
  const accessReplacements = {
    "{{대상}}": accessRule.target || "",
    "{{목적}}": accessRule.purpose || "",
    "{{작성권한}}": accessRule.create || "",
    "{{수정권한}}": accessRule.edit || "",
    "{{열람권한}}": accessRule.read || "",
    "{{출력권한}}": accessRule.print || "",
    "{{출력조건}}": accessRule.printCondition || ""
  };
  Object.keys(accessReplacements).forEach(function (tag) {
    pageTable.replaceText(escapeRegExp(tag), accessReplacements[tag]);
  });
  const requester = findParagraphContaining(pageTable, "요청자");
  if (requester) {
    requester.clear();
    requester.appendText(`요청자 : ${record.requester || ACCESS_REQUESTER_NAME}  `);
    if (signatureCandidate) {
      const signatureBlob = signatureBlobCache[signatureCandidate.id] ||
        (signatureCandidate.file || DriveApp.getFileById(signatureCandidate.id)).getBlob();
      signatureBlobCache[signatureCandidate.id] = signatureBlob;
      requester.appendInlineImage(signatureBlob).setWidth(100).setHeight(60);
    }
    requester.appendText("  (인)");
  }
}

function findAccessDetailsTable(element) {
  if (element.getType && element.getType() === DocumentApp.ElementType.TABLE) {
    const table = element.asTable();
    if (table.getNumRows() >= 2 && table.getRow(0).getNumCells() === 5 && table.getRow(0).getText().indexOf("직원 명") !== -1) {
      return table;
    }
  }
  if (!element.getNumChildren) return null;
  for (let i = 0; i < element.getNumChildren(); i++) {
    const found = findAccessDetailsTable(element.getChild(i));
    if (found) return found;
  }
  return null;
}

function findParagraphContaining(element, text) {
  if (element.getType && element.getType() === DocumentApp.ElementType.PARAGRAPH) {
    const paragraph = element.asParagraph();
    if (paragraph.getText().indexOf(text) !== -1) return paragraph;
  }
  if (!element.getNumChildren) return null;
  for (let i = 0; i < element.getNumChildren(); i++) {
    const found = findParagraphContaining(element.getChild(i), text);
    if (found) return found;
  }
  return null;
}

function findParagraphMatching(element, pattern) {
  if (element.getType && element.getType() === DocumentApp.ElementType.PARAGRAPH) {
    const paragraph = element.asParagraph();
    if (pattern.test(paragraph.getText())) return paragraph;
  }
  if (!element.getNumChildren) return null;
  for (let i = 0; i < element.getNumChildren(); i++) {
    const found = findParagraphMatching(element.getChild(i), pattern);
    if (found) return found;
  }
  return null;
}

function formatAccessDate(value) {
  const match = String(value || "").match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
  return match ? `${match[1]}년 ${Number(match[2])}월 ${Number(match[3])}일` : String(value || "").trim();
}

function assertHttpSuccess(response, serviceName) {
  const code = response.getResponseCode();
  if (code < 200 || code >= 300) throw new Error(`${serviceName} HTTP ${code}: ${response.getContentText()}`);
}

function withRetry(operation, attempts) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return operation();
    } catch (error) {
      lastError = error;
      if (attempt < attempts) Utilities.sleep(500 * attempt);
    }
  }
  throw lastError;
}

function getStorageFolders(isOffboarding, referenceDate) {
  const root = DriveApp.getFolderById(DRIVE_ROOT_FOLDER_ID);
  const folderDate = referenceDate instanceof Date && !isNaN(referenceDate.getTime()) ? referenceDate : new Date();
  const year = Utilities.formatDate(folderDate, TIME_ZONE, "yyyy") + "년";
  return {
    signature: getOrCreateFolder(getOrCreateFolder(root, "01_서명보관"), year),
    pdf: getOrCreateFolder(getOrCreateFolder(getOrCreateFolder(root, "02_서류보관"), year), isOffboarding ? "02_퇴사자서류" : "01_입사자서류"),
    original: getOrCreateFolder(getOrCreateFolder(root, "03_원본서류"), year)
  };
}

function getOrCreateFolder(parent, name) {
  const folders = parent.getFoldersByName(name);
  return folders.hasNext() ? folders.next() : parent.createFolder(name);
}

function startProcessingLog(jobId, startedAt, name, type) {
  const sheet = ensureLogSheet(getSpreadsheet());
  sheet.appendRow([jobId, startedAt, "", name, type, "처리중", "서명 저장", "", "", "", "", "", ""]);
  return sheet.getLastRow();
}

function updateProcessingLog(row, stage, ids) {
  const sheet = ensureLogSheet(getSpreadsheet());
  sheet.getRange(row, 7).setValue(stage);
  if (ids.signatureId) sheet.getRange(row, 8).setValue(ids.signatureId);
  if (ids.doc1Id) sheet.getRange(row, 9, 1, 4).setValues([[ids.doc1Id, ids.pdf1Id, ids.doc2Id, ids.pdf2Id]]);
}

function finishProcessingLog(row, status, message) {
  const sheet = ensureLogSheet(getSpreadsheet());
  sheet.getRange(row, 3).setValue(new Date());
  sheet.getRange(row, 6, 1, 2).setValues([[status, "완료"]]);
  sheet.getRange(row, 13).setValue(message || "");
}

function ensureLogSheet(ss) {
  return ensureSheet(ss, LOG_SHEET, [
    "작업ID", "시작시각", "완료시각", "이름", "구분", "상태", "단계", "서명ID", "원본문서1ID", "PDF1ID", "원본문서2ID", "PDF2ID", "오류"
  ]);
}

function ensureSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet.setFrozenRows(1);
  return sheet;
}

function trashFiles(fileIds) {
  fileIds.forEach(function (id) {
    try { DriveApp.getFileById(id).setTrashed(true); } catch (ignored) { Logger.log(ignored); }
  });
}

function loadConfig() {
  const sheet = getSpreadsheet().getSheetByName(CONFIG_SHEET);
  const config = {};
  if (!sheet || sheet.getLastRow() === 0) return config;
  const rows = sheet.getDataRange().getValues();
  const start = String(rows[0][0]).trim() === "설정 항목" ? 1 : 0;
  for (let i = start; i < rows.length; i++) {
    const key = String(rows[i][0] || "").trim();
    if (key) config[key] = String(rows[i][1] || "").trim();
  }
  return config;
}

function getSpreadsheet() {
  return SpreadsheetApp.openById(SPREADSHEET_ID);
}

function requireFields(data, fields) {
  const missing = fields.filter(function (field) { return !String(data[field] || "").trim(); });
  if (missing.length) throw new Error("필수 항목이 없습니다: " + missing.join(", "));
}

function jsonResponse(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function errorResponse(error) {
  Logger.log(error.stack || error);
  return jsonResponse({ result: "error", message: error.message || String(error) });
}

function signatureFileName(name, birth, timestamp) {
  const normalizedBirth = privacyBirthKey(birth) || sanitizeFileName(birth);
  let suffix = "";
  if (timestamp instanceof Date && !isNaN(timestamp.getTime())) {
    suffix = "_" + (typeof Utilities !== "undefined"
      ? Utilities.formatDate(timestamp, TIME_ZONE, "yyyyMMdd_HHmmss")
      : timestamp.toISOString().replace(/[^0-9]/g, "").slice(0, 14));
  }
  return `[서명] ${sanitizeFileName(name)}_${normalizedBirth}${suffix}.png`;
}

function sanitizeFileName(value) {
  return String(value || "").replace(/[\\/:*?"<>|]/g, "_").trim();
}

function driveContentUrl(id) {
  return "https://drive.google.com/uc?id=" + id;
}

function extractDriveFileId(value) {
  const match = String(value || "").match(/(?:id=|\/d\/)([-\w]{20,})/);
  return match ? match[1] : "";
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeDate(value) {
  if (value instanceof Date) return Utilities.formatDate(value, TIME_ZONE, "yyyy-MM-dd");
  return String(value || "").trim();
}

function formatInputDate(value) {
  if (!value) return "";
  const parts = String(value).split("-");
  return parts.length === 3 ? `${parts[0]}. ${parts[1]}. ${parts[2]}.` : String(value);
}

function getJoinDate(name, phone, birth) {
  const targetBirth = privacyBirthKey(birth);
  const targetPhone = phone || findPhoneByNameAndBirth(name, targetBirth || birth);
  try {
    const sheet = getSpreadsheet().getSheetByName("재직자현황");
    if (!sheet || sheet.getLastRow() < 2) return "";
    const targetName = normalizePersonName(name);
    const cleanPhone = function (value) { return String(value || "").replace(/[^0-9]/g, ""); };
    const cleanTargetPhone = cleanPhone(targetPhone);
    const matches = readPrivacyRosterSheet(sheet, "재직자").filter(function (record) {
      return normalizePersonName(record.name) === targetName;
    });
    if (!matches.length) return "";
    if (targetBirth) {
      const byBirth = matches.filter(function (r) { return r.birthKey && r.birthKey === targetBirth; });
      if (byBirth.length === 1) return formatJoinDateValue(byBirth[0].hireDate);
    }
    if (cleanTargetPhone) {
      const byPhone = matches.filter(function (r) { return cleanPhone(r.phone) === cleanTargetPhone; });
      if (byPhone.length >= 1) return formatJoinDateValue(byPhone[0].hireDate);
    }
    return matches.length === 1 ? formatJoinDateValue(matches[0].hireDate) : "";
  } catch (error) {
    Logger.log("입사일 조회 실패: " + error);
    return "";
  }
}

function findPhoneByNameAndBirth(name, birth) {
  const sheet = getSpreadsheet().getSheetByName(ONBOARDING_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return "";
  const targetName = normalizePersonName(name);
  const targetBirth = privacyBirthKey(birth);
  const rows = sheet.getDataRange().getDisplayValues();
  for (let i = 1; i < rows.length; i++) {
    if (normalizePersonName(rows[i][1]) !== targetName) continue;
    if (targetBirth ? privacyBirthKey(rows[i][4]) === targetBirth : normalizeDate(rows[i][4]) === String(birth).trim()) {
      return String(rows[i][5] || "").trim();
    }
  }
  return "";
}

function formatJoinDateValue(value) {
  if (value instanceof Date) return Utilities.formatDate(value, TIME_ZONE, "yyyy. MM. dd.");
  return formatInputDate(value);
}

function loadOjtDataFromSheet() {
  let ss;
  try { ss = SpreadsheetApp.openById(OJT_SPREADSHEET_ID); }
  catch (ignored) { ss = getSpreadsheet(); }

  const result = { contacts: [], floors: [], tools: [], welfare: [] };
  const combined = ss.getSheetByName("OJT");
  if (combined) {
    const rows = combined.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (row[0] || row[1]) result.floors.push({ floor: String(row[0] || "").trim(), title: String(row[1] || "").trim(), desc: String(row[2] || "").trim() });
      if (row[3]) result.tools.push({ name: String(row[3]).trim(), category: String(row[4] || "").trim(), url: String(row[5] || "").trim(), badge: String(row[6] || "").trim(), icon: String(row[7] || "ph-desktop").trim() });
      if (row[8]) result.welfare.push({ title: String(row[8]).trim(), desc: String(row[9] || "").trim(), icon: String(row[10] || "ph-gift").trim(), color: String(row[11] || "blue").trim() });
      if (row[12] || row[14]) result.contacts.push({ dept: String(row[12] || "").trim(), name: String(row[13] || "").trim(), ext: String(row[14] || "").trim(), role: String(row[12] || "").trim() });
    }
    return result;
  }

  loadOjtTab(ss, "OJT_내선", result.contacts, function (row) { return { dept: String(row[0] || ""), name: String(row[1] || ""), ext: String(row[2] || ""), role: String(row[3] || "") }; });
  loadOjtTab(ss, "OJT_층별", result.floors, function (row) { return { floor: String(row[0] || ""), title: String(row[1] || ""), desc: String(row[2] || "") }; });
  loadOjtTab(ss, "OJT_협업도구", result.tools, function (row) { return { name: String(row[0] || ""), category: String(row[1] || ""), url: String(row[2] || ""), badge: String(row[3] || ""), icon: String(row[4] || "ph-desktop") }; });
  loadOjtTab(ss, "OJT_복리후생", result.welfare, function (row) { return { title: String(row[0] || ""), desc: String(row[1] || ""), icon: String(row[2] || "ph-gift"), color: String(row[3] || "blue") }; });
  return result;
}

function loadOjtTab(ss, sheetName, target, mapper) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return;
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] || rows[i][1]) target.push(mapper(rows[i]));
  }
}

/* ================= 심사팀 월별 입·퇴사 서류 자동 발급 ================= */

function ensureConfigKey(sheet, key, defaultValue, description) {
  const rows = sheet.getDataRange().getDisplayValues();
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0] || "").trim() === key) return;
  }
  sheet.appendRow([key, defaultValue, description || ""]);
}

function removeConfigKeys(sheet, keys) {
  if (!sheet || sheet.getLastRow() < 2) return;
  const rows = sheet.getDataRange().getDisplayValues();
  for (let i = rows.length - 1; i >= 1; i--) {
    if (keys.indexOf(String(rows[i][0] || "").trim()) !== -1) {
      sheet.deleteRow(i + 1);
    }
  }
}

function safeEqual(a, b) {
  const strA = String(a || "");
  const strB = String(b || "");
  const len = Math.max(strA.length, strB.length);
  let diff = strA.length ^ strB.length;
  for (let i = 0; i < len; i++) {
    diff |= (strA.charCodeAt(i) || 0) ^ (strB.charCodeAt(i) || 0);
  }
  return diff === 0;
}

function assertReviewPin(pin, channel) {
  const config = loadConfig();
  const expected = String(config.REVIEW_PIN || "").trim();
  if (!expected) {
    throw new Error("심사팀 접속 PIN이 설정되지 않았습니다. 관리자에게 '심사팀 전용 폴더·시트 초기 세팅' 실행을 요청해 주세요.");
  }
  const bucket = "REVIEW_PIN_FAILS_" + (channel === "sheet" ? "SHEET" : "WEB");
  const cache = typeof CacheService !== "undefined" ? CacheService.getScriptCache() : null;
  const failCount = cache ? Number(cache.get(bucket) || 0) : 0;
  if (failCount >= REVIEW_PIN_MAX_FAILS) {
    throw new Error("PIN을 5회 연속 잘못 입력해 1분간 잠겼습니다. 잠시 후 다시 시도해 주세요.");
  }
  if (!safeEqual(String(pin || "").trim(), expected)) {
    if (cache) cache.put(bucket, String(failCount + 1), REVIEW_PIN_LOCK_SECONDS);
    throw new Error("접속 PIN이 올바르지 않습니다.");
  }
  if (cache && failCount > 0) cache.remove(bucket);
}

function setupReviewTeamWorkspace() {
  const workspace = getOrCreateReviewWorkspace();
  ensureReviewSheetLayout(workspace.sheet);
  const configSheet = getSpreadsheet().getSheetByName(CONFIG_SHEET);
  let pin = String(loadConfig().REVIEW_PIN || "").trim();
  if (!pin && configSheet) {
    pin = Utilities.getUuid().replace(/-/g, "").slice(0, 8).toUpperCase();
    const rows = configSheet.getDataRange().getDisplayValues();
    let updated = false;
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][0] || "").trim() === "REVIEW_PIN") {
        configSheet.getRange(i + 1, 2).setValue(pin);
        updated = true;
        break;
      }
    }
    if (!updated) configSheet.appendRow(["REVIEW_PIN", pin, "심사팀 서류발급 웹/시트 접속 PIN (필수 설정)"]);
  }

  try {
    SpreadsheetApp.getUi().alert(
      "심사팀 전용 세팅 완료",
      "전용 폴더: " + workspace.folder.getUrl() +
      "\n전용 시트: " + workspace.spreadsheet.getUrl() +
      "\n공유 대상: " + REVIEW_SHARE_EMAIL +
      "\n접속 PIN: " + (pin || "(솔라피&슬랙 설정 시트 확인)"),
      SpreadsheetApp.getUi().ButtonSet.OK
    );
  } catch (ignored) {}
  return { folderUrl: workspace.folder.getUrl(), sheetUrl: workspace.spreadsheet.getUrl(), pin: pin };
}

function getReviewWorkspaceIfExists() {
  const props = PropertiesService.getScriptProperties();
  const folderId = props.getProperty("REVIEW_FOLDER_ID");
  const sheetId = props.getProperty("REVIEW_SPREADSHEET_ID");
  if (!folderId || !sheetId) return null;
  try {
    const folder = DriveApp.getFolderById(folderId);
    const spreadsheet = SpreadsheetApp.openById(sheetId);
    const sheet = spreadsheet.getSheetByName(REVIEW_REQUEST_SHEET);
    if (!sheet) return null;
    return { folder: folder, spreadsheet: spreadsheet, sheet: sheet };
  } catch (error) {
    Logger.log("심사팀 워크스페이스 조회 실패: " + error);
    return null;
  }
}

function getOrCreateReviewWorkspace() {
  const existing = getReviewWorkspaceIfExists();
  if (existing) {
    return existing;
  }

  const parent = DriveApp.getFolderById(CHONGMU_FOLDER_ID);
  const folder = getOrCreateFolder(parent, REVIEW_FOLDER_NAME);
  try { folder.addEditor(REVIEW_SHARE_EMAIL); } catch (error) { Logger.log("심사팀 폴더 공유 확인: " + error); }

  let spreadsheet = null;
  const files = folder.getFilesByName(REVIEW_SPREADSHEET_NAME);
  while (files.hasNext()) {
    const file = files.next();
    if (file.getMimeType() === MimeType.GOOGLE_SHEETS) {
      spreadsheet = SpreadsheetApp.openById(file.getId());
      break;
    }
  }
  if (!spreadsheet) {
    spreadsheet = SpreadsheetApp.create(REVIEW_SPREADSHEET_NAME);
    DriveApp.getFileById(spreadsheet.getId()).moveTo(folder);
    spreadsheet.getSheets()[0].setName(REVIEW_REQUEST_SHEET);
  }
  const sheet = ensureSheet(spreadsheet, REVIEW_REQUEST_SHEET, REVIEW_HEADERS);
  ensureReviewSheetLayout(sheet);

  const props = PropertiesService.getScriptProperties();
  props.setProperty("REVIEW_FOLDER_ID", folder.getId());
  props.setProperty("REVIEW_SPREADSHEET_ID", spreadsheet.getId());
  return { folder: folder, spreadsheet: spreadsheet, sheet: sheet };
}

function ensureReviewSheetLayout(sheet) {
  sheet.getRange(1, 1, 1, REVIEW_HEADERS.length).setValues([REVIEW_HEADERS])
    .setBackground("#0F766E")
    .setFontColor("#FFFFFF")
    .setFontWeight("bold")
    .setHorizontalAlignment("center");
  sheet.setFrozenRows(1);
  [75, 95, 120, 110, 105, 105, 95, 220, 125, 135, 125, 250].forEach(function (width, index) {
    sheet.setColumnWidth(index + 1, width);
  });
  const typeRule = SpreadsheetApp.newDataValidation().requireValueInList(["입사", "퇴사", "변경"], true).setAllowInvalid(false).build();
  if (sheet.getMaxRows() >= 2) {
    sheet.getRange(2, 1, sheet.getMaxRows() - 1, 1).setDataValidation(typeRule);
  }
  if (!sheet.getFilter()) {
    sheet.getRange(1, 1, Math.max(sheet.getLastRow(), 2), REVIEW_HEADERS.length).createFilter();
  }
}

function reviewBootstrapResponse(data) {
  assertReviewPin(data.pin);
  const workspace = getOrCreateReviewWorkspace();
  const publicEmployees = buildReviewEmployeeCatalog().map(function (emp) {
    return {
      name: emp.name,
      dept: emp.dept,
      job: emp.job,
      status: emp.status,
      hireDate: emp.hireDate,
      resignDate: emp.resignDate,
      isHomonym: !!emp.isHomonym,
      birthKey: emp.isHomonym ? (emp.birthKey || "") : ""
    };
  });
  return jsonResponse({
    result: "success",
    sheetUrl: workspace.spreadsheet.getUrl(),
    folderUrl: workspace.folder.getUrl(),
    signatureUrl: PRIVACY_SIGNATURE_URL,
    employees: publicEmployees,
    totalRows: Math.max(0, workspace.sheet.getLastRow() - 1),
    rows: readReviewSheetRowsForClient(workspace.sheet)
  });
}

function extractBirthHintFromNote(note) {
  const match = String(note || "").match(/생년:(\d{6})/);
  return match ? privacyBirthKey(match[1]) : "";
}

function extractPhoneHintFromNote(note) {
  const match = String(note || "").match(/연락처:([0-9-]{9,15})/);
  return match ? match[1] : "";
}

function reviewSubmitResponse(data) {
  assertReviewPin(data.pin, "web");
  const items = Array.isArray(data.items) ? data.items : [];
  if (!items.length) throw new Error("발급할 대상자를 1명 이상 추가해 주세요.");

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error("다른 서류 발급 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.");
  try {
    const workspace = getOrCreateReviewWorkspace();
    const sheet = workspace.sheet;
    const targetRowNumbers = [];
    const skippedNames = [];
    const existingValues = sheet.getLastRow() >= 2
      ? sheet.getRange(2, 1, sheet.getLastRow() - 1, REVIEW_HEADERS.length).getDisplayValues()
      : [];
    const birthIndex = buildPrivacyEmployeeBirthIndex();
    const extraMetaByRow = {};

    items.forEach(function (item) {
      const type = normalizeReviewType(item.type);
      const name = String(item.name || "").trim();
      const effectiveIso = formatIsoDate(item.effectiveDate);
      if (!type || !name || !effectiveIso) {
        throw new Error("구분(입사/퇴사/변경), 이름, 기준일은 필수입니다.");
      }
      const requestIso = formatIsoDate(item.requestDate) || previousWeekdayIso(effectiveIso);
      const dept = String(item.dept || "").trim();
      const job = String(item.job || "").trim();
      const memo = String(item.memo || "").trim();
      const phone = String(item.phone || "").trim();
      const submittedBirth = privacyBirthKey(item.birth);
      const isHomonymName = Boolean(birthIndex.homonymNames && birthIndex.homonymNames[normalizePersonName(name)]);

      let rowNumber = 0;
      let alreadyIssued = false;
      for (let i = 0; i < existingValues.length; i++) {
        if (normalizeReviewType(existingValues[i][0]) === type &&
            normalizePersonName(existingValues[i][1]) === normalizePersonName(name) &&
            formatIsoDate(existingValues[i][4]) === effectiveIso) {
          const existingBirth = extractBirthHintFromNote(existingValues[i][11]);
          if (submittedBirth && existingBirth && existingBirth !== submittedBirth) continue;
          // 동명이인이면서 기존 행에 생년 태그가 없으면 같은 사람으로 단정하지 않는다.
          if (isHomonymName && submittedBirth && !existingBirth) continue;
          if (!submittedBirth && dept && existingValues[i][2] && normalizeDepartment(existingValues[i][2]) !== normalizeDepartment(dept)) continue;
          if (String(existingValues[i][6] || "").trim() === "발급완료") {
            alreadyIssued = true;
            break;
          }
          rowNumber = i + 2;
          break;
        }
      }
      if (alreadyIssued) {
        skippedNames.push(`${name}(${type})`);
        return;
      }

      let initialNote = memo;
      if (submittedBirth) initialNote = upsertReviewNoteTag(initialNote, "생년:", "생년:" + submittedBirth);
      if (phone) initialNote = upsertReviewNoteTag(initialNote, "연락처:", "연락처:" + phone);

      if (!rowNumber) {
        rowNumber = Math.max(sheet.getLastRow() + 1, 2);
        sheet.getRange(rowNumber, 1, 1, 6).setValues([[type, name, dept, job, effectiveIso, requestIso]]);
        if (initialNote) sheet.getRange(rowNumber, 12).setValue(initialNote);
        existingValues.push([type, name, dept, job, effectiveIso, requestIso, "", "", "", "", "", initialNote]);
      } else {
        sheet.getRange(rowNumber, 3, 1, 4).setValues([[dept || existingValues[rowNumber - 2][2], job || existingValues[rowNumber - 2][3], effectiveIso, requestIso]]);
        if (initialNote) sheet.getRange(rowNumber, 12).setValue(initialNote);
      }

      targetRowNumbers.push(rowNumber);
      extraMetaByRow[rowNumber] = {
        birthKey: submittedBirth,
        phone: phone,
        memo: memo
      };
    });

    SpreadsheetApp.flush();
    const processed = targetRowNumbers.length
      ? processReviewSheetRowsUnlocked(workspace, targetRowNumbers, extraMetaByRow, "웹 포털")
      : { summary: { issued: 0, missingSig: 0, failed: 0, skipped: 0 }, remaining: 0 };
    processed.summary.skipped = (processed.summary.skipped || 0) + skippedNames.length;
    processed.summary.skippedNames = skippedNames;
    return jsonResponse({
      result: "success",
      summary: processed.summary,
      remaining: processed.remaining,
      sheetUrl: workspace.spreadsheet.getUrl(),
      folderUrl: workspace.folder.getUrl(),
      totalRows: Math.max(0, workspace.sheet.getLastRow() - 1),
      rows: readReviewSheetRowsForClient(workspace.sheet)
    });
  } finally {
    lock.releaseLock();
  }
}

function reviewRetryPendingResponse(data) {
  const source = String(data.source || "시트 메뉴");
  assertReviewPin(data.pin, source.indexOf("시트") !== -1 ? "sheet" : "web");
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error("다른 서류 발급 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.");
  try {
    const workspace = getOrCreateReviewWorkspace();
    const processed = processReviewSheetRowsUnlocked(workspace, null, {}, String(data.source || "시트 메뉴"));
    return jsonResponse({
      result: "success",
      summary: processed.summary,
      remaining: processed.remaining,
      sheetUrl: workspace.spreadsheet.getUrl(),
      folderUrl: workspace.folder.getUrl(),
      totalRows: Math.max(0, workspace.sheet.getLastRow() - 1),
      rows: readReviewSheetRowsForClient(workspace.sheet)
    });
  } finally {
    lock.releaseLock();
  }
}

function processReviewSheetRowsUnlocked(workspace, targetRowNumbers, extraMetaByRow, actorLabel) {
  const sheet = workspace.sheet;
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return { summary: { issued: 0, missingSig: 0, failed: 0, skipped: 0 }, remaining: 0 };
  }

    const displayRows = sheet.getRange(2, 1, lastRow - 1, REVIEW_HEADERS.length).getDisplayValues();
    const targetSet = targetRowNumbers ? {} : null;
    if (targetRowNumbers) targetRowNumbers.forEach(function (n) { targetSet[n] = true; });

    const queue = [];
    for (let i = 0; i < displayRows.length; i++) {
      const rowNumber = i + 2;
      if (targetSet && !targetSet[rowNumber]) continue;
      const row = displayRows[i];
      const name = String(row[1] || "").trim();
      const status = String(row[6] || "").trim();
      if (!name) continue;
      if (!targetSet && status === "발급완료") continue;
      queue.push({ rowNumber: rowNumber, row: row });
    }

    const batch = queue.slice(0, REVIEW_BATCH_SIZE);
    const remaining = Math.max(0, queue.length - batch.length);
    if (!batch.length) {
      return { summary: { issued: 0, missingSig: 0, failed: 0, skipped: 0 }, remaining: 0 };
    }

    const catalogIndex = buildReviewEmployeeLookupIndex();
    const birthIndex = buildPrivacyEmployeeBirthIndex();
    const onboardingIndex = buildExistingOnboardingDocIndex();
    const offboardingIndex = buildExistingOffboardingDocIndex();
    const ruleSheet = ensureAccessRuleSheet();

    const prepared = batch.map(function (entry) {
      const row = entry.row;
      const extra = (extraMetaByRow && extraMetaByRow[entry.rowNumber]) || {};
      const type = normalizeReviewType(row[0]);
      const name = String(row[1] || "").trim();
      const rawNote = String(row[11] || "").trim();
      const noteBirthHint = extractBirthHintFromNote(rawNote);
      const hintBirth = extra.birthKey || noteBirthHint || "";
      const catalogMatch = findCatalogEmployee(catalogIndex, name, row[2], hintBirth);
      const dept = String(row[2] || (catalogMatch ? catalogMatch.dept : "") || "").trim();
      const job = String(row[3] || (catalogMatch ? catalogMatch.job : "") || "").trim();
      const effectiveIso = formatIsoDate(row[4]);
      const requestIso = formatIsoDate(row[5]) || (effectiveIso ? previousWeekdayIso(effectiveIso) : "");
      const nameKey = normalizePersonName(name);
      const empBirth = birthIndex.byEmployee[employeeKey(name, dept)] || "";
      const nameBirths = birthIndex.byName[nameKey] || [];
      const isHomonym = Boolean(
        (birthIndex.homonymNames && birthIndex.homonymNames[nameKey]) ||
        (catalogIndex.byName[nameKey] && catalogIndex.byName[nameKey].length > 1) ||
        nameBirths.length > 1
      );
      const birthKey = hintBirth || (catalogMatch ? catalogMatch.birthKey : "") || empBirth || (!isHomonym && nameBirths.length === 1 ? nameBirths[0] : "");
      const phone = extra.phone || extractPhoneHintFromNote(rawNote) || (catalogMatch ? catalogMatch.phone : "") || findPhoneByNameAndBirth(name, birthKey);
      const cleanMemo = rawNote.replace(/생년:\d{6}/g, "").replace(/연락처:[0-9-]{9,15}/g, "").replace(/^\s*·\s*|\s*·\s*$/g, "").trim();
      const memo = extra.memo || (type === "변경" && cleanMemo && cleanMemo.indexOf("·") === -1 && cleanMemo.indexOf("오류") === -1 ? cleanMemo : "");
      return {
        rowNumber: entry.rowNumber,
        type: type,
        name: name,
        dept: dept,
        job: job,
        effectiveIso: effectiveIso,
        requestIso: requestIso,
        birthKey: birthKey,
        phone: phone,
        memo: memo,
        isHomonym: isHomonym
      };
    });

    const sigRecords = prepared.map(function (item) {
      return { name: item.name, dept: item.dept, birthKey: item.birthKey, requestType: "접근권한 부여", reason: "입사" };
    });
    let signatureIndex = buildAccessSignatureIndex(sigRecords, { forceLegacyScan: false, verifyFiles: true, cacheKey: "review_issue" });
    const hasMissing = prepared.some(function (item) {
      return !selectPrivacyConsentSignature(item, signatureIndex, item.isHomonym).candidate;
    });
    if (hasMissing) {
      signatureIndex = buildAccessSignatureIndex(sigRecords, { forceLegacyScan: true, verifyFiles: true, cacheKey: "review_issue" });
    }

    const summary = { issued: 0, missingSig: 0, failed: 0, skipped: 0 };
    const issuedLabels = [];
    const missingNames = [];

    prepared.forEach(function (item) {
      sheet.getRange(item.rowNumber, 3, 1, 4).setValues([[item.dept, item.job, item.effectiveIso, item.requestIso]]);
      if (!item.type || !item.effectiveIso || !item.dept) {
        const reason = !item.type ? "구분(입사/퇴사/변경) 필요" : (!item.effectiveIso ? "기준일 필요" : "부서 입력 필요");
        markReviewRowStatus(sheet, item.rowNumber, "정보누락", "", reason, "#FEF9C3");
        summary.failed++;
        return;
      }

      const sigMatch = selectPrivacyConsentSignature(item, signatureIndex, item.isHomonym);
      if (!sigMatch.candidate) {
        const missNote = item.isHomonym && item.birthKey
          ? upsertReviewNoteTag(sigMatch.reason || "서명 파일 없음", "생년:", "생년:" + item.birthKey)
          : (sigMatch.reason || "서명 파일 없음");
        markReviewRowStatus(sheet, item.rowNumber, "서명누락", PRIVACY_SIGNATURE_URL, missNote, "#FEF2F2");
        summary.missingSig++;
        missingNames.push(item.name);
        return;
      }

      const dateParts = accessDateParts(item.effectiveIso);
      const effectiveDateObj = privacyDateFromParts(dateParts);
      const folders = getReviewMonthFolders(workspace.folder, dateParts);
      const sigId = sigMatch.candidate.id;
      const sigUrl = driveContentUrl(sigId);
      const createdFileIds = [];

      try {
        const docData = {
          name: item.name,
          dept: item.dept,
          department: item.dept,
          job: item.job,
          birth: item.birthKey,
          phone: item.phone,
          hireDate: item.type === "입사" ? item.effectiveIso : "",
          resignDate: item.type === "퇴사" ? item.effectiveIso : "",
          privacyConsent: "동의함"
        };

        let consentResult = null;
        let pledgeResult = null;
        const notes = [];

        if (item.type === "입사") {
          const existing = findExistingOnboardingEntry(onboardingIndex, item.name, item.birthKey, item.dept, item.isHomonym);
          const consentBaseName = buildReviewDocBaseName(item.type, item.name, item.dept, "개인정보수집이용동의서", item.effectiveIso);
          consentResult = existing
            ? copyExistingSubmittedPair(existing.consentPdfUrl, existing.consentDocUrl, consentBaseName, folders, createdFileIds)
            : null;
          if (!consentResult) {
            consentResult = generateReviewDocFromTemplate(TEMPLATE_REGISTRATION_CONSENT_ID, "개인정보수집이용동의서", docData, sigId, effectiveDateObj, folders, createdFileIds, consentBaseName);
            notes.push("동의서:신규");
          } else {
            notes.push("동의서:재사용");
          }

          const pledgeBaseName = buildReviewDocBaseName(item.type, item.name, item.dept, "개인정보보호서약서", item.effectiveIso);
          pledgeResult = existing
            ? copyExistingSubmittedPair(existing.privacyPdfUrl, "", pledgeBaseName, folders, createdFileIds)
            : null;
          if (!pledgeResult) {
            pledgeResult = generateReviewDocFromTemplate(TEMPLATE_PRIVACY_ID, "개인정보보호서약서", docData, sigId, effectiveDateObj, folders, createdFileIds, pledgeBaseName);
            notes.push("보안서약:신규");
            if (!item.birthKey || !item.phone) notes.push("생년월일/연락처 일부미등록");
          } else {
            notes.push("보안서약:재사용");
          }
        } else if (item.type === "퇴사") {
          const existingOff = findExistingOffboardingEntry(offboardingIndex, item.name, item.effectiveIso, item.dept, item.isHomonym);
          const offPledgeBaseName = buildReviewDocBaseName(item.type, item.name, item.dept, "정보보호서약서(퇴사)", item.effectiveIso);
          pledgeResult = existingOff
            ? copyExistingSubmittedPair(existingOff.securityPdfUrl, "", offPledgeBaseName, folders, createdFileIds)
            : null;
          if (!pledgeResult) {
            pledgeResult = generateReviewDocFromTemplate(TEMPLATE_SECURITY_OFF_ID, "정보보호서약서(퇴사)", docData, sigId, effectiveDateObj, folders, createdFileIds, offPledgeBaseName);
            notes.push("퇴사서약:신규");
          } else {
            notes.push("퇴사서약:재사용");
          }
        }

        const actionType = item.type === "퇴사" ? "말소" : (item.type === "변경" ? "변경" : "부여");
        const reasonLabel = item.type === "퇴사" ? "퇴사" : (item.type === "변경" ? "부서변경" : "입사");
        const accessRecord = {
          name: item.name,
          requestType: "접근권한 " + actionType,
          reason: reasonLabel,
          job: item.job,
          dept: canonicalAccessDepartment(item.dept),
          date: item.effectiveIso,
          requestDate: item.requestIso,
          requester: accessRequesterNameForDate(item.requestIso || item.effectiveIso),
          accessRule: resolveAccessRule(item.dept, item.job, ruleSheet)
        };
        // 모든 문서·PDF 생성이 성공한 뒤에만 접근권한 대장을 갱신해 실패 시 고아 대장 행을 방지한다.
        const accessResult = generateReviewAccessDocument(accessRecord, item.type, actionType, folders, createdFileIds);
        const accessSync = syncAccessRequest(docData, item.type === "퇴사", sigUrl, effectiveDateObj, {
          actionType: actionType,
          eventDate: item.effectiveIso,
          requestDate: item.requestIso,
          memo: item.memo
        });
        notes.push(`대장:${accessSync.year}-${accessSync.rowNumber}행`);
        if (item.isHomonym && item.birthKey) notes.push(`생년:${item.birthKey}`);

        sheet.getRange(item.rowNumber, 7, 1, 2).setValues([["발급완료", ""]]);
        sheet.getRange(item.rowNumber, 9).setRichTextValue(buildDocLinkRichText(consentResult));
        sheet.getRange(item.rowNumber, 10).setRichTextValue(buildDocLinkRichText(pledgeResult));
        sheet.getRange(item.rowNumber, 11).setRichTextValue(buildDocLinkRichText(accessResult));
        sheet.getRange(item.rowNumber, 12).setValue(notes.join(" · "));
        sheet.getRange(item.rowNumber, 1, 1, REVIEW_HEADERS.length).setBackground(null);

        summary.issued++;
        issuedLabels.push(`${item.name}(${item.type})`);
      } catch (error) {
        trashFiles(createdFileIds);
        markReviewRowStatus(sheet, item.rowNumber, "오류", "", error.message || String(error), "#FEE2E2");
        summary.failed++;
      }
    });

    SpreadsheetApp.flush();
    if (summary.issued > 0) {
      notifyReviewIssuanceSlack(workspace, actorLabel, issuedLabels, missingNames);
    }
    return { summary: summary, remaining: remaining };
}

function markReviewRowStatus(sheet, rowNumber, status, signUrl, note, bgColor) {
  sheet.getRange(rowNumber, 7, 1, 2).setValues([[status, signUrl || ""]]);
  sheet.getRange(rowNumber, 12).setValue(note || "");
  sheet.getRange(rowNumber, 1, 1, REVIEW_HEADERS.length).setBackground(bgColor || null);
}

function buildDocLinkRichText(doc) {
  if (!doc || (!doc.pdfUrl && !doc.docUrl)) {
    return SpreadsheetApp.newRichTextValue().setText("").build();
  }
  if (doc.pdfUrl && doc.docUrl) {
    return SpreadsheetApp.newRichTextValue()
      .setText("PDF | 원본")
      .setLinkUrl(0, 3, doc.pdfUrl)
      .setLinkUrl(6, 8, doc.docUrl)
      .build();
  }
  if (doc.pdfUrl) {
    return SpreadsheetApp.newRichTextValue().setText("PDF").setLinkUrl(0, 3, doc.pdfUrl).build();
  }
  return SpreadsheetApp.newRichTextValue().setText("원본").setLinkUrl(0, 2, doc.docUrl).build();
}

function extractRichTextDocLinks(richText) {
  if (!richText) return { pdfUrl: "", docUrl: "" };
  const runs = richText.getRuns();
  const result = { pdfUrl: "", docUrl: "" };
  runs.forEach(function (run) {
    const url = run.getLinkUrl();
    const text = String(run.getText() || "").trim();
    if (!url) return;
    if (text.indexOf("PDF") !== -1) result.pdfUrl = url;
    else if (text.indexOf("원본") !== -1) result.docUrl = url;
  });
  return result;
}

function readReviewSheetRowsForClient(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const total = lastRow - 1;
  const allValues = sheet.getRange(2, 1, total, REVIEW_HEADERS.length).getDisplayValues();
  const recentThreshold = Math.max(0, total - 200);
  const selectedIndices = [];
  for (let i = total - 1; i >= 0; i--) {
    const row = allValues[i];
    if (!String(row[1] || "").trim()) continue;
    // 최근 200건 + 200건 이전이라도 미완료/서명누락 건은 항상 포함해 재발급 누락을 방지한다.
    if (i >= recentThreshold || String(row[6] || "").trim() !== "발급완료") {
      selectedIndices.push(i);
    }
  }
  if (!selectedIndices.length) return [];
  const minIdx = selectedIndices[selectedIndices.length - 1];
  const maxIdx = selectedIndices[0];
  const richLinks = sheet.getRange(2 + minIdx, 9, maxIdx - minIdx + 1, 3).getRichTextValues();
  return selectedIndices.map(function (i) {
    const row = allValues[i];
    const links = richLinks[i - minIdx];
    return {
      rowNumber: 2 + i,
      type: row[0],
      name: row[1],
      dept: row[2],
      job: row[3],
      effectiveDate: row[4],
      requestDate: row[5],
      status: row[6],
      signatureLink: row[7],
      consent: extractRichTextDocLinks(links[0]),
      pledge: extractRichTextDocLinks(links[1]),
      access: extractRichTextDocLinks(links[2]),
      note: row[11]
    };
  });
}

function getReviewMonthFolders(rootFolder, dateParts) {
  const yearFolder = getOrCreateFolder(rootFolder, dateParts.year + "년");
  const monthKey = dateParts.year + "-" + ("0" + dateParts.month).slice(-2);
  const monthFolder = getOrCreateFolder(yearFolder, monthKey);
  return {
    monthFolder: monthFolder,
    pdf: getOrCreateFolder(monthFolder, "01_PDF"),
    original: getOrCreateFolder(monthFolder, "02_원본_편집용")
  };
}

function buildReviewDocBaseName(type, name, dept, docLabel, effectiveIso) {
  const cleanType = normalizeReviewType(type) || sanitizeFileName(type);
  const datePart = formatIsoDate(effectiveIso) || sanitizeFileName(effectiveIso).replace(/\.+$/, "");
  return `[${cleanType}]_${sanitizeFileName(name)}_${sanitizeFileName(dept)}_${sanitizeFileName(docLabel)}_${datePart}`;
}

function generateReviewDocFromTemplate(templateId, label, data, signatureId, dateObj, folders, createdFileIds, customFileName) {
  const doc = generateDocument(templateId, label, data, signatureId, dateObj, folders, createdFileIds, customFileName);
  if (doc.hasUnreplacedTags) {
    throw new Error(`${label}에 치환되지 않은 템플릿 태그가 남아 있습니다.`);
  }
  return { docId: doc.docId, pdfId: doc.pdfId, docUrl: doc.docUrl, pdfUrl: doc.url, reused: false };
}

function generateReviewAccessDocument(record, reviewType, actionType, folders, createdFileIds) {
  const fileName = buildReviewDocBaseName(reviewType, record.name, record.dept, `접근권한요청서(${actionType})`, record.date);
  const docFile = DriveApp.getFileById(ACCESS_TEMPLATE_ID).makeCopy(fileName, folders.original);
  createdFileIds.push(docFile.getId());
  const outputDoc = DocumentApp.openById(docFile.getId());
  const body = outputDoc.getBody();
  const pageTable = getFirstBodyTable(body);
  if (!pageTable) throw new Error("접근권한 요청서 템플릿의 본문 표를 찾을 수 없습니다.");
  populateAccessRequestPage(pageTable, record, getAccessRequesterSignatureCandidate(record.requester), {});
  const hasUnreplaced = /\{\{[^}]+\}\}/.test(body.getText());
  outputDoc.saveAndClose();
  if (hasUnreplaced) {
    throw new Error("접근권한 요청서에 치환되지 않은 템플릿 태그가 남아 있습니다.");
  }
  const pdfFile = folders.pdf.createFile(docFile.getAs(MimeType.PDF)).setName(fileName + ".pdf");
  createdFileIds.push(pdfFile.getId());
  return { docId: docFile.getId(), pdfId: pdfFile.getId(), docUrl: docFile.getUrl(), pdfUrl: pdfFile.getUrl(), reused: false };
}

function copyExistingSubmittedPair(pdfOrDocUrl, explicitDocUrl, targetBaseName, targetFolders, createdFileIds) {
  const sourceId = extractDriveFileId(pdfOrDocUrl);
  if (!sourceId) return null;
  try {
    const sourceFile = DriveApp.getFileById(sourceId);
    if (sourceFile.isTrashed()) return null;
    if (sourceFile.getMimeType() === MimeType.GOOGLE_DOCS) {
      const copiedDoc = sourceFile.makeCopy(targetBaseName, targetFolders.original);
      createdFileIds.push(copiedDoc.getId());
      const copiedPdf = targetFolders.pdf.createFile(copiedDoc.getAs(MimeType.PDF)).setName(targetBaseName + ".pdf");
      createdFileIds.push(copiedPdf.getId());
      return { docId: copiedDoc.getId(), pdfId: copiedPdf.getId(), docUrl: copiedDoc.getUrl(), pdfUrl: copiedPdf.getUrl(), reused: true };
    }
    if (sourceFile.getMimeType() !== MimeType.PDF) return null;

    let originalDoc = null;
    const explicitDocId = extractDriveFileId(explicitDocUrl);
    if (explicitDocId) {
      try {
        const candidate = DriveApp.getFileById(explicitDocId);
        if (!candidate.isTrashed() && candidate.getMimeType() === MimeType.GOOGLE_DOCS) originalDoc = candidate;
      } catch (ignored) {}
    }
    if (!originalDoc) {
      const originalBaseName = sourceFile.getName().replace(/\.pdf$/i, "");
      originalDoc = findOriginalDocInArchive(originalBaseName, sourceFile.getLastUpdated());
    }
    if (!originalDoc) return null;

    const copiedDoc = originalDoc.makeCopy(targetBaseName, targetFolders.original);
    createdFileIds.push(copiedDoc.getId());
    const copiedPdf = sourceFile.makeCopy(targetBaseName + ".pdf", targetFolders.pdf);
    createdFileIds.push(copiedPdf.getId());
    return { docId: copiedDoc.getId(), pdfId: copiedPdf.getId(), docUrl: copiedDoc.getUrl(), pdfUrl: copiedPdf.getUrl(), reused: true };
  } catch (error) {
    Logger.log("기존 서류 사본 복사 실패(" + sourceId + "): " + error);
    return null;
  }
}

function findOriginalDocInArchive(baseName, refDate) {
  const root = DriveApp.getFolderById(DRIVE_ROOT_FOLDER_ID);
  const origRootIter = root.getFoldersByName("03_원본서류");
  if (!origRootIter.hasNext()) return null;
  const origRoot = origRootIter.next();
  const yearsToTry = [];
  if (refDate instanceof Date) yearsToTry.push(Utilities.formatDate(refDate, TIME_ZONE, "yyyy") + "년");
  const currentYear = Utilities.formatDate(new Date(), TIME_ZONE, "yyyy") + "년";
  if (yearsToTry.indexOf(currentYear) === -1) yearsToTry.push(currentYear);

  for (let i = 0; i < yearsToTry.length; i++) {
    const yearIter = origRoot.getFoldersByName(yearsToTry[i]);
    if (!yearIter.hasNext()) continue;
    const files = yearIter.next().getFilesByName(baseName);
    while (files.hasNext()) {
      const file = files.next();
      if (!file.isTrashed() && file.getMimeType() === MimeType.GOOGLE_DOCS) return file;
    }
  }
  return null;
}

function buildExistingOnboardingDocIndex() {
  const entries = [];
  const regConsentByKey = {};
  try {
    const regSheet = SpreadsheetApp.openById(REGISTRATION_SPREADSHEET_ID).getSheetByName(REGISTRATION_SHEET);
    if (regSheet && regSheet.getLastRow() >= 2) {
      const rows = regSheet.getDataRange().getDisplayValues();
      for (let i = 1; i < rows.length; i++) {
        const key = onboardingIdentityKey(rows[i][2], rows[i][5]);
        if (!key) continue;
        regConsentByKey[key] = { docUrl: String(rows[i][14] || "").trim(), pdfUrl: String(rows[i][15] || "").trim() };
      }
    }
  } catch (error) {
    Logger.log("인사응답 기존 동의서 조회 실패: " + error);
  }

  const sheet = getSpreadsheet().getSheetByName(ONBOARDING_SHEET);
  if (sheet && sheet.getLastRow() >= 2) {
    const rows = sheet.getDataRange().getDisplayValues();
    for (let i = 1; i < rows.length; i++) {
      const name = String(rows[i][1] || "").trim();
      if (!name) continue;
      const birthKey = privacyBirthKey(rows[i][4]);
      const regMatch = regConsentByKey[onboardingIdentityKey(name, birthKey)] || {};
      entries.push({
        name: name,
        dept: String(rows[i][2] || "").trim(),
        birthKey: birthKey,
        privacyPdfUrl: String(rows[i][9] || "").trim(),
        consentPdfUrl: String(rows[i][10] || "").trim() || regMatch.pdfUrl || "",
        consentDocUrl: regMatch.docUrl || ""
      });
    }
  }
  return entries;
}

function findExistingOnboardingEntry(entries, name, birthKey, dept, isHomonym) {
  const targetName = normalizePersonName(name);
  const nameEntries = entries.filter(function (entry) {
    return normalizePersonName(entry.name) === targetName;
  });
  const distinctBirths = uniqueValues(nameEntries.map(function (e) { return e.birthKey; }).filter(Boolean));
  const needsBirth = Boolean(isHomonym) || distinctBirths.length > 1;
  const matches = nameEntries.filter(function (entry) {
    if (needsBirth) return !!(birthKey && entry.birthKey && entry.birthKey === birthKey);
    if (birthKey && entry.birthKey) return entry.birthKey === birthKey;
    return !dept || !entry.dept || normalizeDepartment(entry.dept) === normalizeDepartment(dept);
  });
  return matches.length ? matches[matches.length - 1] : null;
}

function buildExistingOffboardingDocIndex() {
  const entries = [];
  const sheet = getSpreadsheet().getSheetByName(OFFBOARDING_SHEET);
  if (sheet && sheet.getLastRow() >= 2) {
    const rows = sheet.getDataRange().getDisplayValues();
    for (let i = 1; i < rows.length; i++) {
      const name = String(rows[i][1] || "").trim();
      if (!name) continue;
      entries.push({
        name: name,
        dept: String(rows[i][2] || "").trim(),
        resignDate: formatIsoDate(rows[i][4]),
        securityPdfUrl: String(rows[i][12] || "").trim()
      });
    }
  }
  return entries;
}

function findExistingOffboardingEntry(entries, name, effectiveIso, dept, isHomonym) {
  const targetName = normalizePersonName(name);
  const exact = entries.filter(function (entry) {
    return normalizePersonName(entry.name) === targetName &&
      entry.resignDate === effectiveIso &&
      (!isHomonym || !dept || !entry.dept || normalizeDepartment(entry.dept) === normalizeDepartment(dept));
  });
  if (exact.length === 1) return exact[0];
  if (exact.length > 1 && !isHomonym) return exact[exact.length - 1];
  if (isHomonym) return null;
  const byDept = entries.filter(function (entry) {
    return normalizePersonName(entry.name) === targetName && normalizeDepartment(entry.dept) === normalizeDepartment(dept);
  });
  return byDept.length === 1 ? byDept[0] : null;
}

function buildReviewEmployeeCatalog() {
  const list = [];
  const upsert = function (entry) {
    const name = String(entry.name || "").trim();
    if (!name) return;
    const empKey = employeeKey(name, entry.dept || "");
    const birthKey = privacyBirthKey(entry.birthKey);
    entry.birthKey = birthKey;

    const sameEmp = list.filter(function (item) {
      return employeeKey(item.name, item.dept || "") === empKey;
    });
    let existing = null;
    if (birthKey) {
      existing = sameEmp.filter(function (item) { return item.birthKey === birthKey; })[0] ||
        (sameEmp.length === 1 && !sameEmp[0].birthKey ? sameEmp[0] : null);
    } else if (sameEmp.length === 1) {
      existing = sameEmp[0];
    }

    if (!existing) {
      list.push(entry);
      return;
    }
    existing.dept = existing.dept || entry.dept;
    existing.job = existing.job || entry.job;
    existing.hireDate = existing.hireDate || entry.hireDate;
    existing.resignDate = existing.resignDate || entry.resignDate;
    existing.birthKey = existing.birthKey || birthKey;
    existing.phone = existing.phone || entry.phone;
    if (entry.status === "재직") existing.status = "재직";
  };

  const master = getSpreadsheet();
  [
    { sheetName: "재직자현황", status: "재직" },
    { sheetName: "퇴사자현황", status: "퇴사" }
  ].forEach(function (src) {
    const sheet = master.getSheetByName(src.sheetName);
    if (!sheet || sheet.getLastRow() < 2) return;
    try {
      readPrivacyRosterSheet(sheet, src.status).forEach(function (rec) {
        upsert({
          name: rec.name,
          dept: rec.dept,
          job: rec.job,
          status: src.status,
          hireDate: rec.hireIso,
          resignDate: rec.resignIso,
          birthKey: rec.birthKey,
          phone: rec.phone
        });
      });
    } catch (error) {
      Logger.log(src.sheetName + " 카탈로그 조회 건너뜀: " + error);
    }
  });

  const onboarding = master.getSheetByName(ONBOARDING_SHEET);
  if (onboarding && onboarding.getLastRow() >= 2) {
    onboarding.getDataRange().getDisplayValues().slice(1).forEach(function (row) {
      upsert({
        name: row[1],
        dept: row[2],
        job: row[3],
        status: "재직",
        hireDate: "",
        resignDate: "",
        birthKey: privacyBirthKey(row[4]),
        phone: String(row[5] || "").trim()
      });
    });
  }

  const nameCounts = {};
  list.forEach(function (item) {
    const nk = normalizePersonName(item.name);
    nameCounts[nk] = (nameCounts[nk] || 0) + 1;
  });
  list.forEach(function (item) {
    item.isHomonym = (nameCounts[normalizePersonName(item.name)] || 0) > 1;
  });

  return list.sort(function (a, b) {
    if (a.status !== b.status) return a.status === "재직" ? -1 : 1;
    const byNameCmp = a.name.localeCompare(b.name, "ko");
    if (byNameCmp !== 0) return byNameCmp;
    return String(a.birthKey || "").localeCompare(String(b.birthKey || ""));
  });
}

function buildReviewEmployeeLookupIndex() {
  const catalog = buildReviewEmployeeCatalog();
  const byEmp = {};
  const byName = {};
  catalog.forEach(function (item) {
    const ek = employeeKey(item.name, item.dept);
    if (!byEmp[ek]) byEmp[ek] = [];
    byEmp[ek].push(item);
    const nameKey = normalizePersonName(item.name);
    if (!byName[nameKey]) byName[nameKey] = [];
    byName[nameKey].push(item);
  });
  return { byEmp: byEmp, byName: byName };
}

function findCatalogEmployee(index, name, dept, birthKey) {
  const targetBirth = privacyBirthKey(birthKey);
  const nameList = index.byName[normalizePersonName(name)] || [];
  if (targetBirth) {
    const byBirth = nameList.filter(function (item) { return item.birthKey === targetBirth; });
    if (byBirth.length === 1) return byBirth[0];
    if (byBirth.length > 1 && dept) {
      const byBirthDept = byBirth.filter(function (item) { return normalizeDepartment(item.dept) === normalizeDepartment(dept); });
      if (byBirthDept.length === 1) return byBirthDept[0];
    }
  }
  if (dept) {
    const empList = index.byEmp[employeeKey(name, dept)] || [];
    if (empList.length === 1) return empList[0];
    if (empList.length > 1) return null; // 같은 부서 동명이인: 생년월일 없이 임의 선택 금지
  }
  return nameList.length === 1 ? nameList[0] : null;
}

function findReviewSheetEmployee(name, dept) {
  const workspace = getReviewWorkspaceIfExists();
  if (!workspace || workspace.sheet.getLastRow() < 2) return { matches: [], nameMatches: [] };
  const targetName = normalizePersonName(name);
  const targetDept = normalizeDepartment(dept);
  const rows = workspace.sheet.getRange(2, 1, workspace.sheet.getLastRow() - 1, 7).getDisplayValues();
  const nameMatches = [];
  const matches = [];
  rows.forEach(function (row) {
    if (normalizePersonName(row[1]) !== targetName) return;
    const rec = { sourceType: "review", name: String(row[1] || "").trim(), dept: String(row[2] || "").trim(), birthKey: "" };
    nameMatches.push(rec);
    if (normalizeDepartment(row[2]) === targetDept) matches.push(rec);
  });
  return { matches: matches, nameMatches: nameMatches };
}

function parseSlackList(rawValue) {
  return String(rawValue || "").split(/[,;\r\n\s]+/).map(function (v) { return v.trim(); }).filter(Boolean);
}

function resolveReviewSlackTargets(config) {
  const botToken = String(config.REVIEW_SLACK_BOT_TOKEN || "").trim();
  const userIds = parseSlackList(config.REVIEW_SLACK_USER_IDS);
  if (botToken && userIds.length) {
    return { mode: "dm", botToken: botToken, targets: userIds };
  }
  const webhooks = parseSlackList(config.REVIEW_SLACK_WEBHOOK_URLS).filter(function (url) {
    return url.indexOf("https://hooks.slack.com/") === 0;
  });
  if (webhooks.length) {
    return { mode: "webhook", targets: webhooks };
  }
  return { mode: "none", targets: [] };
}

function notifyReviewIssuanceSlack(workspace, actorLabel, issuedLabels, missingNames) {
  // 공용 SLACK_WEBHOOK_URL로는 보내지 않고, 심사팀 전용 개인 DM(김상용·이수란)으로만 발송한다.
  const route = resolveReviewSlackTargets(loadConfig());
  if (route.mode === "none") return;

  const lines = [
    `📢 *[심사팀 서류 발급 완료]* (${actorLabel})`,
    `• 발급 완료 (${issuedLabels.length}건): ${issuedLabels.join(", ")}`
  ];
  if (missingNames.length) {
    lines.push(`• 서명 누락 보류 (${missingNames.length}건): ${missingNames.join(", ")}`);
  }
  lines.push(`• 발급대장: ${workspace.spreadsheet.getUrl()}`);
  lines.push(`• 월별폴더: ${workspace.folder.getUrl()}`);
  const message = lines.join("\n");

  route.targets.forEach(function (target) {
    try {
      withRetry(function () {
        if (route.mode === "dm") sendSlackDirectMessage(route.botToken, target, message);
        else sendSlackNotification(target, message);
      }, 3);
    } catch (error) {
      Logger.log("심사팀 발급 개인 Slack 알림 실패(" + target + "): " + error);
    }
  });
}

function normalizeReviewType(value) {
  const text = String(value || "").trim();
  if (text === "입사" || text.indexOf("부여") !== -1) return "입사";
  if (text === "퇴사" || text.indexOf("말소") !== -1) return "퇴사";
  if (text === "변경" || text.indexOf("부서변경") !== -1) return "변경";
  return "";
}

function formatIsoDate(value) {
  const parts = accessDateParts(value);
  if (!parts) return "";
  return parts.year + "-" + ("0" + parts.month).slice(-2) + "-" + ("0" + parts.day).slice(-2);
}

// shortcut: 주말(토·일)만 제외하고 법정공휴일은 자동 계산하지 않음, 공휴일 API 연동 필요 시 확장
function previousWeekdayIso(value) {
  const parts = accessDateParts(value);
  if (!parts) return "";
  const date = new Date(Number(parts.year), Number(parts.month) - 1, Number(parts.day), 12, 0, 0);
  date.setDate(date.getDate() - 1);
  while (date.getDay() === 0 || date.getDay() === 6) {
    date.setDate(date.getDate() - 1);
  }
  return date.getFullYear() + "-" + ("0" + (date.getMonth() + 1)).slice(-2) + "-" + ("0" + date.getDate()).slice(-2);
}

function upsertReviewNoteTag(note, prefix, tagValue) {
  const parts = String(note || "").split(" · ").map(function (p) { return p.trim(); }).filter(function (p) {
    return p && p.indexOf(prefix) !== 0;
  });
  if (tagValue) parts.push(tagValue);
  return parts.join(" · ");
}

function reviewSyncPdfResponse(data) {
  assertReviewPin(data.pin, String(data.source || "").indexOf("시트") !== -1 ? "sheet" : "web");
  const rowNumber = Number(data.rowNumber);
  if (!Number.isInteger(rowNumber) || rowNumber < 2) {
    throw new Error("PDF를 갱신할 행 번호가 올바르지 않습니다.");
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error("다른 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.");
  const createdPdfIds = [];
  try {
    const workspace = getOrCreateReviewWorkspace();
    const sheet = workspace.sheet;
    if (rowNumber > sheet.getLastRow()) {
      throw new Error("이미 삭제되었거나 변경된 행입니다. 새로고침 후 확인해 주세요.");
    }

    const rowValues = sheet.getRange(rowNumber, 1, 1, REVIEW_HEADERS.length).getDisplayValues()[0];
    if (data.name && normalizePersonName(rowValues[1]) !== normalizePersonName(data.name)) {
      throw new Error("행 정보가 변경되었습니다. 새로고침 후 다시 시도해 주세요.");
    }
    if (data.effectiveDate && formatIsoDate(rowValues[4]) !== formatIsoDate(data.effectiveDate)) {
      throw new Error("행 정보가 변경되었습니다. 새로고침 후 다시 시도해 주세요.");
    }
    const dateParts = accessDateParts(rowValues[4]);
    if (!dateParts) throw new Error("기준일이 없어 PDF 저장 폴더를 확인할 수 없습니다.");

    const folders = getReviewMonthFolders(workspace.folder, dateParts);
    const reviewRootId = workspace.folder.getId();
    const richCells = sheet.getRange(rowNumber, 9, 1, 3).getRichTextValues()[0];
    const updatedRichCells = [];
    const oldPdfIdsToTrash = [];
    let syncedCount = 0;

    for (let i = 0; i < richCells.length; i++) {
      const links = extractRichTextDocLinks(richCells[i]);
      const docId = extractDriveFileId(links.docUrl);
      if (!docId) {
        updatedRichCells.push(richCells[i]);
        continue;
      }
      const docFile = DriveApp.getFileById(docId);
      if (docFile.isTrashed() || docFile.getMimeType() !== MimeType.GOOGLE_DOCS) {
        throw new Error("편집용 원본(Google Docs) 파일을 찾을 수 없습니다.");
      }
      const pdfName = docFile.getName().replace(/\.pdf$/i, "") + ".pdf";
      const newPdf = folders.pdf.createFile(docFile.getAs(MimeType.PDF)).setName(pdfName);
      createdPdfIds.push(newPdf.getId());

      const oldPdfId = extractDriveFileId(links.pdfUrl);
      if (oldPdfId && oldPdfId !== newPdf.getId()) oldPdfIdsToTrash.push(oldPdfId);

      updatedRichCells.push(buildDocLinkRichText({ pdfUrl: newPdf.getUrl(), docUrl: links.docUrl }));
      syncedCount++;
    }

    if (!syncedCount) {
      throw new Error("PDF로 갱신할 편집용 원본(Google Docs) 링크가 없습니다.");
    }

    sheet.getRange(rowNumber, 9, 1, 3).setRichTextValues([updatedRichCells]);
    const refreshedTag = "PDF갱신(" + Utilities.formatDate(new Date(), TIME_ZONE, "MM-dd HH:mm") + ")";
    sheet.getRange(rowNumber, 12).setValue(upsertReviewNoteTag(rowValues[11], "PDF갱신(", refreshedTag));
    SpreadsheetApp.flush();

    oldPdfIdsToTrash.forEach(function (id) {
      try {
        const oldPdf = DriveApp.getFileById(id);
        if (!oldPdf.isTrashed() && isFileInsideFolder(oldPdf, reviewRootId, 4)) {
          oldPdf.setTrashed(true);
        }
      } catch (error) {
        Logger.log("이전 PDF 정리 실패(" + id + "): " + error);
      }
    });

    return jsonResponse({
      result: "success",
      syncedCount: syncedCount,
      totalRows: Math.max(0, sheet.getLastRow() - 1),
      rows: readReviewSheetRowsForClient(sheet)
    });
  } catch (error) {
    trashFiles(createdPdfIds);
    throw error;
  } finally {
    lock.releaseLock();
  }
}

function reviewDeleteRowResponse(data) {
  assertReviewPin(data.pin, String(data.source || "").indexOf("시트") !== -1 ? "sheet" : "web");
  const rowNumber = Number(data.rowNumber);
  if (!Number.isInteger(rowNumber) || rowNumber < 2) {
    throw new Error("삭제할 행 번호가 올바르지 않습니다.");
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error("다른 작업이 진행 중입니다. 잠시 후 다시 시도해 주세요.");
  try {
    const workspace = getOrCreateReviewWorkspace();
    const sheet = workspace.sheet;
    if (rowNumber > sheet.getLastRow()) {
      throw new Error("이미 삭제되었거나 변경된 행입니다. 새로고침 후 확인해 주세요.");
    }

    const rowValues = sheet.getRange(rowNumber, 1, 1, 6).getDisplayValues()[0];
    if (data.name && normalizePersonName(rowValues[1]) !== normalizePersonName(data.name)) {
      throw new Error("행 정보가 변경되었습니다. 새로고침 후 다시 시도해 주세요.");
    }
    if (data.effectiveDate && formatIsoDate(rowValues[4]) !== formatIsoDate(data.effectiveDate)) {
      throw new Error("행 정보가 변경되었습니다. 새로고침 후 다시 시도해 주세요.");
    }

    // 심사팀 전용 폴더 내부에 생성·복사된 파일만 휴지통으로 이동해 총무팀 원본 보호
    const reviewRootId = workspace.folder.getId();
    const richCells = sheet.getRange(rowNumber, 9, 1, 3).getRichTextValues()[0];
    const fileIds = [];
    richCells.forEach(function (richText) {
      const links = extractRichTextDocLinks(richText);
      [links.pdfUrl, links.docUrl].forEach(function (url) {
        const id = extractDriveFileId(url);
        if (id && fileIds.indexOf(id) === -1) fileIds.push(id);
      });
    });

    let trashedCount = 0;
    const candidateFolders = {};
    fileIds.forEach(function (id) {
      try {
        const file = DriveApp.getFileById(id);
        if (!file.isTrashed() && isFileInsideFolder(file, reviewRootId, 4)) {
          const parents = file.getParents();
          while (parents.hasNext()) {
            const parent = parents.next();
            candidateFolders[parent.getId()] = parent;
          }
          file.setTrashed(true);
          trashedCount++;
        }
      } catch (error) {
        Logger.log("심사팀 파일 휴지통 이동 실패(" + id + "): " + error);
      }
    });

    Object.keys(candidateFolders).forEach(function (folderId) {
      try {
        pruneEmptyReviewFolders(candidateFolders[folderId], reviewRootId, 4);
      } catch (error) {
        Logger.log("심사팀 빈 폴더 정리 실패(" + folderId + "): " + error);
      }
    });

    sheet.deleteRow(rowNumber);
    SpreadsheetApp.flush();
    return jsonResponse({
      result: "success",
      trashedCount: trashedCount,
      totalRows: Math.max(0, sheet.getLastRow() - 1),
      rows: readReviewSheetRowsForClient(sheet)
    });
  } finally {
    lock.releaseLock();
  }
}

function pruneEmptyReviewFolders(folder, reviewRootId, maxDepth) {
  let current = folder;
  let steps = maxDepth || 4;
  while (current && steps > 0) {
    const id = current.getId();
    if (!id || id === reviewRootId || current.isTrashed()) break;
    if (!isFileInsideFolder(current, reviewRootId, 4)) break;
    if (current.getFiles().hasNext() || current.getFolders().hasNext()) break;
    const parents = current.getParents();
    const nextParent = parents.hasNext() ? parents.next() : null;
    current.setTrashed(true);
    current = nextParent;
    steps--;
  }
}

function isFileInsideFolder(fileOrFolder, targetFolderId, maxDepth) {
  if (!fileOrFolder || !targetFolderId || maxDepth <= 0) return false;
  const parents = fileOrFolder.getParents();
  while (parents.hasNext()) {
    const parent = parents.next();
    if (parent.getId() === targetFolderId) return true;
    if (isFileInsideFolder(parent, targetFolderId, maxDepth - 1)) return true;
  }
  return false;
}
