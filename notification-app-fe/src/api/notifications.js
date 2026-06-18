const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
}

export function fetchNotifications({ type = "All", page = 1, limit = 5, unread = false } = {}) {
  const params = new URLSearchParams({ page, limit, sort: "priority" });
  if (type !== "All") params.set("type", type);
  if (unread) params.set("unread", "true");
  return request(`/notifications?${params.toString()}`);
}

export function toggleRead(notification) {
  const action = notification.isRead ? "unread" : "read";
  return request(`/notifications/${notification.id}/${action}`, { method: "PATCH" });
}
