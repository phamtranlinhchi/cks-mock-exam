const $ = (id) => document.getElementById(id);
let exam = 0,
  index = 0,
  orders = {},
  seconds = 7200,
  ticker = null;
const key = (a, b) => 'cks-mock-v2-' + a + '-' + b;
const store = (a, b, v) =>
  localStorage.setItem(key(a, b), JSON.stringify(v));
const load = (a, b, def) => {
  try {
    let s = localStorage.getItem(key(a, b));
    return s === null ? def : JSON.parse(s);
  } catch {
    return def;
  }
};
const statuses = () => load(exam, 'statuses', {});
const order = () =>
  orders[exam] ||
  (orders[exam] = load(
    exam,
    'order',
    EXAMS[exam].questions.map((_, i) => i),
  ));
const current = () => EXAMS[exam].questions[order()[index]];
const escapeText = (s) => String(s || '').trim();
function updateGlobal() {
  $('totalExams').textContent = EXAMS.length;
  $('totalQuestions').textContent = EXAMS.reduce(
    (s, x) => s + x.questions.length,
    0,
  );
  $('completedGlobal').textContent = EXAMS.reduce(
    (s, x, i) =>
      s +
      Object.values(load(i, 'statuses', {})).filter((z) => z === 'done')
        .length,
    0,
  );
}
function drawTabs() {
  $('tabs').innerHTML = '';
  EXAMS.forEach((e, i) => {
    let b = document.createElement('button');
    b.className = 'tab' + (exam === i ? ' active' : '');
    b.textContent = e.name + ' · ' + e.questions.length + ' câu';
    b.onclick = () => {
      exam = i;
      index = 0;
      $('search').value = '';
      draw();
    };
    $('tabs').append(b);
  });
}
function drawNav() {
  let box = $('nav');
  box.innerHTML = '';
  const filter = $('search').value.toLowerCase();
  const questionStatuses = statuses();
  let visible = 0;
  order().forEach((idx, i) => {
    let q = EXAMS[exam].questions[idx];
    if (
      filter &&
      !(
        q.task +
        ' ' +
        q.solution +
        ' ' +
        q.n +
        ' ' +
        q.guide.keywords +
        ' ' +
        q.guide.title +
        ' ' +
        q.guide.tip
      )
        .toLowerCase()
        .includes(filter)
    )
      return;
    visible++;
    let b = document.createElement('button');
    b.className =
      'qnav' +
      (i === index ? ' active' : '') +
      (questionStatuses[q.n] ? ' ' + questionStatuses[q.n] : '');
    b.textContent = q.n;
    b.title = 'Câu ' + q.n;
    b.onclick = () => {
      index = i;
      draw();
    };
    box.append(b);
  });
  if (!visible) box.textContent = 'Không có kết quả';
  let completed = Object.values(questionStatuses).filter(
    (v) => v === 'done',
  ).length;
  let pts = EXAMS[exam].questions
      .filter((q) => questionStatuses[q.n] === 'done')
      .reduce((a, q) => a + (parseInt(q.weight) || 0), 0),
    total = EXAMS[exam].questions.reduce(
      (a, q) => a + (parseInt(q.weight) || 0),
      0,
    );
  $('progressText').textContent =
    completed +
    '/' +
    EXAMS[exam].questions.length +
    ' · ' +
    pts +
    '/' +
    total +
    'đ';
  $('progressFill').style.width =
    (100 * completed) / EXAMS[exam].questions.length + '%';
}
function draw() {
  let e = EXAMS[exam],
    q = current();
  drawTabs();
  $('examTitle').textContent = e.name;
  $('examDescription').textContent =
    e.questions.length + ' lab · nhiều chủ đề · tự luyện thực hành';
  $('position').textContent =
    'Câu ' + q.n + ' · ' + (index + 1) + '/' + e.questions.length;
  $('weight').textContent = q.weight
    ? 'Weight ' + q.weight
    : 'Practical lab';
  $('questionTitle').textContent =
    'Question ' + q.n + ' — ' + q.guide.title;
  drawGuide(q);
  $('task').textContent = escapeText(q.task);
  $('solution').textContent =
    escapeText(q.solution) || 'Không có lời giải trong nguồn.';
  $('checks').textContent = escapeText(q.checks);
  $('checkArea').classList.toggle('hide', !q.checks.trim());
  $('answer').open = false;
  drawNav();
  updateGlobal();
  $('prev').disabled = index === 0;
  $('next').disabled = index === e.questions.length - 1;
}
function drawGuide(q) {
  let g = q.guide;
  $('guide').open = false;
  let box = $('docLinks');
  box.replaceChildren();
  [[g.title, g.url, g.status], ...g.extra].forEach(
    ([title, url, status]) => {
      let p = document.createElement('p'),
        a = document.createElement('a'),
        span = document.createElement('span');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = title;
      span.className = status === 'Được phép' ? 'allowed' : 'conditional';
      span.textContent = ' — ' + status;
      p.append(a, span);
      box.append(p);
    },
  );
  $('keywords').textContent = g.keywords;
  $('cliHelp').textContent = g.cli;
  $('memorize').textContent = g.memorize;
  $('guideTip').textContent = g.tip;
  $('specificTip').textContent = g.specific || '';
  $('specificTip').classList.toggle('hide', !g.specific);
}
async function copyText(t, b) {
  try {
    await navigator.clipboard.writeText(t);
  } catch {
    let a = document.createElement('textarea');
    a.value = t;
    document.body.append(a);
    a.select();
    document.execCommand('copy');
    a.remove();
  }
  let old = b.textContent;
  b.textContent = '✓ Đã sao chép';
  setTimeout(() => (b.textContent = old), 1200);
}
$('copyHelp').onclick = () =>
  copyText(current().guide.cli, $('copyHelp'));
