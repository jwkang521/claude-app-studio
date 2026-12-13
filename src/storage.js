// 앱 프로젝트를 브라우저 localStorage에 저장하고 불러온다.
(function () {
  "use strict";

  var KEY = "app-maker-studio.projects";

  function readAll() {
    try {
      var raw = localStorage.getItem(KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function writeAll(list) {
    localStorage.setItem(KEY, JSON.stringify(list));
  }

  window.AppStore = {
    // 최근에 수정한 앱이 위로 오도록 정렬해 돌려준다.
    list: function () {
      return readAll().sort(function (a, b) { return b.updatedAt - a.updatedAt; });
    },

    get: function (id) {
      return readAll().find(function (p) { return p.id === id; }) || null;
    },

    // 같은 id가 있으면 덮어쓰고, 없으면 새로 추가한다.
    save: function (project) {
      var list = readAll();
      var saved = Object.assign({}, project, { updatedAt: Date.now() });
      var i = list.findIndex(function (p) { return p.id === saved.id; });
      if (i >= 0) list[i] = saved; else list.push(saved);
      writeAll(list);
      return saved;
    },

    remove: function (id) {
      writeAll(readAll().filter(function (p) { return p.id !== id; }));
    }
  };
})();
