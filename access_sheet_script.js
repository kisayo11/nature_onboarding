/* 접근권한 관리대장 전용 경량 Apps Script (웹앱 백엔드 호출용) */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("🌟 접근권한 자동화")
    .addItem("선택 행 개별 GDoc 생성", "generateSelectedAccessRequestDocument")
    .addSeparator()
    .addItem("최초 연결 설정 (URL / PIN)", "configureAccessConnection")
    .addToUi();
}

function configureAccessConnection() {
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
    "2/2. 접속 PIN 입력",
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
  ui.alert("연결 설정 완료", "이제 '🌟 접근권한 자동화' 메뉴를 바로 사용할 수 있습니다.", ui.ButtonSet.OK);
}

function generateSelectedAccessRequestDocument() {
  const ui = SpreadsheetApp.getUi();
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = spreadsheet.getActiveSheet();
  const range = sheet.getActiveRange();
  if (!/^\d{4}$/.test(sheet.getName())) {
    ui.alert("연도 시트(예: 2025, 2026, 2027)에서 실행해 주세요.");
    return null;
  }
  if (!range || range.getRow() < 2 || range.getNumRows() !== 1) {
    ui.alert("생성할 데이터 행의 셀 하나를 선택한 뒤 다시 실행해 주세요.");
    return null;
  }

  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty("GAS_WEBAPP_URL");
  const pin = props.getProperty("REVIEW_PIN");
  if (!url || !pin) {
    ui.alert("최초 설정 필요", "먼저 '최초 연결 설정 (URL / PIN)'을 실행해 주세요.", ui.ButtonSet.OK);
    return null;
  }

  const year = sheet.getName();
  const rowNumber = range.getRow();
  spreadsheet.toast(`${year}년 ${rowNumber}행 개별 GDoc을 생성하는 중입니다...`, "접근권한 요청서", 30);

  const response = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "text/plain;charset=utf-8",
    payload: JSON.stringify({
      action: "accessGenerateDoc",
      pin: pin,
      source: "접근권한 시트",
      year: year,
      rowNumber: rowNumber
    }),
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
    ui.alert("생성 실패", data.message || "개별 GDoc 생성 중 오류가 발생했습니다.", ui.ButtonSet.OK);
    return null;
  }

  spreadsheet.toast(`${data.name} 생성 완료`, "접근권한 요청서", 8);
  ui.alert("개별 GDoc 생성 완료", `${data.name}\n${data.docUrl}`, ui.ButtonSet.OK);
  return data;
}