function mark(v) {
  let s = statuses();
  if (v) s[current().n] = v;
  else delete s[current().n];
  store(exam, 'statuses', s);
  drawNav();
  updateGlobal();
}
$('markDone').onclick = () => mark('done');
$('markReview').onclick = () => mark('review');
$('markTodo').onclick = () => mark(null);
$('prev').onclick = () => {
  index = Math.max(0, index - 1);
  draw();
};
$('next').onclick = () => {
  index = Math.min(order().length - 1, index + 1);
  draw();
};
$('search').oninput = drawNav;
$('shuffle').onclick = () => {
  let a = [...order()];
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  orders[exam] = a;
  store(exam, 'order', a);
  index = 0;
  draw();
};
$('resetOrder').onclick = () => {
  orders[exam] = EXAMS[exam].questions.map((_, i) => i);
  store(exam, 'order', orders[exam]);
  index = 0;
  draw();
};
$('resetProgress').onclick = () => {
  if (confirm('Xóa trạng thái đã làm/cần ôn lại của đề hiện tại?')) {
    store(exam, 'statuses', {});
    draw();
  }
};
$('copySolution').onclick = () =>
  copyText(current().solution, $('copySolution'));
function timeStr(n) {
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
}
$('timer').onclick = () => {
  if (ticker) {
    clearInterval(ticker);
    ticker = null;
    $('timer').textContent = '▶ Tiếp tục ' + timeStr(seconds);
  } else {
    ticker = setInterval(() => {
      seconds = Math.max(0, seconds - 1);
      $('timer').textContent = '⏸ ' + timeStr(seconds);
      if (!seconds) {
        clearInterval(ticker);
        ticker = null;
        alert('Hết giờ luyện đề!');
      }
    }, 1000);
    $('timer').textContent = '⏸ ' + timeStr(seconds);
  }
};
document.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName))
    return;
  if (e.key === 'ArrowRight' && index < order().length - 1) {
    index++;
    draw();
  }
  if (e.key === 'ArrowLeft' && index > 0) {
    index--;
    draw();
  }
});
draw();
