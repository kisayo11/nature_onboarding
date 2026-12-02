/* 심사팀_입퇴사서류_발급대장 전용 경량 Apps Script (웹앱 백엔드 호출용) */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("🌟 심사팀 서류 발급")
    .addItem("서류 만들기 (미완료 일괄 처리)", "runReviewIssuance")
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
  ui.alert("연결 설정 완료", "이제 '서류 만들기' 메뉴를 바로 사용할 수 있습니다.", ui.ButtonSet.OK);
}

function runReviewIssuance() {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty("GAS_WEBAPP_URL");
  const pin = props.getProperty("REVIEW_PIN");

  if (!url || !pin) {
    ui.alert("최초 설정 필요", "먼저 '최초 연결 설정 (URL / PIN)'을 실행해 주세요.", ui.ButtonSet.OK);
    return;
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.toast("서류 발급 및 서명 확인 중입니다...", "심사팀 서류 발급", 30);

  const response = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "text/plain;charset=utf-8",
    payload: JSON.stringify({ action: "reviewRetryPending", pin: pin, source: "심사팀 시트" }),
    muteHttpExceptions: true
  });

  let data;
  try {
    data = JSON.parse(response.getContentText());
  } catch (error) {
    ui.alert("서버 응답 오류", "응답 코드: " + response.getResponseCode(), ui.ButtonSet.OK);
    return;
  }

  if (data.result !== "success") {
    ui.alert("발급 실패", data.message || "처리 중 오류가 발생했습니다.", ui.ButtonSet.OK);
    return;
  }

  const s = data.summary || { issued: 0, missingSig: 0, failed: 0 };
  const lines = [
    "발급 완료: " + s.issued + "건",
    "서명 누락 보류: " + s.missingSig + "건",
    "확인 필요/오류: " + s.failed + "건"
  ];
  if (data.remaining) {
    lines.push("남은 대상: " + data.remaining + "건 (메뉴를 한 번 더 실행해 주세요)");
  }
  ui.alert("서류 만들기 결과", lines.join("\n"), ui.ButtonSet.OK);
}
