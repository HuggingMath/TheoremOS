"use strict";
const byId = (id) => document.getElementById(id);
const format = new Intl.NumberFormat("zh-CN").format;
const date = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});
const stamp = (value) => (value ? date.format(new Date(value)) : "—");
const scopes = {
  active: "社区和工作台",
  community: "仅限社区",
  suspended: "账号已暂停",
  restricted: "登录受限",
};
function modelState(account) {
  const { workbench, needsTerms, westlake } = account.access;
  if (account.status === "suspended") return ["已暂停", "blocked"];
  if (!workbench) return ["未开通", "blocked"];
  if (!westlake) return ["未配置", "blocked"];
  if (needsTerms) return ["待确认条款", "pending"];
  return ["可用", "ready"];
}
const categories = {
  research: "研究",
  formalization: "形式化",
  review: "后台复核",
  explanation: "证明讲解",
  chat: "对话请求",
};
const accounts = byId("accounts");
const message = byId("message");
const search = byId("search"),
  role = byId("role"),
  scope = byId("scope"),
  order = byId("order");
let data;
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function field(label, value) {
  const cell = element("span", value);
  cell.dataset.label = label;
  return cell;
}
const outcome = {
  queued: "排队中",
  running: "运行中",
  completed: "已完成",
  confirmed: "已确认",
  review: "待审核",
  approved: "已通过",
  changes_requested: "要求修改",
  exhausted: "预算用尽",
  interrupted: "中断",
  cancelled: "已取消",
  error: "失败",
  unknown: "未知",
};
const numberOrDash = (value) =>
  Number.isSafeInteger(value) ? format(value) : "—";
function selectFilter(label, options) {
  const select = element("select");
  select.setAttribute("aria-label", label);
  for (const [key, text] of options) select.append(new Option(text, key));
  return select;
}
const running = (item) => item.status === "queued" || item.status === "running";
const topic = (item) =>
  item.title ||
  (item.kind === "chat" ? "未记录会话主题" : "未提供可显示的题目");
const lastUpdate = (item) => item.updated || item.finished || item.at || "";
const login = (a) => a.username || a.email;
const accountKey = (a) => JSON.stringify([a.username, a.email]);
const recentFirst = (a, b) => lastUpdate(b).localeCompare(lastUpdate(a));
const views = new Map();
let limit = 6;
const topicSearch = byId("topic-search"),
  topicKind = byId("topic-kind"),
  topicState = byId("topic-state");
for (const [key, label] of Object.entries(categories))
  topicKind.append(new Option(label, key));
for (const [key, label] of Object.entries(outcome))
  if (!running({ status: key })) topicState.append(new Option(label, key));
