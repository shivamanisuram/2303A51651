const state = {
  type: "All",
  page: 1,
  limit: 5,
  unreadOnly: false,
  totalPages: 1,
};

const list = document.querySelector("#list");
const notice = document.querySelector("#notice");
const totalCount = document.querySelector("#totalCount");
const unreadCount = document.querySelector("#unreadCount");
const pageCount = document.querySelector("#pageCount");
const pageLabel = document.querySelector("#pageLabel");
const prevBtn = document.querySelector("#prevBtn");
const nextBtn = document.querySelector("#nextBtn");
const unreadOnly = document.querySelector("#unreadOnly");
const createForm = document.querySelector("#createForm");
const syncBtn = document.querySelector("#syncBtn");

function showNotice(message) {
  notice.textContent = message;
  notice.classList.toggle("hidden", !message);
}

function formatDate(value) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function queryString() {
  const params = new URLSearchParams({
    page: state.page,
    limit: state.limit,
    sort: "priority",
  });

  if (state.type !== "All") params.set("type", state.type);
  if (state.unreadOnly) params.set("unread", "true");
  return params.toString();
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
}

function render(data) {
  state.totalPages = data.totalPages;
  totalCount.textContent = data.total;
  unreadCount.textContent = data.unreadCount;
  pageCount.textContent = data.totalPages;
  pageLabel.textContent = `Page ${data.page} of ${data.totalPages}`;
  prevBtn.disabled = state.page <= 1;
  nextBtn.disabled = state.page >= data.totalPages;

  if (data.notifications.length === 0) {
    list.innerHTML = `<article class="card"><p>No notifications match this filter.</p></article>`;
    return;
  }

  list.innerHTML = data.notifications
    .map(
      (item) => `
        <article class="card ${item.isRead ? "" : "unread"}" data-type="${item.type}">
          <div>
            <div class="titleline">
              <strong>${item.type}</strong>
              <span class="pill">score ${item.priorityScore}</span>
              ${item.isRead ? "" : '<span class="pill">unread</span>'}
            </div>
            <p>${item.message}</p>
            <div class="meta">Student ${item.studentId} · ${formatDate(item.timestamp)}</div>
          </div>
          <button data-read="${item.id}">${item.isRead ? "Mark unread" : "Mark read"}</button>
        </article>
      `
    )
    .join("");
}

async function load() {
  showNotice("");
  list.innerHTML = `<article class="card"><p>Loading notifications...</p></article>`;
  try {
    const data = await api(`/api/notifications?${queryString()}`);
    render(data);
  } catch (error) {
    showNotice(error.message);
  }
}

document.querySelectorAll(".tab").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    state.type = button.dataset.type;
    state.page = 1;
    load();
  });
});

unreadOnly.addEventListener("change", () => {
  state.unreadOnly = unreadOnly.checked;
  state.page = 1;
  load();
});

prevBtn.addEventListener("click", () => {
  state.page = Math.max(1, state.page - 1);
  load();
});

nextBtn.addEventListener("click", () => {
  state.page = Math.min(state.totalPages, state.page + 1);
  load();
});

list.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-read]");
  if (!button) return;
  const card = button.closest(".card");
  const action = card.classList.contains("unread") ? "read" : "unread";
  await api(`/api/notifications/${button.dataset.read}/${action}`, { method: "PATCH" });
  load();
});

createForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(createForm);
  await api("/api/notifications", {
    method: "POST",
    body: JSON.stringify({
      studentId: Number(form.get("studentId")),
      type: form.get("type"),
      message: form.get("message"),
    }),
  });
  createForm.reset();
  createForm.studentId.value = 1042;
  load();
});

syncBtn.addEventListener("click", async () => {
  try {
    const result = await api("/api/notifications/sync", { method: "POST" });
    showNotice(result.message || `Synced ${result.synced} notifications from ${result.source}.`);
    load();
  } catch (error) {
    showNotice(error.message);
  }
});

load();
