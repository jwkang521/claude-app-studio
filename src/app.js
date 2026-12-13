// 스튜디오 화면: 새 앱 만들기(예제·AI), 목록, 편집, 저장, 미리보기를 연결한다.
(function () {
  "use strict";

  var el = {
    newApp: document.getElementById("new-app"),
    openKey: document.getElementById("open-key"),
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
    frame: document.getElementById("preview-frame"),

    aiForm: document.getElementById("ai-form"),
    aiRequest: document.getElementById("ai-request"),
    aiRun: document.getElementById("ai-run"),
    aiCancel: document.getElementById("ai-cancel"),
    aiStatus: document.getElementById("ai-status"),
    aiNote: document.getElementById("ai-note"),

    newDialog: document.getElementById("new-dialog"),
    templateGrid: document.getElementById("template-grid"),
    newAiRequest: document.getElementById("new-ai-request"),
    newAiRun: document.getElementById("new-ai-run"),

    keyDialog: document.getElementById("key-dialog"),
    keyInput: document.getElementById("key-input"),
    keyRemove: document.getElementById("key-remove"),

    askDialog: document.getElementById("ask-dialog"),
    askText: document.getElementById("ask-text"),
    askNo: document.getElementById("ask-no"),
    askYes: document.getElementById("ask-yes")
  };

  var currentId = null;
  var dirty = false;
  var job = null; // 진행 중인 AI 생성

  function makeId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function setStatus(text) {
    el.status.textContent = text;
  }

  function setAiStatus(text, isError) {
    el.aiStatus.textContent = text;
    el.aiStatus.classList.toggle("error", !!isError);
  }

  // ---- 확인 창 (claude.ai에서는 confirm/alert가 막혀 있어 화면 안에 만든다) ----
  var askResolve = null;
  function ask(message, yesLabel, noLabel) {
    el.askText.textContent = message;
    el.askYes.textContent = yesLabel || "확인";
    el.askNo.textContent = noLabel || "취소";
    el.askNo.hidden = noLabel === null;
    el.askDialog.returnValue = "";
    el.askDialog.showModal();
    return new Promise(function (resolve) { askResolve = resolve; });
  }
  el.askDialog.addEventListener("close", function () {
    if (askResolve) askResolve(el.askDialog.returnValue === "yes");
    askResolve = null;
  });
  function tell(message) { return ask(message, "확인", null); }

  function renderList() {
    var projects = AppStore.list();
    el.list.innerHTML = "";
    el.emptyList.textContent = "아직 만든 앱이 없어요.";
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

  async function confirmLeave() {
    if (job) {
      await tell("AI가 앱을 만드는 중이에요. 끝나거나 멈춘 뒤에 이동해 주세요.");
      return false;
    }
    return !dirty || ask("저장하지 않은 변경 내용이 있어요. 버리고 이동할까요?", "버리고 이동");
  }

  function showProject(p) {
    currentId = p.id;
    el.name.value = p.name;
    el.code.value = p.code;
    dirty = false;
    setStatus("불러왔어요");
    setAiStatus("");
    AppPreview.clear(el.frame);
    showEditor(true);
    renderList();
  }

  async function openProject(id) {
    if (id === currentId || !(await confirmLeave())) return;
    var p = AppStore.get(id);
    if (p) showProject(p);
  }

  // 완성 기준 1: 새 앱 프로젝트를 만든다. 바로 저장해서 목록에도 나타난다.
  // 부르기 전에 confirmLeave로 확인을 받아 둔다.
  function createProject(name, code) {
    var project = AppStore.save({
      id: makeId(),
      name: name,
      code: code,
      createdAt: Date.now()
    });
    showProject(project);
    return project;
  }

  async function createFromTemplate(templateId) {
    if (!(await confirmLeave())) return;
    var t = AppTemplates.get(templateId);
    var sameName = AppStore.list().filter(function (p) { return p.name.indexOf(t.name) === 0; }).length;
    createProject(sameName ? t.name + " " + (sameName + 1) : t.name, t.code);
    AppPreview.run(el.frame, t.code);
    setStatus("'" + t.name + "' 예제로 새 앱을 만들었어요");
    el.name.focus();
    el.name.select();
  }

  async function createWithAi(request) {
    if (!AppAI.canGenerate()) {
      openKeyDialog("AI로 만들려면 먼저 API 키를 넣어 주세요.");
      return;
    }
    if (!(await confirmLeave())) return;
    var name = request.replace(/\s+/g, " ").trim();
    if (name.length > 24) name = name.slice(0, 24) + "…";
    createProject(name, AppTemplates.get("blank").code);
    el.aiRequest.value = request;
    runAi(request, true);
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

  async function deleteProject() {
    if (!currentId || job) return;
    var ok = await ask("'" + (el.name.value || "이름 없는 앱") + "' 앱을 삭제할까요? 되돌릴 수 없어요.", "삭제");
    if (!ok) return;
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

  // ---- AI 생성 ----

  function setBusy(busy) {
    el.editor.classList.toggle("busy", busy);
    el.aiRun.disabled = busy;
    el.aiCancel.hidden = !busy;
    el.code.readOnly = busy;
    el.remove.disabled = busy;
    el.newApp.disabled = busy;
  }

  // isNew: 빈 앱에서 새로 만드는 경우 지금 코드를 보내지 않는다.
  function runAi(request, isNew) {
    if (job) return;
    if (!AppAI.canGenerate()) {
      openKeyDialog("AI로 만들려면 먼저 API 키를 넣어 주세요.");
      return;
    }
    var before = el.code.value;
    var projectId = currentId;
    var started = Date.now();

    setBusy(true);
    setAiStatus("AI가 앱을 만들고 있어요… 복잡한 앱은 몇 분 걸릴 수 있어요.");

    job = AppAI.generate(request, isNew ? "" : before, function (partial) {
      if (currentId !== projectId) return;
      el.code.value = partial;
      el.code.scrollTop = el.code.scrollHeight;
      setAiStatus("AI가 코드를 쓰는 중… (" + partial.length.toLocaleString() + "자)");
    });

    job.done.then(function (html) {
      el.code.value = html;
      saveProject();
      previewProject();
      var sec = Math.round((Date.now() - started) / 1000);
      setAiStatus("완성했어요 (" + sec + "초). 미리보기에서 확인하고, 바꿀 점이 있으면 다시 요청해 보세요.");
      el.aiRequest.value = "";
    }, function (err) {
      el.code.value = before; // 실패하면 원래 코드로 되돌린다.
      setAiStatus(err.message, true);
    }).then(function () {
      job = null;
      setBusy(false);
    });
  }

  // ---- 새 앱 창 ----

  function renderTemplates() {
    el.templateGrid.innerHTML = "";
    AppTemplates.list().forEach(function (t) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "template-card";
      btn.innerHTML = "<span class=\"icon\"></span><strong></strong><small></small>";
      btn.querySelector(".icon").textContent = t.icon;
      btn.querySelector("strong").textContent = t.name;
      btn.querySelector("small").textContent = t.desc;
      btn.addEventListener("click", function () {
        el.newDialog.close();
        createFromTemplate(t.id);
      });
      el.templateGrid.appendChild(btn);
    });
  }

  function openNewDialog() {
    if (job) return;
    el.newAiRequest.value = "";
    el.newDialog.showModal();
  }

  // ---- API 키 창 (파일로 열었을 때만) ----

  var keyDialogNote = null;
  function openKeyDialog(note) {
    el.keyInput.value = AppAI.getKey();
    if (!keyDialogNote) {
      keyDialogNote = document.createElement("p");
      keyDialogNote.className = "muted ai-status error";
      el.keyInput.before(keyDialogNote);
    }
    keyDialogNote.textContent = note || "";
    keyDialogNote.hidden = !note;
    if (el.newDialog.open) el.newDialog.close();
    el.keyDialog.showModal();
    el.keyInput.focus();
  }

  el.keyDialog.addEventListener("close", function () {
    if (el.keyDialog.returnValue === "save") {
      AppAI.setKey(el.keyInput.value);
      setAiStatus(AppAI.hasKey() ? "API 키를 저장했어요." : "");
    }
    el.keyDialog.returnValue = "";
  });

  el.keyRemove.addEventListener("click", function () {
    AppAI.setKey("");
    el.keyInput.value = "";
    el.keyDialog.close();
    setAiStatus("API 키를 지웠어요.");
  });

  // claude.ai에서 열면 API 키가 필요 없으니 키 버튼을 숨기고 안내를 바꾼다.
  function updateAiMode() {
    var account = AppAI.usesAccount();
    el.openKey.hidden = account;
    el.aiNote.textContent = account
      ? "내 Claude 계정으로 만들어요. 처음 한 번은 사용 허락을 물어봐요."
      : "파일로 열었을 때는 ⚙ API 키가 필요해요. claude.ai에서 열면 키 없이 만들 수 있어요.";
  }

  // ---- 이벤트 연결 ----

  el.newApp.addEventListener("click", openNewDialog);
  el.openKey.addEventListener("click", function () { openKeyDialog(""); });
  el.newAiRun.addEventListener("click", function () {
    var request = el.newAiRequest.value.trim();
    if (!request) { el.newAiRequest.focus(); return; }
    el.newDialog.close();
    createWithAi(request);
  });
  el.aiForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var request = el.aiRequest.value.trim();
    if (!request) { el.aiRequest.focus(); return; }
    runAi(request, false);
  });
  el.aiCancel.addEventListener("click", function () { if (job) job.cancel(); });

  el.save.addEventListener("click", saveProject);
  el.preview.addEventListener("click", previewProject);
  el.remove.addEventListener("click", deleteProject);
  el.name.addEventListener("input", markDirty);
  el.code.addEventListener("input", markDirty);

  // Tab 키로 들여쓰기를 넣을 수 있게 한다.
  el.code.addEventListener("keydown", function (e) {
    if (e.key !== "Tab" || el.code.readOnly) return;
    e.preventDefault();
    var s = el.code.selectionStart;
    el.code.setRangeText("  ", s, el.code.selectionEnd, "end");
    markDirty();
  });

  // Ctrl+S로 저장, AI 요청 칸에서 Ctrl+Enter로 보내기.
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      if (!job) saveProject();
    }
  });
  el.aiRequest.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") el.aiForm.requestSubmit();
  });

  window.addEventListener("beforeunload", function (e) {
    if (dirty || job) { e.preventDefault(); e.returnValue = ""; }
  });

  AppStore.onError = function (err) { setStatus(err.message); };

  renderTemplates();
  updateAiMode();
  setTimeout(updateAiMode, 1500);
  el.emptyList.textContent = "불러오는 중…";
  el.newApp.disabled = true;

  AppStore.init().then(function () {
    el.newApp.disabled = false;
    renderList();
    var first = AppStore.list()[0];
    if (first) showProject(first);
  });
})();