function duration(item) {
  const end = running(item) ? Date.now() : Date.parse(item.finished);
  const seconds = Math.max(0, Math.round((end - Date.parse(item.at)) / 1000));
  if (!Number.isFinite(seconds)) return "—";
  return (
    (seconds >= 3600 ? Math.floor(seconds / 3600) + "小时" : "") +
    (seconds >= 60 ? Math.floor((seconds % 3600) / 60) + "分" : "") +
    (seconds % 60) +
    "秒"
  );
}
function activityResult(item) {
  const value = outcome[item.status] || "未知";
  if (item.status === "queued" && item.position)
    return "排队第 " + item.position + " 位";
  if (item.status === "completed" && item.kind === "research")
    return item.step || "已结束";
  if (item.kind === "chat" && item.step) return item.step;
  return [value, item.step].filter(Boolean).join(" · ");
}
function progressDetails(item) {
  return [
    item.round > 0 ? "第 " + item.round + " 轮" : "",
    item.actions > 0 ? format(item.actions) + " 次 Agent 操作" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
function openAccount(account) {
  search.value = "";
  role.value = scope.value = "all";
  render();
  const details = views.get(accountKey(account)).node;
  details.open = true;
  details.querySelector("summary").focus({ preventScroll: true });
  details.scrollIntoView({ block: "start" });
}
function feedRow({ account, item }) {
  const row = element("article", null, "feed-row");
  const identity = element("div");
  const link = element("button", login(account), "account-link");
  link.type = "button";
  link.title = "查看该账号的全部活动";
  link.addEventListener("click", () => openAccount(account));
  identity.append(link, element("small", categories[item.kind]));
  const subject = element("div", topic(item), "subject");
  const info = [item.model, progressDetails(item)].filter(Boolean).join(" · ");
  if (info) subject.append(element("small", info));
  const result = element("div", activityResult(item), "result");
  if (running(item)) result.classList.add("in-progress");
  if (
    ["error", "changes_requested", "exhausted", "interrupted"].includes(
      item.status,
    )
  )
    result.classList.add("attention");
  const usage = Number.isSafeInteger(item.tokens)
    ? format(item.tokens) + " Token"
    : "";
  result.append(
    element(
      "small",
      [
        duration(item) === "—"
          ? ""
          : (running(item) ? "已用 " : "耗时 ") + duration(item),
        usage,
      ]
        .filter(Boolean)
        .join(" · "),
    ),
  );
  const time = element("div", stamp(lastUpdate(item)), "last-update");
  time.append(
    element("small", (running(item) ? "最近更新" : "最后记录") + " · 北京时间"),
  );
  row.append(identity, subject, result, time);
  return row;
}
function renderBoard() {
  if (!data) return;
  byId("activity-board").hidden = false;
  const entries = data
    .flatMap((account) => account.activities.map((item) => ({ account, item })))
    .sort((a, b) => recentFirst(a.item, b.item));
  const live = entries.filter(({ item }) => running(item));
  const query = topicSearch.value.trim().toLowerCase();
  const recent = entries.filter(
    ({ account, item }) =>
      !running(item) &&
      (topicKind.value === "all" || topicKind.value === item.kind) &&
      (topicState.value === "all" || topicState.value === item.status) &&
      (!query ||
        [account.username, account.email, item.title, item.step].some((v) =>
          v?.toLowerCase().includes(query),
        )),
  );
  byId("live-count").textContent = live.length + " 项";
  byId("recent-count").textContent = recent.length + " 条";
  byId("live").replaceChildren(
    ...(live.length
      ? live.map(feedRow)
      : [
          element(
            "p",
            "当前没有运行中或排队的任务，也没有正在回答的提问。",
            "empty",
          ),
        ]),
  );
  byId("recent").replaceChildren(
    ...(recent.length
      ? recent.slice(0, limit).map(feedRow)
      : [element("p", "没有匹配的历史活动。", "empty")]),
  );
  byId("older").hidden = recent.length <= limit;
}
for (const control of [topicSearch, topicKind, topicState])
  control.addEventListener("input", () => {
    limit = 6;
    renderBoard();
  });
byId("older").addEventListener("click", () => {
  limit += 10;
  renderBoard();
});
function activitySection(account, state) {
  const section = element("section", null, "activity");
  const items = account.activities || [];
  const historyChat = items.filter((a) => a.kind === "chat" && !running(a));
  const older = account.usage.chat.count - historyChat.length;
  const bar = element("div", null, "activity-controls");
  const period = selectFilter("明细时间范围", [
    ["all", "全部时间"],
    ["1", "今天"],
    ["7", "近 7 天"],
    ["30", "近 30 天"],
  ]);
  const kind = selectFilter("明细类型", [
    ["all", "全部类型"],
    ...Object.entries(categories),
  ]);
  const status = selectFilter("执行结果", [
    ["all", "全部结果"],
    ...Object.entries(outcome).filter(([code]) =>
      items.some((a) => a.status === code),
    ),
  ]);
  const sort = selectFilter("明细排序", [
    ["recent", "时间从新到旧"],
    ["largest", "Token 从高到低"],
  ]);
  const total = element("div", null, "range-total");
  const ledger = element("table", null, "ledger");
  const labels = [
    "开始时间",
    "类型与题目",
    "模型",
    "阶段与结果",
    "耗时",
    "输入",
    "输出",
    "总 Token",
  ];
  const header = ledger.createTHead().insertRow();
  for (const label of labels) header.append(element("th", label));
  const rows = ledger.createTBody();
  const more = element("button", "查看更多记录");
  more.type = "button";
  let shown = [],
    offset = 0;
  function appendPage() {
    for (const item of shown.slice(offset, state.size)) {
      const row = rows.insertRow();
      const values = [
        stamp(item.at),
        topic(item),
        item.model || "—",
        activityResult(item),
        duration(item),
        numberOrDash(item.input),
        numberOrDash(item.output),
        numberOrDash(item.tokens),
      ];
      for (const [i, value] of values.entries()) {
        const cell = row.insertCell();
        cell.textContent = value;
        cell.dataset.label = labels[i];
        if (i === 1) {
          cell.prepend(element("small", categories[item.kind]));
          const timeline = (item.stages || []).map(
            (stage) => stage.label + " " + stamp(stage.at).slice(11),
          );
          if (timeline.length)
            cell.append(element("small", timeline.join(" → ")));
        }
        if (i === 3) {
          if (progressDetails(item))
            cell.append(element("small", progressDetails(item)));
          if (lastUpdate(item))
            cell.append(element("small", "更新于 " + stamp(lastUpdate(item))));
        }
        if (i === 3)
          cell.className = ["error", "exhausted", "interrupted"].includes(
            item.status,
          )
            ? "attention"
            : "";
      }
    }
    offset = rows.rows.length;
    more.hidden = offset >= shown.length;
    more.textContent =
      "再看 " +
      Math.min(shown.length - offset, 10) +
      " 条 · 剩余 " +
      (shown.length - offset) +
      " 条";
  }
  function renderActivity() {
    const day = 86400000,
      zone = 8 * 3600000;
    const start =
      (Math.floor((Date.now() + zone) / day) - Number(period.value) + 1) * day -
      zone;
    shown = items.filter(
      (a) =>
        (period.value === "all" || Date.parse(a.at) >= start) &&
        (kind.value === "all" || a.kind === kind.value) &&
        (status.value === "all" || a.status === status.value),
    );
    if (sort.value === "largest")
      shown.sort((a, b) => (b.tokens ?? -1) - (a.tokens ?? -1));
    const reported = shown.filter((a) => Number.isSafeInteger(a.tokens));
    const tokens = reported.reduce((sum, a) => sum + a.tokens, 0);
    total.textContent = shown.length
      ? format(shown.length) +
        " 条记录 · " +
        format(reported.length) +
        " 条有用量 · " +
        (reported.length ? format(tokens) + " Token" : "暂无 Token 数据")
      : "这组条件下没有明细";
    ledger.hidden = !shown.length;
    rows.replaceChildren();
    offset = 0;
    appendPage();
  }
  section.append(element("h3", "任务、对话与逐条用量"));
  if (older > 0) {
    const remaining =
      account.usage.chat.tokens -
      historyChat.reduce((sum, a) => sum + (a.tokens ?? 0), 0);
    section.append(
      element(
        "p",
        "另有 " +
          format(older) +
          " 次对话只保留汇总，已记录 " +
          format(remaining) +
          " Token，计入上方累计用量。",
        "history-note",
      ),
    );
  }
  if (!items.length) {
    section.append(
      element("p", "暂无可逐条查看的任务或对话记录。", "history-note"),
    );
    return section;
  }
  bar.append(period, kind, status, sort);
  for (const [i, select] of [...bar.children].entries()) {
    const value = state.filters?.[i];
    if (value && [...select.options].some((option) => option.value === value))
      select.value = value;
  }
  bar.addEventListener("change", () => {
    state.filters = [...bar.children].map((select) => select.value);
    state.size = 10;
    renderActivity();
  });
  more.addEventListener("click", () => {
    state.size += 10;
    appendPage();
  });
  section.append(bar, total, ledger, more);
  renderActivity();
  return section;
}
const viewer = byId("chat-viewer");
const chatInfo = byId("chat-info");
const chatMessages = byId("chat-messages");
let openChat;
function clearChat() {
  openChat?.request.abort();
  openChat = undefined;
  chatInfo.textContent = "";
  chatMessages.replaceChildren();
  if (viewer.open) viewer.close();
}
viewer.addEventListener("close", () => {
  if (!viewer.open) clearChat();
});
async function showChat(account, chat) {
  clearChat();
  const request = new AbortController();
  openChat = { request, reference: chat.reference, key: accountKey(account) };
  chatInfo.textContent = "正在读取共享对话…";
  viewer.showModal();
  try {
    const response = await fetch(
      "/api/admin/conversations/" + encodeURIComponent(chat.reference),
      {
        cache: "no-store",
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(12500)]),
      },
    );
    if (request.signal.aborted) return;
    if (!response.ok) {
      chatInfo.textContent =
        response.status === 404
          ? "这段对话已停止共享或已删除。"
          : "无法查看，请确认管理员权限后重试。";
      return;
    }
    const { messages, sharedAt } = await response.json();
    if (request.signal.aborted) return;
    chatInfo.textContent = login(account) + " · 共享于 " + stamp(sharedAt) + " · 只读";
    const statuses = { error: "回答失败", interrupted: "回答中断", pending: "正在回答" };
    for (const [index, entry] of messages.entries()) {
      const question = entry.role === "user";
      const label = question ? (index === 0 ? "原题" : "用户提问") : "AI 回答";
      const block = element("article", null, question ? "question" : "answer");
      const status = entry.truncated ? "内容已截断" : statuses[entry.status];
      block.append(
        element("small", [label, stamp(entry.createdAt), status].filter(Boolean).join(" · ")),
        element("div", entry.text),
      );
      chatMessages.append(block);
    }
    chatMessages.scrollTop = 0;
  } catch {
    if (request.signal.aborted) return;
    chatMessages.replaceChildren();
    chatInfo.textContent = "读取失败，请关闭后重试。";
  }
}
function sharedChatsSection(account) {
  const section = element("section", null, "shared-chats");
  section.append(element("h3", "用户共享的对话"));
  if (!account.sharedChats?.length)
    section.append(element("small", "暂无共享。用户可在对话历史的「…」菜单中选择「共享给管理员」。"));
  for (const chat of account.sharedChats || []) {
    const item = element("div");
    const button = element("button", "查看对话");
    button.type = "button";
    button.addEventListener("click", () => showChat(account, chat));
    const summary = chat.ongoing ? "持续共享" : format(chat.count) + " 条消息";
    item.append(element("span", stamp(chat.sharedAt) + " · " + summary), button);
    section.append(item);
  }
  return section;
}
function permissionSection(account) {
  const panel = element("section", null, "permission");
  const grid = element("div", null, "access-grid");
  const { community, workbench, needsTerms, westlake } = account.access;
  const gated = !workbench
    ? "未开通工作台"
    : needsTerms
      ? "待确认条款"
      : !westlake
        ? "未配置共享模型"
        : "可用";
  for (const [label, value] of [
    ["社区登录", community ? "允许" : "禁止"],
    ["工作台登录", workbench ? "允许" : "禁止"],
    ["西湖 DeepSeek 对话", gated],
    ["自动证明", gated],
    ["Lean 形式化", gated],
    ["证明讲解", gated],
    ["查看他人用量", account.admin ? "允许" : "禁止"],
  ]) {
    const cell = element("div");
    const state = ["允许", "可用"].includes(value)
      ? "ready"
      : needsTerms && value === "待确认条款"
        ? "pending"
        : "blocked";
    cell.append(
      element("small", label),
      element("span", value, "badge " + state),
    );
    grid.append(cell);
  }
  const hint =
    account.status === "community"
      ? "此账号仅开通了 HuggingMath 社区。需要管理员开通工作台，再由本人登录确认条款。"
      : account.status === "suspended"
        ? "管理员已暂停此账号。恢复账号后，系统会按原有权限重新判断。"
        : account.status === "restricted"
          ? "此账号未获得登录许可。请核对工作台和社区的准入设置。"
          : needsTerms
            ? "本人登录工作台并确认当前使用条款后，即可使用已配置的模型。"
            : !westlake
              ? "工作台已开通，当前账号缺少西湖 DeepSeek 共享配置。"
              : "西湖 DeepSeek 已开通，可以直接使用共享模型。";
  panel.append(
    element("h3", "功能权限"),
    grid,
    element("p", hint, "access-note"),
  );
  return panel;
}
function accountRow(account, state) {
  const details = element("details");
  const row = element("summary", null, "row");
  const identity = element(
    "span",
    account.username || account.email,
    "identity",
  );
  if (account.username && account.email)
    identity.append(element("small", account.email));
  if (!account.email) identity.append(element("small", "未绑定邮箱"));
  const access = element("span", account.admin ? "管理员" : "普通用户", "role");
  access.append(element("small", scopes[account.status], account.status));
  const community = field(
    "社区登录",
    account.access.community ? "允许" : "禁止",
  );
  const permissions = field(
    "模型功能",
    account.access.workbench &&
      !account.access.needsTerms &&
      account.access.westlake
      ? "对话 · 证明 · 形式化 · 讲解"
      : account.access.needsTerms
        ? "待本人确认条款"
        : account.access.workbench
          ? "待配置共享模型"
          : "需开通工作台",
  );
  const [label, tone] = modelState(account);
  const model = element("span", null, "model");
  model.dataset.label = "西湖 DeepSeek";
  model.append(element("span", label, "badge " + tone));
  const reported = Object.values(account.usage).some((group) => group.reported);
  const amount = field("已记录 Token", reported ? format(account.tokens) : "—");
  amount.className = "amount";
  const taskCount =
    account.usage.research.count +
    account.usage.formalization.count +
    account.usage.review.count +
    account.usage.explanation.count;
  amount.append(
    element(
      "small",
      format(taskCount) +
        " 项任务 · " +
        format(account.usage.chat.count) +
        " 次对话",
      "summary-count",
    ),
  );
  const sorted = [...account.activities].sort(recentFirst);
  if (account.sharedChats?.length)
    amount.append(element("small", format(account.sharedChats.length) + " 段共享对话", "ready"));
  const latest = sorted.find(running) || sorted[0];
  const last = field(
    "当前或最近活动",
    latest
      ? categories[latest.kind] + " · " + activityResult(latest)
      : stamp(account.lastActivity),
  );
  last.className = "latest";
  if (latest) {
    last.append(
      element("small", topic(latest)),
      element("small", stamp(lastUpdate(latest))),
    );
    last.title = topic(latest);
  }
  row.append(
    identity,
    access,
    community,
    model,
    permissions,
    field("注册时间", stamp(account.createdAt)),
    last,
    amount,
    element("span", "›", "caret"),
  );
  const body = element("div", null, "breakdown");
  const rights = element("div", null, "rights");
  const { community: canLogin, workbench, needsTerms } = account.access;
  for (const [name, value] of [
    [
      "注册方式",
      account.imported
        ? "HuggingMath 社区导入"
        : account.email
          ? "邮箱注册"
          : "用户名分配",
    ],
    ["HuggingMath 社区", canLogin ? "允许登录" : "禁止登录"],
    [
      "TheoremOS 工作台",
      workbench ? (needsTerms ? "待确认条款" : "已开通") : "未开通",
    ],
    [
      "账号管理权限",
      account.admin ? "可查看全部账号与用量" : "仅可管理个人账号",
    ],
  ]) {
    const item = element("div");
    item.append(element("small", name), element("span", value));
    rights.append(item);
  }

  const dates = element("div", null, "milestones");
  for (const [label, value] of [
    ["条款确认", account.termsAt],
    ...(account.suspendedAt ? [["暂停时间", account.suspendedAt]] : []),
    ["首次登录", account.firstLoginAt],
    ["首次提交研究", account.firstRunAt],
    ["首次通过验收", account.firstAcceptedAt],
  ]) {
    dates.append(
      element("span", label + "  " + (value ? stamp(value) : "暂无记录")),
    );
  }
  const table = element("table");
  const header = table.createTHead().insertRow();
  for (const name of ["类型", "任务或请求数", "已上报用量", "累计 Token"])
    header.append(element("th", name));
  const tbody = table.createTBody();
  for (const [name, label] of Object.entries(categories)) {
    const group = account.usage[name];
    const tr = tbody.insertRow();
    tr.append(
      element("th", label),
      element("td", format(group.count)),
      element(
        "td",
        group.count
          ? format(group.reported) + " / " + format(group.count)
          : "—",
      ),
      element("td", group.reported ? format(group.tokens) : "—"),
    );
  }
  const usageSummary = element("section");
  usageSummary.append(element("h3", "累计用量"), table);
  body.append(
    element("h3", "注册信息"),
    rights,
    dates,
    permissionSection(account),
    usageSummary,
  );
  function showActivity() {
    if (details.open && !body.querySelector(".activity"))
      body.prepend(sharedChatsSection(account), activitySection(account, state));
  }
  details.open = state.node?.open || false;
  showActivity();
  details.addEventListener("toggle", showActivity);
  details.append(row, body);
  return details;
}
function render() {
  if (!data) return;
  const query = search.value.trim().toLowerCase();
  const shown = data.filter(
    (account) =>
      (scope.value === "all" ||
        scope.value === account.status ||
        (scope.value === "pending" && account.access.needsTerms) ||
        (scope.value === "shared" && account.sharedChats?.length) ||
        scope.value === modelState(account)[1]) &&
      (role.value === "all" || account.admin === (role.value === "admin")) &&
      [account.username, account.email].some((value) =>
        value?.toLowerCase().includes(query),
      ),
  );
  const sort = order.value;
  shown.sort((a, b) =>
    sort === "tokens"
      ? b.tokens - a.tokens
      : (b[sort] || "").localeCompare(a[sort] || ""),
  );
  byId("matches").textContent = format(shown.length) + " 个账号";
  message.textContent = data.length ? "没有匹配的账号" : "还没有注册账号";
  message.hidden = shown.length > 0;
  const rows = shown.map((account) => {
    const key = accountKey(account);
    const state = views.get(key) || { size: 10 };
    if (state.account !== account) {
      state.node = accountRow(account, state);
      state.account = account;
      views.set(key, state);
    }
    return state.node;
  });
  if (
    rows.length !== accounts.children.length ||
    rows.some((row, index) => row !== accounts.children[index])
  )
    accounts.replaceChildren(...rows);
}
function clearReport() {
  clearChat();
  data = undefined;
  views.clear();
  byId("activity-board").hidden = true;
  byId("recent").replaceChildren();
  byId("live").replaceChildren();
  byId("live-count").textContent = byId("recent-count").textContent = "";
  accounts.replaceChildren();
  byId("time").textContent = byId("matches").textContent = "";
  byId("access-counts").replaceChildren();
  for (const id of ["total", "tokens", "tasks", "chats"])
    byId(id).textContent = "—";
}
let currentRequest;
async function load() {
  if (currentRequest || document.hidden) return;
  const request = new AbortController();
  currentRequest = request;
  const button = byId("refresh");
  button.disabled = true;
  if (!data) {
    message.hidden = false;
    message.textContent = "正在加载账号…";
  }
  try {
    const response = await fetch("/api/admin/accounts", {
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(12500)]),
    });
    if (request.signal.aborted) return;
    if (!response.ok) {
      clearReport();
      message.hidden = false;
      message.textContent = [401, 403, 428].includes(response.status)
        ? "请返回工作台，使用管理员账号登录。"
        : "加载失败，请刷新重试。";
      return;
    }
    const report = await response.json();
    if (request.signal.aborted) return;
    const before = JSON.stringify(data);
    data = report.accounts;
    if (openChat && !data.some((account) =>
      accountKey(account) === openChat.key &&
      account.sharedChats?.some((chat) => chat.reference === openChat.reference)
    )) clearChat();
    const keys = new Set(data.map(accountKey));
    for (const key of views.keys()) if (!keys.has(key)) views.delete(key);
    const changed = before !== JSON.stringify(data);
    data = data.map((account) => {
      const old = views.get(accountKey(account))?.account;
      return old &&
        !account.activities.some(running) &&
        JSON.stringify(old) === JSON.stringify(account)
        ? old
        : account;
    });
    const sum = (pick) =>
      format(data.reduce((total, item) => total + pick(item), 0));
    byId("time").textContent =
      stamp(report.updatedAt) + ":" + report.updatedAt.slice(17, 19) + " 更新";
    if (!changed && !data.some((account) => account.activities.some(running)))
      return;
    byId("access-counts").replaceChildren();
    renderBoard();
    byId("total").textContent = format(data.length);
    const count = (predicate) => format(data.filter(predicate).length);
    for (const [name, predicate] of [
      ["已开通工作台", (a) => a.access.workbench],
      ["仅限社区", (a) => a.status === "community"],
      ["西湖 DeepSeek 可用", (a) => modelState(a)[1] === "ready"],
      ["待确认条款", (a) => a.access.needsTerms],
    ]) {
      const item = element("span", name + " ");
      item.append(element("b", count(predicate)));
      byId("access-counts").append(item);
    }
    byId("tokens").textContent = sum((item) => item.tokens);
    byId("tasks").textContent = sum(
      ({ usage }) =>
        usage.research.count +
        usage.formalization.count +
        usage.review.count +
        usage.explanation.count,
    );
    byId("chats").textContent = sum((item) => item.usage.chat.count);
    render();
  } catch {
    if (request.signal.aborted) return;
    clearReport();
    message.hidden = false;
    message.textContent = "加载失败，请刷新重试。";
  } finally {
    if (currentRequest === request) {
      button.disabled = false;
      currentRequest = undefined;
    }
  }
}
search.addEventListener("input", render);
role.addEventListener("change", render);
scope.addEventListener("change", render);
order.addEventListener("change", render);
byId("refresh").addEventListener("click", load);
window.addEventListener("pagehide", () => {
  currentRequest?.abort();
  currentRequest = undefined;
  clearReport();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) clearChat();
  else void load();
});
setInterval(load, 15000);
window.addEventListener("pageshow", () => void load());
