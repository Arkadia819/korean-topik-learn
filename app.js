(function () {
  "use strict";
  var DATA = window.TOPIK_DATA || [];
  var state = { level: 1, mode: "vocab", query: "" };

  function load(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }

  var learned = load("topik_learned", {});       // id -> true
  var stats = load("topik_stats", {});           // level -> {right,total}
  var wrongBook = load("topik_wrong", []);       // [{id,level,stem,answer,picked,options}]

  function idOf(d) { return d.level + "|" + d.type + "|" + d.ko; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var koVoice = null;
  function pickVoice() {
    if (!("speechSynthesis" in window)) return;
    var vs = speechSynthesis.getVoices();
    koVoice = vs.filter(function (v) { return v.lang && v.lang.toLowerCase().indexOf("ko") === 0; })[0] || null;
  }
  if ("speechSynthesis" in window) {
    pickVoice();
    speechSynthesis.onvoiceschanged = pickVoice;
  }
  function speak(text, btn) {
    if (!("speechSynthesis" in window)) { alert("当前浏览器不支持语音合成，请换 Chrome 打开"); return; }
    pickVoice();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = "ko-KR"; u.rate = 0.85; u.pitch = 1; u.volume = 1;
    if (koVoice) u.voice = koVoice;
    var old = btn ? btn.textContent : "";
    if (btn) btn.textContent = "🔊 朗读中…";
    u.onend = u.onerror = function () { if (btn) btn.textContent = old; };
    // 安卓 Chrome 在 cancel() 后立刻 speak 会吞掉新语音，先取消、稍等再读
    if (speechSynthesis.speaking || speechSynthesis.pending) {
      speechSynthesis.cancel();
      setTimeout(function () { speechSynthesis.resume(); speechSynthesis.speak(u); }, 120);
    } else {
      speechSynthesis.resume();
      speechSynthesis.speak(u);
    }
    // 安卓长句朗读会自动暂停，定时 resume 保活
    var keep = setInterval(function () {
      if (!speechSynthesis.speaking) { clearInterval(keep); return; }
      speechSynthesis.resume();
    }, 5000);
    setTimeout(function () { clearInterval(keep); }, 60000);
  }

  var $levels = document.getElementById("levels");
  var $cards = document.getElementById("cards");
  var $practice = document.getElementById("practice");
  var $wrong = document.getElementById("wrongbook");
  var $progress = document.getElementById("progress");

  for (var i = 1; i <= 6; i++) {
    var b = document.createElement("button");
    b.textContent = "TOPIK " + i;
    b.dataset.level = i;
    if (i === 1) b.className = "active";
    b.onclick = function () {
      state.level = +this.dataset.level;
      Array.prototype.forEach.call($levels.children, function (x) { x.classList.toggle("active", +x.dataset.level === state.level); });
      showCards();
    };
    $levels.appendChild(b);
  }

  document.querySelectorAll(".mode[data-mode]").forEach(function (btn) {
    btn.onclick = function () {
      state.mode = btn.dataset.mode;
      document.querySelectorAll(".mode[data-mode]").forEach(function (x) { x.classList.toggle("active", x === btn); });
      showCards();
    };
  });
  document.getElementById("search").addEventListener("input", function () {
    state.query = this.value.trim().toLowerCase();
    showCards();
  });
  document.getElementById("btn-practice").onclick = function () { startPractice(null); };
  document.getElementById("btn-wrong").onclick = showWrongBook;

  function levelData() { return DATA.filter(function (d) { return d.level === state.level; }); }

  function showCards() {
    $practice.hidden = true; $wrong.hidden = true; $cards.hidden = false;
    var type = state.mode === "listening" ? "vocab" : state.mode;
    var list = levelData().filter(function (d) { return d.type === type; });
    if (state.query) {
      list = list.filter(function (d) {
        return (d.ko + " " + d.zh + " " + d.romaja + " " + d.example).toLowerCase().indexOf(state.query) >= 0;
      });
    }
    if (!list.length) { $cards.innerHTML = '<p class="empty">没有符合的内容</p>'; renderProgress(); return; }
    $cards.innerHTML = list.map(function (d) {
      var id = idOf(d), listening = state.mode === "listening";
      return '<article class="card">' +
        '<div><span class="ko">' + esc(d.ko) + '</span><span class="romaja">' + esc(d.romaja) + "</span></div>" +
        '<div class="zh' + (listening ? " hidden-zh" : "") + '" title="' + (listening ? "点击显示释义" : "") + '">' + esc(d.zh) + "</div>" +
        (d.grammarNote ? '<div class="note">' + esc(d.grammarNote) + "</div>" : "") +
        '<div class="ex">' + esc(d.example) + '</div><div class="exzh">' + esc(d.exampleZh) + "</div>" +
        '<div class="row"><button class="speak' + (listening ? " big" : "") + '" data-say="' + esc(d.ko) + '">🔊 发音</button>' +
        '<button class="speak" data-say="' + esc(d.example) + '">🔊 例句</button>' +
        '<label class="learned"><input type="checkbox" data-learn="' + esc(id) + '"' + (learned[id] ? " checked" : "") + "> 已学</label></div></article>";
    }).join("");
    bindCards();
    renderProgress();
  }

  function bindCards() {
    $cards.querySelectorAll("[data-say]").forEach(function (btn) {
      btn.onclick = function () { speak(btn.dataset.say, btn); };
    });
    $cards.querySelectorAll("[data-learn]").forEach(function (cb) {
      cb.onchange = function () {
        if (cb.checked) learned[cb.dataset.learn] = true; else delete learned[cb.dataset.learn];
        save("topik_learned", learned); renderProgress();
      };
    });
    $cards.querySelectorAll(".hidden-zh").forEach(function (el) {
      el.onclick = function () { el.classList.remove("hidden-zh"); };
    });
  }

  function renderProgress() {
    var all = levelData();
    var done = all.filter(function (d) { return learned[idOf(d)]; }).length;
    var st = stats[state.level] || { right: 0, total: 0 };
    var acc = st.total ? Math.round(st.right / st.total * 100) + "%（" + st.right + "/" + st.total + "）" : "暂无练习记录";
    var pct = all.length ? Math.round(done / all.length * 100) : 0;
    $progress.innerHTML = "TOPIK " + state.level + " 已学 " + done + "/" + all.length +
      " · 练习正确率 " + acc + " · 错题本 " + wrongBook.length + " 题" +
      '<div class="bar"><i style="width:' + pct + '%"></i></div>';
    document.getElementById("wrong-count").textContent = wrongBook.length ? "(" + wrongBook.length + ")" : "";
  }

  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function pickOptions(pool, answer, key) {
    var opts = [answer];
    shuffle(pool).forEach(function (d) {
      if (opts.length < 4 && opts.indexOf(d[key]) < 0) opts.push(d[key]);
    });
    return shuffle(opts);
  }

  function makeQuestions() {
    var vocab = levelData().filter(function (d) { return d.type === "vocab"; });
    var grammar = levelData().filter(function (d) { return d.type === "grammar"; });
    var qs = [];
    shuffle(vocab).slice(0, 4).forEach(function (d) {
      qs.push({ id: idOf(d), kind: "韩→中选义", stem: "「" + d.ko + "」是什么意思？", answer: d.zh, options: pickOptions(vocab, d.zh, "zh") });
    });
    shuffle(vocab).slice(0, 3).forEach(function (d) {
      qs.push({ id: idOf(d), kind: "中→韩选词", stem: "「" + d.zh + "」用韩语怎么说？", answer: d.ko, options: pickOptions(vocab, d.ko, "ko") });
    });
    shuffle(grammar).slice(0, 3).forEach(function (d) {
      // 语法填空：把例句中与语法点对应的核心词挖空，选项为各语法点名称
      var core = d.ko.replace(/[-~\/()]/g, " ").split(/\s+/).filter(Boolean)[0] || d.ko;
      var stem = d.example.indexOf(core) >= 0 ? d.example.replace(core, "____") : d.example + "（选出所用语法）";
      qs.push({ id: idOf(d), kind: "语法填空", stem: stem + "（" + d.exampleZh + "）", answer: d.ko, options: pickOptions(grammar, d.ko, "ko") });
    });
    return shuffle(qs).slice(0, 10);
  }

  function startPractice(fromWrong) {
    $cards.hidden = true; $wrong.hidden = true; $practice.hidden = false;
    var qs = fromWrong && fromWrong.length
      ? shuffle(fromWrong).slice(0, 10).map(function (w) {
          return { id: w.id, kind: w.kind, stem: w.stem, answer: w.answer, options: shuffle(w.options) };
        })
      : makeQuestions();
    var picked = new Array(qs.length).fill(null);
    $practice.innerHTML = "<h2>TOPIK " + state.level + (fromWrong ? " 错题重练" : " 练习") + "（共 " + qs.length + " 题）</h2>" +
      qs.map(function (q, qi) {
        return '<div class="q"><div class="stem">' + (qi + 1) + ". [" + esc(q.kind) + "] " + esc(q.stem) + "</div>" +
          '<div class="opts">' + q.options.map(function (o) {
            return '<button class="opt" data-q="' + qi + '" data-opt="' + esc(o) + '">' + esc(o) + "</button>";
          }).join("") + "</div></div>";
      }).join("") +
      '<button id="submit-quiz" class="accent">提交答案</button> <button id="back-cards">返回学习</button><div id="quiz-result"></div>';
    $practice.querySelectorAll(".opt").forEach(function (btn) {
      btn.onclick = function () {
        picked[+btn.dataset.q] = btn.dataset.opt;
        $practice.querySelectorAll('[data-q="' + btn.dataset.q + '"]').forEach(function (x) {
          x.classList.toggle("picked", x === btn);
        });
      };
    });
    document.getElementById("back-cards").onclick = showCards;
    document.getElementById("submit-quiz").onclick = function () {
      var right = 0, review = [];
      qs.forEach(function (q, qi) {
        var ok = picked[qi] === q.answer;
        if (ok) right++;
        else {
          review.push(q);
          if (!wrongBook.some(function (w) { return w.id === q.id && w.stem === q.stem; })) {
            wrongBook.push({ id: q.id, level: state.level, kind: q.kind, stem: q.stem, answer: q.answer, options: q.options });
          }
        }
        $practice.querySelectorAll('[data-q="' + qi + '"]').forEach(function (x) {
          x.disabled = true;
          if (x.dataset.opt === q.answer) x.classList.add("right");
          else if (x.dataset.opt === picked[qi]) x.classList.add("wrong");
        });
      });
      save("topik_wrong", wrongBook);
      var st = stats[state.level] || { right: 0, total: 0 };
      st.right += right; st.total += qs.length; stats[state.level] = st;
      save("topik_stats", stats);
      document.getElementById("quiz-result").innerHTML =
        "<h3>得分：" + right + " / " + qs.length + "</h3>" +
        (review.length
          ? "<p>错题回顾（已加入错题本）：</p><ul>" + review.map(function (q) {
              return "<li>" + esc(q.stem) + " → 正确答案：<b>" + esc(q.answer) + "</b></li>";
            }).join("") + "</ul>"
          : "<p>全部答对，太棒了！</p>");
      renderProgress();
      window.scrollTo(0, document.body.scrollHeight);
    };
    window.scrollTo(0, 0);
  }

  function showWrongBook() {
    $cards.hidden = true; $practice.hidden = true; $wrong.hidden = false;
    if (!wrongBook.length) {
      $wrong.innerHTML = "<h2>错题本</h2><p class='empty'>暂无错题，去练习模式做几道题吧。</p><button id='wb-back'>返回学习</button>";
    } else {
      $wrong.innerHTML = "<h2>错题本（" + wrongBook.length + " 题）</h2><ul>" +
        wrongBook.map(function (w, i) {
          return "<li>[TOPIK " + w.level + " · " + esc(w.kind) + "] " + esc(w.stem) +
            " → <b>" + esc(w.answer) + "</b> <button data-del='" + i + "'>已掌握，移除</button></li>";
        }).join("") + "</ul>" +
        "<button id='wb-practice' class='accent'>重复练习错题</button> <button id='wb-clear'>清空错题本</button> <button id='wb-back'>返回学习</button>";
      $wrong.querySelectorAll("[data-del]").forEach(function (btn) {
        btn.onclick = function () { wrongBook.splice(+btn.dataset.del, 1); save("topik_wrong", wrongBook); showWrongBook(); renderProgress(); };
      });
      document.getElementById("wb-practice").onclick = function () { startPractice(wrongBook); };
      document.getElementById("wb-clear").onclick = function () { wrongBook = []; save("topik_wrong", wrongBook); showWrongBook(); renderProgress(); };
    }
    document.getElementById("wb-back").onclick = showCards;
    renderProgress();
  }

  showCards();
})();
