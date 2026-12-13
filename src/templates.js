// 새 앱을 만들 때 고를 수 있는 예제 템플릿 모음.
// 각 템플릿은 그대로 실행되는 HTML 한 장이다.
(function () {
  "use strict";

  function page(title, css, body, js) {
    return [
      "<!DOCTYPE html>",
      "<html lang=\"ko\">",
      "<head>",
      "  <meta charset=\"UTF-8\">",
      "  <title>" + title + "</title>",
      "  <style>",
      "    body { font-family: sans-serif; margin: 0; padding: 24px; }",
      css,
      "  </style>",
      "</head>",
      "<body>",
      body,
      "  <script>",
      js,
      "  <\/script>",
      "</body>",
      "</html>"
    ].join("\n");
  }

  var templates = [
    {
      id: "blank",
      icon: "📄",
      name: "빈 앱",
      desc: "아무것도 없는 상태에서 시작",
      code: page("빈 앱",
        "",
        "  <h1>내 앱</h1>",
        "    // 여기에 코드를 작성하세요.")
    },
    {
      id: "counter",
      icon: "👆",
      name: "클릭 카운터",
      desc: "버튼을 누르면 숫자가 올라가요",
      code: page("클릭 카운터",
        "    body { display: grid; place-items: center; height: 100vh; padding: 0; text-align: center; }\n" +
        "    button { font-size: 18px; padding: 10px 20px; }",
        "  <div>\n    <h1>안녕하세요!</h1>\n    <button id=\"btn\">눌러 보세요</button>\n    <p id=\"count\">0번 눌렀어요</p>\n  </div>",
        "    let n = 0;\n" +
        "    document.getElementById('btn').onclick = () => {\n" +
        "      n++;\n" +
        "      document.getElementById('count').textContent = n + '번 눌렀어요';\n" +
        "    };")
    },
    {
      id: "calculator",
      icon: "🧮",
      name: "계산기",
      desc: "사칙연산 계산기",
      code: page("계산기",
        "    .calc { width: 260px; margin: 0 auto; }\n" +
        "    #screen { width: 100%; box-sizing: border-box; font-size: 28px; text-align: right; padding: 10px; margin-bottom: 8px; }\n" +
        "    .keys { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }\n" +
        "    .keys button { font-size: 20px; padding: 14px 0; }\n" +
        "    .op { background: #ffe9c7; }",
        "  <div class=\"calc\">\n    <input id=\"screen\" readonly value=\"0\">\n    <div class=\"keys\" id=\"keys\"></div>\n  </div>",
        "    const screen = document.getElementById('screen');\n" +
        "    const keys = ['7','8','9','/','4','5','6','*','1','2','3','-','0','.','=','+','C'];\n" +
        "    let expr = '';\n" +
        "    keys.forEach(k => {\n" +
        "      const b = document.createElement('button');\n" +
        "      b.textContent = k;\n" +
        "      if ('/*-+=C'.includes(k)) b.className = 'op';\n" +
        "      b.onclick = () => press(k);\n" +
        "      document.getElementById('keys').appendChild(b);\n" +
        "    });\n" +
        "    function press(k) {\n" +
        "      if (k === 'C') expr = '';\n" +
        "      else if (k === '=') {\n" +
        "        try { expr = String(Function('return (' + expr + ')')()); } catch (e) { expr = ''; screen.value = '오류'; return; }\n" +
        "      } else expr += k;\n" +
        "      screen.value = expr || '0';\n" +
        "    }")
    },
    {
      id: "todo",
      icon: "✅",
      name: "할 일 목록",
      desc: "할 일을 적고 체크하고 지우기",
      code: page("할 일 목록",
        "    .wrap { max-width: 420px; margin: 0 auto; }\n" +
        "    form { display: flex; gap: 8px; }\n" +
        "    input[type=text] { flex: 1; font-size: 16px; padding: 8px; }\n" +
        "    ul { list-style: none; padding: 0; }\n" +
        "    li { display: flex; align-items: center; gap: 8px; padding: 8px 0; border-bottom: 1px solid #eee; }\n" +
        "    li.done span { text-decoration: line-through; color: #999; }\n" +
        "    li span { flex: 1; }",
        "  <div class=\"wrap\">\n    <h1>할 일</h1>\n    <form id=\"form\"><input id=\"text\" type=\"text\" placeholder=\"할 일을 입력하세요\"><button>추가</button></form>\n    <ul id=\"list\"></ul>\n  </div>",
        "    const todos = [];\n" +
        "    const list = document.getElementById('list');\n" +
        "    document.getElementById('form').onsubmit = e => {\n" +
        "      e.preventDefault();\n" +
        "      const input = document.getElementById('text');\n" +
        "      if (!input.value.trim()) return;\n" +
        "      todos.push({ text: input.value.trim(), done: false });\n" +
        "      input.value = '';\n" +
        "      render();\n" +
        "    };\n" +
        "    function render() {\n" +
        "      list.innerHTML = '';\n" +
        "      todos.forEach((t, i) => {\n" +
        "        const li = document.createElement('li');\n" +
        "        if (t.done) li.className = 'done';\n" +
        "        const check = document.createElement('input');\n" +
        "        check.type = 'checkbox'; check.checked = t.done;\n" +
        "        check.onchange = () => { t.done = check.checked; render(); };\n" +
        "        const span = document.createElement('span'); span.textContent = t.text;\n" +
        "        const del = document.createElement('button'); del.textContent = '삭제';\n" +
        "        del.onclick = () => { todos.splice(i, 1); render(); };\n" +
        "        li.append(check, span, del);\n" +
        "        list.appendChild(li);\n" +
        "      });\n" +
        "    }")
    },
    {
      id: "stopwatch",
      icon: "⏱️",
      name: "스톱워치",
      desc: "시작·멈춤·초기화",
      code: page("스톱워치",
        "    body { text-align: center; }\n" +
        "    #time { font-size: 56px; font-variant-numeric: tabular-nums; margin: 24px 0; }\n" +
        "    button { font-size: 18px; padding: 8px 18px; margin: 0 4px; }",
        "  <h1>스톱워치</h1>\n  <div id=\"time\">00:00.00</div>\n  <button id=\"start\">시작</button>\n  <button id=\"reset\">초기화</button>",
        "    let elapsed = 0, startAt = 0, timer = null;\n" +
        "    const timeEl = document.getElementById('time');\n" +
        "    const startBtn = document.getElementById('start');\n" +
        "    function show(ms) {\n" +
        "      const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60, cs = Math.floor(ms / 10) % 100;\n" +
        "      timeEl.textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0');\n" +
        "    }\n" +
        "    startBtn.onclick = () => {\n" +
        "      if (timer) { clearInterval(timer); timer = null; elapsed += Date.now() - startAt; startBtn.textContent = '시작'; }\n" +
        "      else { startAt = Date.now(); timer = setInterval(() => show(elapsed + Date.now() - startAt), 30); startBtn.textContent = '멈춤'; }\n" +
        "    };\n" +
        "    document.getElementById('reset').onclick = () => {\n" +
        "      clearInterval(timer); timer = null; elapsed = 0; startBtn.textContent = '시작'; show(0);\n" +
        "    };")
    },
    {
      id: "drawing",
      icon: "🎨",
      name: "그림판",
      desc: "마우스로 그리기, 색·굵기 바꾸기",
      code: page("그림판",
        "    .bar { display: flex; gap: 12px; align-items: center; margin-bottom: 8px; }\n" +
        "    canvas { border: 1px solid #ccc; touch-action: none; cursor: crosshair; }",
        "  <div class=\"bar\">\n    <input id=\"color\" type=\"color\" value=\"#222222\">\n    <input id=\"size\" type=\"range\" min=\"1\" max=\"30\" value=\"4\">\n    <button id=\"clear\">지우기</button>\n  </div>\n  <canvas id=\"c\" width=\"600\" height=\"380\"></canvas>",
        "    const c = document.getElementById('c'), ctx = c.getContext('2d');\n" +
        "    let drawing = false;\n" +
        "    ctx.lineCap = 'round'; ctx.lineJoin = 'round';\n" +
        "    c.onpointerdown = e => { drawing = true; ctx.beginPath(); ctx.moveTo(e.offsetX, e.offsetY); };\n" +
        "    c.onpointermove = e => {\n" +
        "      if (!drawing) return;\n" +
        "      ctx.strokeStyle = document.getElementById('color').value;\n" +
        "      ctx.lineWidth = document.getElementById('size').value;\n" +
        "      ctx.lineTo(e.offsetX, e.offsetY); ctx.stroke();\n" +
        "    };\n" +
        "    window.onpointerup = () => { drawing = false; };\n" +
        "    document.getElementById('clear').onclick = () => ctx.clearRect(0, 0, c.width, c.height);")
    },
    {
      id: "dodge",
      icon: "🎮",
      name: "피하기 게임",
      desc: "방향키로 떨어지는 블록 피하기",
      code: page("피하기 게임",
        "    body { text-align: center; }\n" +
        "    canvas { background: #10142a; border-radius: 8px; }",
        "  <p>← → 방향키로 움직여 떨어지는 블록을 피하세요. <b id=\"score\">0</b>점</p>\n  <canvas id=\"g\" width=\"400\" height=\"420\" tabindex=\"0\"></canvas>",
        "    const g = document.getElementById('g'), ctx = g.getContext('2d');\n" +
        "    const keys = {}; let player, blocks, score, over;\n" +
        "    function reset() { player = { x: 180, w: 40 }; blocks = []; score = 0; over = false; }\n" +
        "    window.onkeydown = e => { keys[e.key] = true; if (over && e.key === ' ') reset(); };\n" +
        "    window.onkeyup = e => { keys[e.key] = false; };\n" +
        "    function tick() {\n" +
        "      if (!over) {\n" +
        "        if (keys.ArrowLeft) player.x = Math.max(0, player.x - 6);\n" +
        "        if (keys.ArrowRight) player.x = Math.min(g.width - player.w, player.x + 6);\n" +
        "        if (Math.random() < 0.04 + score / 20000) blocks.push({ x: Math.random() * (g.width - 30), y: -30, v: 2 + Math.random() * 3 + score / 600 });\n" +
        "        blocks.forEach(b => b.y += b.v);\n" +
        "        blocks = blocks.filter(b => b.y < g.height);\n" +
        "        if (blocks.some(b => b.y + 30 > 390 && b.y < 410 && b.x < player.x + player.w && b.x + 30 > player.x)) over = true;\n" +
        "        score++;\n" +
        "        document.getElementById('score').textContent = Math.floor(score / 10);\n" +
        "      }\n" +
        "      ctx.clearRect(0, 0, g.width, g.height);\n" +
        "      ctx.fillStyle = '#5ee6a8'; ctx.fillRect(player.x, 390, player.w, 20);\n" +
        "      ctx.fillStyle = '#ff6b6b'; blocks.forEach(b => ctx.fillRect(b.x, b.y, 30, 30));\n" +
        "      if (over) {\n" +
        "        ctx.fillStyle = '#fff'; ctx.font = '24px sans-serif'; ctx.textAlign = 'center';\n" +
        "        ctx.fillText('게임 끝! 스페이스바로 다시 시작', g.width / 2, g.height / 2);\n" +
        "      }\n" +
        "      requestAnimationFrame(tick);\n" +
        "    }\n" +
        "    reset(); g.focus(); tick();")
    }
  ];

  window.AppTemplates = {
    list: function () { return templates.slice(); },
    get: function (id) {
      return templates.find(function (t) { return t.id === id; }) || templates[0];
    }
  };
})();
