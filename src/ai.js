// 사용자가 설명한 앱을 Claude가 HTML 코드로 만들어 준다.
// - claude.ai 아티팩트로 열면: 보는 사람의 Claude 계정으로 생성한다 (API 키 필요 없음).
// - 파일로 직접 열면: 사용자가 넣은 Anthropic API 키로 Claude API를 부른다.
//   빌드 도구가 없는 정적 페이지라서 공식 SDK를 esm.sh에서 불러온다.
(function () {
  "use strict";

  var KEY_STORAGE = "app-maker-studio.anthropic-key";
  var SDK_URL = "https://esm.sh/@anthropic-ai/sdk";
  var MODEL = "claude-opus-5-5";

  var INSTRUCTIONS = [
    "You build small web apps that run inside a sandboxed iframe preview.",
    "Always answer with exactly one complete, self-contained HTML document in a single ```html code block, and nothing else.",
    "Put all CSS in a <style> tag and all JavaScript in <script> tags in that one file.",
    "Prefer plain HTML, CSS and JavaScript. If a library is truly needed (for example three.js for 3D), load a pinned version from https://cdnjs.cloudflare.com or https://cdn.jsdelivr.net/npm/ only; other hosts are blocked.",
    "Images must be drawn (canvas, SVG, CSS) or data: URIs; remote images and fetch() to other sites are blocked.",
    "Do not use localStorage, sessionStorage, cookies, IndexedDB, alert, confirm or prompt: they are unavailable. Keep state in memory and build any dialogs into the page.",
    "Write user-facing text in Korean unless the request asks otherwise.",
    "When current code is given, apply the requested change to it and return the whole updated document, keeping everything else working."
  ].join("\n");

  function inArtifact() {
    return !!(window.claude && typeof window.claude.use === "function");
  }

  // 응답에서 ```html ... ``` 안쪽만 꺼낸다. 스트리밍 중 아직 닫히지 않은 블록도 처리한다.
  function extractHtml(text) {
    var start = text.search(/```html\s*\n?/i);
    if (start < 0) return text.trim().startsWith("<") ? text : "";
    var rest = text.slice(start).replace(/^```html\s*\n?/i, "");
    var end = rest.indexOf("```");
    return end >= 0 ? rest.slice(0, end) : rest;
  }

  function userText(request, currentCode) {
    return currentCode && currentCode.trim()
      ? "현재 코드:\n```html\n" + currentCode + "\n```\n\n요청: " + request
      : "만들 앱: " + request;
  }

  function finish(text) {
    var html = extractHtml(text);
    if (!html.trim()) throw new Error("응답에서 HTML 코드를 찾지 못했어요. 다시 시도해 주세요.");
    return html.trim() + "\n";
  }

  // ---- Claude 계정으로 생성 (아티팩트) ----
  var samplePromise = null;
  function getSample() {
    if (!samplePromise) samplePromise = window.claude.use("sample").catch(function () { return null; });
    return samplePromise;
  }

  function generateWithAccount(request, currentCode, onCode, controller) {
    return getSample().then(async function (sample) {
      if (!sample) throw new Error("이 화면에서는 Claude 계정으로 만들기를 쓸 수 없어요. claude.ai에 로그인한 상태로 열어 주세요.");
      try {
        var res = await sample(INSTRUCTIONS + "\n\n" + userText(request, currentCode), {
          modelTier: "complex",
          cache: false,
          signal: controller.signal,
          onText: function (s) {
            var partial = extractHtml(s.text || "");
            if (partial) onCode(partial);
          }
        });
        if (res.truncated) throw new Error("앱이 너무 길어서 중간에 끊겼어요. 더 작게 나눠서 요청해 주세요.");
        return finish(res.text);
      } catch (err) {
        if (controller.signal.aborted) throw new Error("생성을 멈췄어요.");
        if (err && err.code === "not_granted") throw new Error("Claude 사용을 허락해야 AI로 만들 수 있어요. 다시 누르면 허락 창이 떠요.");
        if (err && err.code === "rate_limited") throw new Error("Claude 사용량 한도에 닿았어요. 잠시 후 다시 시도해 주세요.");
        if (err && err.code) throw new Error("Claude가 요청을 처리하지 못했어요: " + (err.message || err.code));
        throw err;
      }
    });
  }

  // ---- API 키로 생성 (파일로 열었을 때) ----
  var sdkPromise = null;
  function loadSdk() {
    if (!sdkPromise) {
      sdkPromise = import(SDK_URL).then(function (mod) { return mod.default; });
      sdkPromise.catch(function () { sdkPromise = null; });
    }
    return sdkPromise;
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

  function generateWithKey(request, currentCode, onCode, controller) {
    return loadSdk().then(async function (Anthropic) {
      var client = new Anthropic({ apiKey: window.AppAI.getKey(), dangerouslyAllowBrowser: true });
      try {
        var stream = client.beta.messages.stream({
          model: MODEL,
          max_tokens: 64000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          thinking: { type: "adaptive" },
          output_config: { effort: "high" },
          system: INSTRUCTIONS,
          messages: [{ role: "user", content: userText(request, currentCode) }]
        }, { signal: controller.signal });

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
        return finish(text);
      } catch (err) {
        if (controller.signal.aborted) throw new Error("생성을 멈췄어요.");
        if (err instanceof Anthropic.APIError) throw new Error(errorMessage(Anthropic, err));
        throw err;
      }
    }, function () {
      throw new Error("Claude SDK를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.");
    });
  }

  window.AppAI = {
    // claude.ai에서 열었으면 계정으로, 아니면 API 키로 만든다.
    usesAccount: inArtifact,

    getKey: function () {
      try { return localStorage.getItem(KEY_STORAGE) || ""; } catch (e) { return ""; }
    },
    setKey: function (key) {
      try {
        if (key && key.trim()) localStorage.setItem(KEY_STORAGE, key.trim());
        else localStorage.removeItem(KEY_STORAGE);
      } catch (e) { /* 저장 불가한 환경 */ }
    },
    hasKey: function () { return !!this.getKey(); },
    canGenerate: function () { return inArtifact() || this.hasKey(); },

    // request: 사용자의 요청 문장, currentCode: 지금 코드(새로 만들 때는 빈 문자열)
    // onCode(html): 코드가 생성되는 동안 계속 불린다.
    // 반환값의 cancel()로 중간에 멈출 수 있다. done은 최종 HTML을 돌려주는 Promise.
    generate: function (request, currentCode, onCode) {
      var controller = new AbortController();
      var run = inArtifact() ? generateWithAccount : generateWithKey;
      return {
        done: run(request, currentCode, onCode, controller),
        cancel: function () { controller.abort(); }
      };
    }
  };
})();
