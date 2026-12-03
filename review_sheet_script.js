/* 심사팀_입퇴사서류_발급대장 전용 경량 Apps Script (웹앱 백엔드 호출용) */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("🌟 심사팀 서류 발급")
    .addItem("서류 만들기 (미완료 일괄 처리)", "runReviewIssuance")
    .addItem("선택 행 PDF 갱신 (원본 수정 반영)", "syncSelectedReviewRowPdf")
    .addItem("선택 행 안전 삭제 (행 + 심사팀 파일)", "deleteSelectedReviewRow")
    .addSeparator()
    .addItem("최초 연결 설정 (URL / PIN)", "configureReviewConnection")
    .addToUi();
}

function configureReviewConnection() {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getScriptProperties();

  const urlRes = ui.prompt(
    "1/2. GAS 웹앱 URL 입력",
    "운영 중인 GAS 웹앱 /exec URL을 입력해 주세요.",
    ui.ButtonSet.OK_CANCEL
  );
  if (urlRes.getSelectedButton() !== ui.Button.OK) return;
  const url = urlRes.getResponseText().trim();
  if (!url) {
    ui.alert("URL이 비어 있습니다.");
    return;
  }

  const pinRes = ui.prompt(
    "2/2. 심사팀 접속 PIN 입력",
    "관리자(총무팀)에게 전달받은 REVIEW_PIN을 입력해 주세요.",
    ui.ButtonSet.OK_CANCEL
  );
  if (pinRes.getSelectedButton() !== ui.Button.OK) return;
  const pin = pinRes.getResponseText().trim();
  if (!pin) {
    ui.alert("PIN이 비어 있습니다.");
    return;
  }

  props.setProperty("GAS_WEBAPP_URL", url);
  props.setProperty("REVIEW_PIN", pin);
  ui.alert("연결 설정 완료", "이제 '🌟 심사팀 서류 발급' 메뉴를 바로 사용할 수 있습니다.", ui.ButtonSet.OK);
}

function callReviewBackend(payload, toastMessage) {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty("GAS_WEBAPP_URL");
  const pin = props.getProperty("REVIEW_PIN");

  if (!url || !pin) {
    ui.alert("최초 설정 필요", "먼저 '최초 연결 설정 (URL / PIN)'을 실행해 주세요.", ui.ButtonSet.OK);
    return null;
  }

  if (toastMessage) {
    SpreadsheetApp.getActiveSpreadsheet().toast(toastMessage, "심사팀 서류 발급", 30);
  }

  const body = Object.assign({ pin: pin, source: "심사팀 시트" }, payload);
  const response = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "text/plain;charset=utf-8",
    payload: JSON.stringify(body),
    muteHttpExceptions: true
  });

  let data;
  try {
    data = JSON.parse(response.getContentText());
  } catch (error) {
    ui.alert("서버 응답 오류", "응답 코드: " + response.getResponseCode(), ui.ButtonSet.OK);
    return null;
  }

  if (data.result !== "success") {
    ui.alert("요청 실패", data.message || "처리 중 오류가 발생했습니다.", ui.ButtonSet.OK);
    return null;
  }
  return data;
}

function getSelectedReviewRowContext() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSheet();
  if (!sheet || sheet.getName() !== "서류발급") {
    ui.alert("시트 확인", "'서류발급' 시트에서 대상 행을 선택한 뒤 실행해 주세요.", ui.ButtonSet.OK);
    return null;
  }
  const range = sheet.getActiveRange();
  if (!range || range.getRow() < 2 || range.getNumRows() !== 1) {
    ui.alert("행 선택 필요", "2행 이후의 대상 직원 행 하나를 선택해 주세요.", ui.ButtonSet.OK);
    return null;
  }
  const rowNumber = range.getRow();
  const row = sheet.getRange(rowNumber, 1, 1, 7).getDisplayValues()[0];
  const name = String(row[1] || "").trim();
  if (!name) {
    ui.alert("행 확인", "선택한 행에 이름이 비어 있습니다.", ui.ButtonSet.OK);
    return null;
  }
  return {
    rowNumber: rowNumber,
    type: String(row[0] || "").trim(),
    name: name,
    effectiveDate: String(row[4] || "").trim(),
    status: String(row[6] || "").trim()
  };
}

function runReviewIssuance() {
  const data = callReviewBackend({ action: "reviewRetryPending" }, "서류 발급 및 서명 확인 중입니다...");
  if (!data) return;

  const s = data.summary || { issued: 0, missingSig: 0, failed: 0 };
  const lines = [
    "발급 완료: " + s.issued + "건",
    "서명 누락 보류: " + s.missingSig + "건",
    "확인 필요/오류: " + s.failed + "건"
  ];
  if (data.remaining) {
    lines.push("남은 대상: " + data.remaining + "건 (메뉴를 한 번 더 실행해 주세요)");
  }
  SpreadsheetApp.getUi().alert("서류 만들기 결과", lines.join("\n"), SpreadsheetApp.getUi().ButtonSet.OK);
}

function syncSelectedReviewRowPdf() {
  const ctx = getSelectedReviewRowContext();
  if (!ctx) return;

  const data = callReviewBackend({
    action: "reviewSyncPdf",
    rowNumber: ctx.rowNumber,
    name: ctx.name,
    effectiveDate: ctx.effectiveDate
  }, ctx.name + "님의 편집용 원본을 PDF로 갱신하는 중입니다...");
  if (!data) return;

  SpreadsheetApp.getUi().alert(
    "PDF 갱신 완료",
    ctx.name + "(" + ctx.type + ") PDF " + (data.syncedCount || 0) + "건이 수정된 원본 기준으로 갱신되었습니다.",
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

function deleteSelectedReviewRow() {
  const ui = SpreadsheetApp.getUi();
  const ctx = getSelectedReviewRowContext();
  if (!ctx) return;

  const answer = ui.alert(
    "선택 행 안전 삭제",
    "[" + ctx.type + "] " + ctx.name + " (" + (ctx.effectiveDate || "날짜없음") + ") 기록을 삭제할까요?\n" +
    "• 심사팀 시트 행 삭제 및 심사팀 폴더 PDF·원본 휴지통 이동\n" +
    "• 접근권한 관리대장 행은 유지되므로 오발급 시 대장에서 별도 확인해 주세요.",
    ui.ButtonSet.YES_NO
  );
  if (answer !== ui.Button.YES) return;

  const data = callReviewBackend({
    action: "reviewDeleteRow",
    rowNumber: ctx.rowNumber,
    name: ctx.name,
    effectiveDate: ctx.effectiveDate
  }, ctx.name + "님 기록과 심사팀 파일을 정리하는 중입니다...");
  if (!data) return;

  const ledgerHint = ctx.status === "발급완료"
    ? "\n※ 접근권한 관리대장 행은 유지되므로 오발급 시 대장에서 별도 확인해 주세요."
    : "";
  ui.alert(
    "안전 삭제 완료",
    ctx.name + "(" + ctx.type + ") 삭제 완료 (파일 " + (data.trashedCount || 0) + "개 휴지통 이동)" + ledgerHint,
    ui.ButtonSet.OK
  );
}
