// 스튜디오 화면: 새 앱 만들기, 목록, 편집, 저장, 미리보기를 연결한다.
(function () {
  "use strict";

  var STARTER_CODE = [
    "<!DOCTYPE html>",
    "<html lang=\"ko\">",
    "<head>",
    "  <meta charset=\"UTF-8\">",
    "  <style>",
    "    body { font-family: sans-serif; display: grid; place-items: center; height: 100vh; margin: 0; }",
    "    button { font-size: 18px; padding: 10px 20px; }",
    "  </style>",
    "</head>",
    "<body>",
    "  <div>",
    "    <h1>안녕하세요!</h1>",
    "    <button id=\"btn\">눌러 보세요</button>",
    "    <p id=\"count\">0번 눌렀어요</p>",
    "  </div>",
    "  <script>",
    "    let n = 0;",
    "    document.getElementById('btn').onclick = () => {",
    "      n++;",
    "      document.getElementById('count').textContent = n + '번 눌렀어요';",
    "    };",
    "  <\/script>",
    "</body>",
    "</html>"
  ].join("\n");

  var el = {
    newApp: document.getElementById("new-app"),
    list: document.getElementById("project-list"),
    emptyList: document.getElementById("empty-list"),
    welcome: document.getElementById("welcome"),
    editor: document.getElementById("editor"),
    name: document.getElementById("app-name"),
    code: document.getElementById("app-code"),
    save: document.getElementById("save-app"),
    preview: document.getElementById("preview-app"),
    remove: document.getElementById("delete-app"),
    status: document.getElementById("save-status"),
    frame: document.getElementById("preview-frame")
  };

  var currentId = null;
  var dirty = false;

  function makeId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function setStatus(text) {
    el.status.textContent = text;
  }

  function renderList() {
    var projects = AppStore.list();
    el.list.innerHTML = "";
    el.emptyList.hidden = projects.length > 0;

    projects.forEach(function (p) {
      var li = document.createElement("li");
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = p.name || "이름 없는 앱";
      btn.title = p.name || "이름 없는 앱";
      if (p.id === currentId) btn.setAttribute("aria-current", "true");
      btn.addEventListener("click", function () { openProject(p.id); });
      li.appendChild(btn);
      el.list.appendChild(li);
    });
  }

  function showEditor(show) {
    el.editor.hidden = !show;
    el.welcome.hidden = show;
  }

  function confirmLeave() {
    return !dirty || confirm("저장하지 않은 변경 내용이 있어요. 버리고 이동할까요?");
  }

  function openProject(id) {
    if (id === currentId || !confirmLeave()) return;
    var p = AppStore.get(id);
    if (!p) return;
    currentId = p.id;
    el.name.value = p.name;
    el.code.value = p.code;
    dirty = false;
    setStatus("불러왔어요");
    AppPreview.clear(el.frame);
    showEditor(true);
    renderList();
  }

  // 완성 기준 1: 새 앱 프로젝트를 만든다. 바로 저장해서 목록에도 나타난다.
  function createProject() {
    if (!confirmLeave()) return;
    var count = AppStore.list().length + 1;
    var project = AppStore.save({
      id: makeId(),
      name: "새 앱 " + count,
      code: STARTER_CODE,
      createdAt: Date.now()
    });
    currentId = null;
    dirty = false;
    openProject(project.id);
    setStatus("새 앱을 만들었어요");
    el.name.focus();
    el.name.select();
  }

  // 완성 기준 2: 이름과 코드를 저장한다.
  function saveProject() {
    if (!currentId) return;
    var existing = AppStore.get(currentId) || {};
    AppStore.save(Object.assign(existing, {
      id: currentId,
      name: el.name.value.trim() || "이름 없는 앱",
      code: el.code.value
    }));
    dirty = false;
    setStatus("저장했어요 " + new Date().toLocaleTimeString("ko-KR"));
    renderList();
  }

  // 완성 기준 3: 지금 편집 중인 코드를 미리보기 창에서 실행한다.
  function previewProject() {
    AppPreview.run(el.frame, el.code.value);
  }

  function deleteProject() {
    if (!currentId) return;
    if (!confirm("'" + (el.name.value || "이름 없는 앱") + "' 앱을 삭제할까요? 되돌릴 수 없어요.")) return;
    AppStore.remove(currentId);
    currentId = null;
    dirty = false;
    AppPreview.clear(el.frame);
    showEditor(false);
    renderList();
  }

  function markDirty() {
    dirty = true;
    setStatus("저장 안 됨");
  }

  el.newApp.addEventListener("click", createProject);
  el.save.addEventListener("click", saveProject);
  el.preview.addEventListener("click", previewProject);
  el.remove.addEventListener("click", deleteProject);
  el.name.addEventListener("input", markDirty);
  el.code.addEventListener("input", markDirty);

  // Tab 키로 들여쓰기를 넣을 수 있게 한다.
  el.code.addEventListener("keydown", function (e) {
    if (e.key !== "Tab") return;
    e.preventDefault();
    var s = el.code.selectionStart;
    el.code.setRangeText("  ", s, el.code.selectionEnd, "end");
    markDirty();
  });

  // Ctrl+S로 저장한다.
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      saveProject();
    }
  });

  window.addEventListener("beforeunload", function (e) {
    if (dirty) { e.preventDefault(); e.returnValue = ""; }
  });

  renderList();
  var first = AppStore.list()[0];
  if (first) openProject(first.id);
})();
