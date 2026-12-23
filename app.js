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

function restoreLastQuestion() {
  const saved = load('view', 'question', null);
  if (!saved) return;

  const examIndex = EXAMS.findIndex((entry) => entry.name === saved.examName);
  if (examIndex < 0) return;

  exam = examIndex;
  const questions = EXAMS[exam].questions;
  index = Math.max(0, order().findIndex(
    (questionIndex) => questions[questionIndex]?.n === saved.questionNumber,
  ));
}

const escapeText = (s) => String(s || '').trim();
const normalizeSearch = (text) =>
  text.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
const labelKey = (label) => label.toLocaleLowerCase('vi');
const cleanLabel = (label) => label.trim().replace(/\s+/g, ' ');
const selectedResults = new Set();
let visibleResults = [];
const personalDrafts = new Map();
const personalKey = (field, question) => field + '-' + question.n;
const readPersonal = (examIndex, field, question, fallback) => {
  const name = personalKey(field, question);
  return personalDrafts.get(key(examIndex, name)) ?? load(examIndex, name, fallback);
};
const personalLabelsFor = (examIndex, question) =>
  readPersonal(examIndex, 'labels', question, []);
const labelsFor = (examIndex, question) => {
  const topics = question.topics ?? [];
  const topicKeys = new Set(topics.map(labelKey));
  return [...topics, ...personalLabelsFor(examIndex, question).filter(
    (label) => !topicKeys.has(labelKey(label)),
  )];
};
const noteFor = (examIndex, question) => readPersonal(examIndex, 'note', question, '');
const questionEntries = EXAMS.flatMap((test, examIndex) =>
  test.questions.map((question, questionIndex) => ({
    examIndex,
    questionIndex,
    question,
    text: normalizeSearch([
      test.name, 'Câu ' + question.n, 'Question ' + question.n,
      question.task, question.solution, question.checks, question.guide.title,
      question.guide.keywords, question.guide.tip,
    ].join(' ')),
  })),
);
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
      draw();
    };
    $('tabs').append(b);
  });
}
function drawNav() {
  let box = $('nav');
  box.innerHTML = '';
  const questionStatuses = statuses();
  order().forEach((idx, i) => {
    const q = EXAMS[exam].questions[idx];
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
  const progress = completed + '/' + EXAMS[exam].questions.length;
  $('progressText').textContent = total
    ? progress + ' · ' + pts + '/' + total + 'đ'
    : progress;
  $('progressFill').style.width =
    (100 * completed) / EXAMS[exam].questions.length + '%';
}
const questionShare = new Intl.NumberFormat('vi', {
  style: 'percent',
  maximumFractionDigits: 1,
});

const examDomains = [
  {
    key: 'cluster-setup',
    name: 'Cluster Setup',
    weight: 15,
    color: '#527ce1',
    topics: 'NetworkPolicy, CIS benchmarks with kube-bench, Ingress TLS, node metadata and endpoint protection, and binary verification.',
  },
  {
    key: 'cluster-hardening',
    name: 'Cluster Hardening',
    weight: 15,
    color: '#16a19a',
    topics: 'RBAC, ServiceAccount permissions and tokens, restricted Kubernetes API access, and Kubernetes upgrades.',
  },
  {
    key: 'system-hardening',
    name: 'System Hardening',
    weight: 10,
    color: '#e2b545',
    topics: 'Host attack surface reduction, least privilege, restricted network access, AppArmor, and seccomp.',
  },
  {
    key: 'microservice-vulnerabilities',
    name: 'Minimize Microservice Vulnerabilities',
    weight: 20,
    color: '#9462cb',
    topics: 'Pod Security Standards, Kubernetes Secrets, workload isolation with sandboxes or RuntimeClass, and pod-to-pod encryption with Cilium or Istio.',
  },
  {
    key: 'supply-chain',
    name: 'Supply Chain Security',
    weight: 20,
    color: '#e17b62',
    topics: 'Minimal base images, SBOM/SPDX, CI/CD and registries, artifact signing and verification, and static analysis with Kubesec or KubeLinter.',
  },
  {
    key: 'runtime-security',
    name: 'Monitoring, Logging and Runtime Security',
    weight: 20,
    color: '#78a94e',
    topics: 'Anomaly detection with tools such as Falco, runtime incident investigation, immutable containers, and Kubernetes audit logging.',
  },
];

const hidePieTooltip = () => {
  $('examPieTooltip').hidden = true;
};

function showPieTooltip(event, slices) {
  const pie = event.currentTarget.getBoundingClientRect();
  const x = event.clientX - (pie.left + pie.width / 2);
  const y = event.clientY - (pie.top + pie.height / 2);
  if (event.pointerType === 'touch' || Math.hypot(x, y) > pie.width / 2) {
    hidePieTooltip();
    return;
  }

  const angle = (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360;
  const position = angle / 3.6;
  const slice = slices.find(({ start, end }) => position >= start && position < end);
  if (!slice) {
    hidePieTooltip();
    return;
  }

  const tooltip = $('examPieTooltip');
  $('examPieTooltipTitle').textContent = slice.name;
  $('examPieTooltipValue').textContent = slice.detail;
  tooltip.style.setProperty('--swatch', slice.color);
  tooltip.hidden = false;

  const gap = 12;
  const left = Math.max(gap, Math.min(event.clientX + gap, window.innerWidth - tooltip.offsetWidth - gap));
  const below = event.clientY + gap;
  const top = below + tooltip.offsetHeight <= window.innerHeight - gap
    ? below
    : Math.max(gap, event.clientY - gap - tooltip.offsetHeight);
  tooltip.style.left = left + 'px';
  tooltip.style.top = top + 'px';
}

function openQuestion(examIndex, questionIndex) {
  exam = examIndex;
  index = order().indexOf(questionIndex);
  draw();
  $('questionTitle').focus();
}

function coverageQuestionLinks(entries) {
  const links = document.createElement('div');
  links.className = 'coverage-question-links';
  for (const { examIndex, questionIndex, question } of entries) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'coverage-question-link';
    button.textContent = question.n;
    button.title = question.guide.title;
    button.setAttribute('aria-label', 'Mở câu ' + question.n + ' · ' + question.guide.title);
    button.onclick = () => openQuestion(examIndex, questionIndex);
    links.append(button);
  }
  return links;
}

function drawCoveragePie(pie, legend, values, total, questionGroups) {
  hidePieTooltip();
  let cumulative = 0;
  const slices = examDomains.map(({ name, color, topics }, i) => {
    const value = values[i];
    const start = 100 * cumulative / total;
    cumulative += value;
    const percent = questionShare.format(value / total);
    const count = questionGroups ? value + '/' + total + ' câu' : '';
    const detail = count ? percent + ' · ' + count : percent + ' tỷ trọng điểm';
    return { name, color, topics, start, end: 100 * cumulative / total, percent, count, detail };
  });
  const stops = slices.map(({ color, start, end }) => color + ' ' + start + '% ' + end + '%');
  const entries = slices.map(({ name, color, topics, percent, count }, i) => {
    const item = document.createElement('li');
    item.style.setProperty('--swatch', color);
    const label = document.createElement('span');
    label.textContent = name;
    const share = document.createElement('strong');
    share.className = 'exam-pie-value';
    share.textContent = percent;
    if (count) {
      const countLabel = document.createElement('small');
      countLabel.textContent = count;
      share.append(countLabel);
    }
    const description = document.createElement('span');
    description.className = 'exam-pie-description';
    description.textContent = topics;
    item.append(label, share, description);
    if (questionGroups?.[i].length) item.append(coverageQuestionLinks(questionGroups[i]));
    return item;
  });
  pie.style.setProperty('--pie-fill', 'conic-gradient(' + stops.join(', ') + ')');
  pie.onpointermove = (event) => showPieTooltip(event, slices);
  pie.onpointerleave = hidePieTooltip;
  pie.onpointercancel = hidePieTooltip;
  legend.replaceChildren(...entries);
}

function drawExamCoverage(activeExam) {
  const topicTable = $('examTopicShares');
  if (topicTable.dataset.exam === activeExam.name) return;
  topicTable.dataset.exam = activeExam.name;

  const questions = questionEntries.filter(({ examIndex }) => examIndex === exam);
  const total = questions.length;
  const byNumber = new Map(questions.map((entry) => [entry.question.n, entry]));
  const groups = examDomains.map(({ key }) =>
    (activeExam.domainQuestions?.[key] ?? []).map((number) => byNumber.get(number)).filter(Boolean),
  );

  $('currentCoverageTitle').textContent = activeExam.name + ' · ' + total + ' câu';
  drawCoveragePie(
    $('currentCoveragePie'), $('currentCoverageLegend'), groups.map((group) => group.length), total, groups,
  );

  const questionsByTopic = new Map();
  for (const entry of questions) {
    for (const topic of new Set(entry.question.topics)) {
      if (!questionsByTopic.has(topic)) questionsByTopic.set(topic, []);
      questionsByTopic.get(topic).push(entry);
    }
  }
  const topics = [...questionsByTopic].sort(([a, entriesA], [b, entriesB]) =>
    entriesB.length - entriesA.length || a.localeCompare(b),
  );
  topicTable.replaceChildren();
  for (const [topic, entries] of topics) {
    const count = entries.length;
    const row = topicTable.insertRow();
    const label = document.createElement('th');
    label.scope = 'row';
    label.textContent = topic;
    label.append(coverageQuestionLinks(entries));
    row.append(label);
    row.insertCell().textContent = count + '/' + total + ' (' + questionShare.format(count / total) + ')';
  }
}

function draw() {
  let e = EXAMS[exam],
    q = current();
  drawTabs();
  drawExamCoverage(e);
  $('examTitle').textContent = e.name;
  $('examDescription').textContent =
    e.description ?? e.questions.length + ' lab · nhiều chủ đề · tự luyện thực hành';
  $('position').textContent =
    'Câu ' + q.n + ' · ' + (index + 1) + '/' + e.questions.length;
  $('weight').textContent = q.weight
    ? 'Weight ' + q.weight
    : 'Practical lab';

  const domain = examDomains.find(({ key }) => e.domainQuestions?.[key]?.includes(q.n));
  $('questionDomain').textContent = domain?.name ?? '';
  $('questionDomain').hidden = !domain;
  $('questionTitle').textContent =
    'Question ' + q.n + ' — ' + q.guide.title;
  drawGuide(q);
  drawPersonal(q);
  drawSearch();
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

  try {
    store('view', 'question', { examName: e.name, questionNumber: q.n });
  } catch {
    // Question navigation still works when browser storage is unavailable.
  }
}
function syncSearchSelection() {
  const count = selectedResults.size;
  const all = $('selectAllResults');
  all.checked = count > 0 && count === visibleResults.length;
  all.indeterminate = count > 0 && count < visibleResults.length;
  $('selectionCount').textContent = 'Đã chọn ' + count + ' câu';
  $('applyBulkLabel').disabled = count === 0;
}

function drawSearch() {
  const query = normalizeSearch($('search').value).trim();
  const filter = normalizeSearch($('labelFilter').value).trim();
  const exactLabel = filter && Array.from($('labelSuggestions').options).some(
    (option) => normalizeSearch(option.value) === filter,
  );
  const results = $('searchResults');
  results.replaceChildren();
  results.hidden = true;
  $('bulkLabelForm').hidden = true;
  if (!query && !filter) {
    $('searchCount').textContent = '';
    visibleResults = [];
    selectedResults.clear();
    return;
  }

  const terms = query ? query.split(/\s+/) : [];
  const currentOnly = $('searchScope').value === 'current';
  visibleResults = questionEntries.filter(({ examIndex, question, text }) => {
    if (currentOnly && examIndex !== exam) return false;
    const labels = labelsFor(examIndex, question);
    if (filter && !labels.some((label) => {
      const name = normalizeSearch(label);
      return exactLabel ? name === filter : name.includes(filter);
    })) return false;
    const personalText = terms.length
      ? normalizeSearch([noteFor(examIndex, question), ...labels].join(' '))
      : '';
    return terms.every((term) => text.includes(term) || personalText.includes(term));
  });

  const visible = new Set(visibleResults);
  for (const entry of selectedResults) {
    if (!visible.has(entry)) selectedResults.delete(entry);
  }
  syncSearchSelection();
  $('searchCount').textContent = visible.size
    ? visible.size + ' câu hỏi'
    : 'Không tìm thấy câu hỏi phù hợp.';
  results.hidden = visible.size === 0;
  $('bulkLabelForm').hidden = results.hidden;
  for (const entry of visibleResults) {
    const { examIndex, questionIndex, question } = entry;
    const item = document.createElement('li');
    const select = document.createElement('label');
    const checkbox = document.createElement('input');
    const button = document.createElement('button');
    const title = document.createElement('strong');
    const location = document.createElement('span');
    button.type = 'button';
    button.className = 'btn search-result';
    title.textContent = question.guide.title;
    location.className = 'meta';
    location.textContent = EXAMS[examIndex].name + ' · Câu ' + question.n;
    select.className = 'select-result';
    checkbox.type = 'checkbox';
    checkbox.checked = selectedResults.has(entry);
    checkbox.setAttribute('aria-label', 'Chọn ' + location.textContent + ' · ' + title.textContent);
    checkbox.onchange = () => {
      if (checkbox.checked) selectedResults.add(entry);
      else selectedResults.delete(entry);
      syncSearchSelection();
    };
    select.append(checkbox);
    if (examIndex === exam && question === current()) {
      button.setAttribute('aria-current', 'true');
    }
    button.onclick = () => openQuestion(examIndex, questionIndex);
    button.append(title, location);
    item.append(select, button);
    results.append(item);
  }
}

function refreshLabelOptions() {
  const labels = new Map();
  for (const { examIndex, question } of questionEntries) {
    for (const label of labelsFor(examIndex, question)) {
      const id = labelKey(label);
      if (!labels.has(id) || question.topics?.includes(label)) labels.set(id, label);
    }
  }

  const sortedLabels = [...labels.values()].sort((a, b) => a.localeCompare(b, 'vi'));
  $('labelSuggestions').replaceChildren(...sortedLabels.map((label) => new Option(label, label)));
}

function updatePersonalStatus(field, question, message = '') {
  const hasDraft = personalDrafts.has(key(exam, personalKey(field, question)));
  const status = $(field === 'note' ? 'personalStatus' : 'questionLabelStatus');
  const text = hasDraft
    ? 'Trình duyệt chưa lưu được. Thay đổi chỉ có trong trang đang mở.'
    : message;
  if (status.textContent !== text) status.textContent = text;
}

function savePersonal(examIndex, field, question, value) {
  const name = personalKey(field, question);
  const storageKey = key(examIndex, name);
  try {
    if (value.length) store(examIndex, name, value);
    else localStorage.removeItem(storageKey);
    personalDrafts.delete(storageKey);
    return true;
  } catch {
    personalDrafts.set(storageKey, value);
    return false;
  }
}

function addQuestionLabel(examIndex, question, label) {
  const matches = (existing) => labelKey(existing) === labelKey(label);
  if (question.topics?.some(matches)) return 'unchanged';

  const labels = personalLabelsFor(examIndex, question);
  const duplicate = labels.some(matches);
  if (duplicate && !personalDrafts.has(key(examIndex, personalKey('labels', question)))) {
    return 'unchanged';
  }
  const updated = duplicate ? labels : [...labels, label];
  return savePersonal(examIndex, 'labels', question, updated) ? 'saved' : 'draft';
}

function refreshQuestionLabels() {
  drawQuestionLabels(current());
  refreshLabelOptions();
  drawSearch();
}

function setLabelFormOpen(open) {
  $('labelForm').hidden = !open;
  const trigger = $('toggleLabelForm');
  trigger.hidden = open;
  trigger.setAttribute('aria-expanded', String(open));
}

function drawQuestionLabels(question) {
  const list = $('questionTopics');
  list.replaceChildren();
  for (const label of labelsFor(exam, question)) {
    const item = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = label;
    item.append(name);
    if (!question.topics?.includes(label)) {
      item.className = 'question-topic-custom';
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'question-label-remove';
      remove.textContent = '×';
      remove.setAttribute('aria-label', 'Xóa nhãn ' + label);
      remove.onclick = () => {
        savePersonal(exam, 'labels', question, personalLabelsFor(exam, question).filter(
          (existing) => labelKey(existing) !== labelKey(label),
        ));
        updatePersonalStatus('labels', question);
        refreshQuestionLabels();
        $($('labelForm').hidden ? 'toggleLabelForm' : 'questionLabel').focus();
      };
      item.append(remove);
    }
    list.append(item);
  }
}

function drawPersonal(question) {
  $('questionNote').value = noteFor(exam, question);
  $('questionLabel').value = '';
  setLabelFormOpen(false);
  drawQuestionLabels(question);
  updatePersonalStatus('note', question);
  updatePersonalStatus('labels', question);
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
function updateSearchCriteria() {
  $('bulkLabelStatus').textContent = '';
  drawSearch();
}

$('search').oninput = updateSearchCriteria;
$('searchScope').onchange = updateSearchCriteria;
$('labelFilter').oninput = updateSearchCriteria;
$('selectAllResults').onchange = (event) => {
  const checked = event.target.checked;
  selectedResults.clear();
  if (checked) {
    for (const entry of visibleResults) selectedResults.add(entry);
  }
  for (const checkbox of $('searchResults').querySelectorAll('input[type="checkbox"]')) {
    checkbox.checked = checked;
  }
  syncSearchSelection();
};
$('bulkLabelForm').onsubmit = (event) => {
  event.preventDefault();
  const input = $('bulkLabel');
  const label = cleanLabel(input.value);
  if (!label || !selectedResults.size) return;

  const counts = { saved: 0, unchanged: 0, draft: 0 };
  for (const entry of selectedResults) {
    const outcome = addQuestionLabel(entry.examIndex, entry.question, label);
    counts[outcome]++;
    if (outcome !== 'draft') selectedResults.delete(entry);
  }

  const message = [];
  if (counts.saved) message.push('Đã gán nhãn cho ' + counts.saved + ' câu.');
  if (counts.unchanged) message.push(counts.unchanged + ' câu đã có nhãn này.');
  if (counts.draft) {
    message.push(counts.draft + ' câu chưa lưu được vào trình duyệt. Hãy thử gán lại.');
  } else {
    input.value = '';
  }
  $('bulkLabelStatus').textContent = message.join(' ');
  updatePersonalStatus('labels', current());
  refreshQuestionLabels();
  input.focus();
};
$('questionNote').oninput = () => {
  const question = current();
  savePersonal(exam, 'note', question, $('questionNote').value);
  updatePersonalStatus('note', question, 'Đã lưu trên trình duyệt.');
  drawSearch();
};
$('toggleLabelForm').onclick = () => {
  setLabelFormOpen(true);
  $('questionLabel').focus();
};
document.addEventListener('pointerdown', (event) => {
  const form = $('labelForm');
  if (!form.hidden && !form.contains(event.target)) setLabelFormOpen(false);
});
$('labelForm').onsubmit = (event) => {
  event.preventDefault();
  const input = $('questionLabel');
  const label = cleanLabel(input.value);
  if (!label) return;
  const question = current();
  const result = addQuestionLabel(exam, question, label);
  updatePersonalStatus('labels', question, result === 'unchanged'
    ? 'Câu hỏi đã có nhãn này.'
    : '');
  if (result !== 'unchanged') refreshQuestionLabels();
  if (result === 'saved') {
    input.value = '';
    setLabelFormOpen(false);
    $('toggleLabelForm').focus();
  } else {
    input.select();
  }
};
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
  if (e.key === 'Escape' && !$('labelForm').hidden) {
    e.preventDefault();
    setLabelFormOpen(false);
    $('toggleLabelForm').focus();
    return;
  }
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName))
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
document.addEventListener('scroll', hidePieTooltip, true);
window.addEventListener('resize', hidePieTooltip);
drawCoveragePie(
  $('cncfCoveragePie'),
  $('cncfCoverageLegend'),
  examDomains.map(({ weight }) => weight),
  100,
);
refreshLabelOptions();
restoreLastQuestion();
draw();
