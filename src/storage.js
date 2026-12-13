// 앱 프로젝트를 저장하고 불러온다.
// - claude.ai 아티팩트로 열면: 보는 사람 본인만 읽을 수 있는 Claude 저장소(db)에 저장한다.
// - 파일로 직접 열면: 이 브라우저의 localStorage에 저장한다.
// 화면이 바로 반응하도록 목록은 메모리에 두고, 저장은 뒤에서 한다.
(function () {
  "use strict";

  var LOCAL_KEY = "app-maker-studio.projects";
  var cache = [];
  var backend = null;

  function copy(p) { return Object.assign({}, p); }

  function withTimeout(promise, ms) {
    return Promise.race([
      promise,
      new Promise(function (resolve) { setTimeout(function () { resolve(null); }, ms); })
    ]);
  }

  // ---- localStorage (파일로 열었을 때) ----
  function localBackend() {
    function writeAll() {
      try { localStorage.setItem(LOCAL_KEY, JSON.stringify(cache)); }
      catch (e) { throw new Error("이 브라우저에 저장하지 못했어요."); }
    }
    return {
      kind: "local",
      load: function () {
        try {
          var list = JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]");
          return Promise.resolve(Array.isArray(list) ? list : []);
        } catch (e) {
          return Promise.resolve([]);
        }
      },
      put: function () { return new Promise(function (ok) { writeAll(); ok(); }); },
      del: function () { return new Promise(function (ok) { writeAll(); ok(); }); }
    };
  }

  // ---- Claude 저장소 (아티팩트로 열었을 때) ----
  // 본인 전용 경로 data/users/<id>/<프로젝트 id> 에 앱 하나당 문서 하나로 저장한다.
  function dbBackend(db, userId) {
    var base = "data/users/" + userId;
    var queues = {}; // 같은 문서에는 한 번에 하나씩만 쓴다.
    function enqueue(id, task) {
      var next = (queues[id] || Promise.resolve()).then(task, task);
      queues[id] = next.catch(function () {});
      return next;
    }
    return {
      kind: "claude",
      load: function () {
        return db.collection(base).get().then(function (snap) {
          return snap.docs.map(function (d) { return copy(d.data()); });
        });
      },
      put: function (p) {
        var data = copy(p);
        return enqueue(p.id, function () { return db.doc(base + "/" + p.id).set(data); });
      },
      del: function (p) {
        return enqueue(p.id, function () { return db.doc(base + "/" + p.id).delete(); });
      }
    };
  }

  async function pickBackend() {
    var c = window.claude;
    if (c && typeof c.use === "function") {
      try {
        var db = await withTimeout(c.use("db"), 10000);
        var user = db && await withTimeout(c.use("user"), 10000);
        var id = user && await withTimeout(user.id(), 10000);
        if (db && id) return dbBackend(db, id);
      } catch (e) { /* 아래에서 브라우저 저장으로 */ }
    }
    return localBackend();
  }

  function report(err) {
    if (window.AppStore.onError) window.AppStore.onError(err);
  }

  window.AppStore = {
    onError: null,

    // 처음 한 번 저장된 앱을 모두 불러온다.
    init: async function () {
      backend = await pickBackend();
      try {
        cache = (await backend.load()).filter(function (p) { return p && p.id; });
      } catch (e) {
        cache = [];
        report(new Error("저장된 앱을 불러오지 못했어요. 새로고침해 보세요."));
      }
      return backend.kind;
    },

    kind: function () { return backend ? backend.kind : null; },

    // 최근에 수정한 앱이 위로 오도록 정렬해 돌려준다.
    list: function () {
      return cache.slice().sort(function (a, b) { return b.updatedAt - a.updatedAt; });
    },

    get: function (id) {
      var p = cache.find(function (x) { return x.id === id; });
      return p ? copy(p) : null;
    },

    // 같은 id가 있으면 덮어쓰고, 없으면 새로 추가한다.
    save: function (project) {
      var saved = Object.assign({}, project, { updatedAt: Date.now() });
      var i = cache.findIndex(function (p) { return p.id === saved.id; });
      if (i >= 0) cache[i] = saved; else cache.push(saved);
      backend.put(copy(saved)).catch(function () {
        report(new Error("저장하지 못했어요. 인터넷 연결을 확인하고 다시 저장해 주세요."));
      });
      return copy(saved);
    },

    remove: function (id) {
      var p = cache.find(function (x) { return x.id === id; });
      cache = cache.filter(function (x) { return x.id !== id; });
      if (p) backend.del(p).catch(function () {
        report(new Error("삭제하지 못했어요. 새로고침하면 다시 보일 수 있어요."));
      });
    }
  };
})();
