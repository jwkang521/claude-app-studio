// 만든 앱의 코드를 화면 안의 미리보기 창(iframe)에서 실행한다.
// iframe은 sandbox 속성으로 스튜디오 본 화면과 저장 데이터에 접근하지 못하게 막아 둔다.
(function () {
  "use strict";

  window.AppPreview = {
    run: function (frame, code) {
      // 같은 코드를 다시 실행해도 처음부터 다시 돌도록 한 번 비운 뒤 넣는다.
      frame.srcdoc = "";
      frame.srcdoc = code;
    },

    clear: function (frame) {
      frame.srcdoc = "";
    }
  };
})();
