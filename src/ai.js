// 사용자가 설명한 앱을 Claude가 HTML 코드로 만들어 준다.
// 빌드 도구가 없는 정적 페이지라서 Anthropic 공식 SDK를 esm.sh에서 불러온다.
// API 키는 사용자가 직접 넣고, 이 브라우저의 localStorage에만 저장된다.
(function () {
  "use strict";

  var KEY_STORAGE = "app-maker-studio.anthropic-key";
  var SDK_URL = "https://esm.sh/@anthropic-ai/sdk";
  var MODEL = "claude-opus-5-5";

  var SYSTEM_PROMPT = [
    "You build small web apps that run inside a sandboxed iframe preview.",
    "Always answer with exactly one complete, self-contained HTML document in a single ```html code block, and nothing else.",
    "Put all CSS in a <style> tag and all JavaScript in <script> tags in that one file.",
    "Prefer plain HTML, CSS and JavaScript. If a library is truly needed (for example three.js for 3D), load it from a well-known https CDN.",
    "The iframe has no same-origin access: do not use localStorage, sessionStorage, cookies, IndexedDB or fetch to relative URLs. Keep state in memory.",
    "Write user-facing text in Korean unless the request asks otherwise.",
    "When current code is given, apply the requested change to it and return the whole updated document, keeping everything else working."
  ].join("\n");

  var sdkPromise = null;
  function loadSdk() {
    if (!sdkPromise) {
      sdkPromise = import(SDK_URL).then(function (mod) { return mod.default; });
      sdkPromise.catch(function () { sdkPromise = null; });
    }
    return sdkPromise;
  }

  // 응답에서 ```html ... ``` 안쪽만 꺼낸다. 스트리밍 중 아직 닫히지 않은 블록도 처리한다.
  function extractHtml(text) {
    var start = text.search(/```html\s*\n?/i);
    if (start < 0) return text.trim().startsWith("<") ? text : "";
    var rest = text.slice(start).replace(/^```html\s*\n?/i, "");
    var end = rest.indexOf("```");
    return end >= 0 ? rest.slice(0, end) : rest;
  }

  function errorMessage(Anthropic, err) {
    if (err instanceof Anthropic.AuthenticationError) return "API 키가 올바르지 않아요. ⚙ API 키에서 다시 확인해 주세요.";
    if (err instanceof Anthropic.PermissionDeniedError) return "이 API 키로는 이 모델을 쓸 수 없어요.";
    if (err instanceof Anthropic.RateLimitError) return "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.";
    if (err instanceof Anthropic.BadRequestError) return "요청이 거절됐어요: " + err.message;
    if (err instanceof Anthropic.APIConnectionError) return "Claude 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.";
    if (err instanceof Anthropic.APIError) return "API 오류 (" + err.status + "): " + err.message;
    return "오류가 났어요: " + (err && err.message ? err.message : err);
  }

  window.AppAI = {
    getKey: function () { return localStorage.getItem(KEY_STORAGE) || ""; },
    setKey: function (key) {
      if (key) localStorage.setItem(KEY_STORAGE, key.trim());
      else localStorage.removeItem(KEY_STORAGE);
    },
    hasKey: function () { return !!this.getKey(); },

    // request: 사용자의 요청 문장, currentCode: 지금 코드(새로 만들 때는 빈 문자열)
    // onCode(html): 코드가 생성되는 동안 계속 불린다.
    // 반환값의 cancel()로 중간에 멈출 수 있다. done은 최종 HTML을 돌려주는 Promise.
    generate: function (request, currentCode, onCode) {
      var stream = null;
      var cancelled = false;

      var done = loadSdk().then(async function (Anthropic) {
        var client = new Anthropic({ apiKey: window.AppAI.getKey(), dangerouslyAllowBrowser: true });

        var userText = currentCode && currentCode.trim()
          ? "현재 코드:\n```html\n" + currentCode + "\n```\n\n요청: " + request
          : "만들 앱: " + request;

        try {
          stream = client.beta.messages.stream({
            model: MODEL,
            max_tokens: 64000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            thinking: { type: "adaptive" },
            output_config: { effort: "high" },
            system: SYSTEM_PROMPT,
            messages: [{ role: "user", content: userText }]
          });
          if (cancelled) stream.abort();

          var text = "";
          for await (var event of stream) {
            if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
              text += event.delta.text;
              var partial = extractHtml(text);
              if (partial) onCode(partial);
            }
          }

          var message = await stream.finalMessage();
          if (message.stop_reason === "refusal") {
            throw new Error("Claude가 이 요청은 만들 수 없다고 답했어요. 요청을 바꿔서 다시 시도해 주세요.");
          }
          if (message.stop_reason === "max_tokens") {
            throw new Error("앱이 너무 길어서 중간에 끊겼어요. 더 작게 나눠서 요청해 주세요.");
          }
          var html = extractHtml(text);
          if (!html.trim()) throw new Error("응답에서 HTML 코드를 찾지 못했어요. 다시 시도해 주세요.");
          return html.trim() + "\n";
        } catch (err) {
          if (cancelled) throw new Error("생성을 멈췄어요.");
          if (err instanceof Anthropic.APIError || err instanceof Anthropic.APIConnectionError) {
            throw new Error(errorMessage(Anthropic, err));
          }
          throw err;
        }
      }, function () {
        throw new Error("Claude SDK를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.");
      });

      return {
        done: done,
        cancel: function () {
          cancelled = true;
          if (stream) stream.abort();
        }
      };
    }
  };
})();
