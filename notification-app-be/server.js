const http = require("http");
const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");
const { Log } = require("../logging-middleware");

const PORT = Number(process.env.PORT || 5000);
const DATA_DIR = path.join(__dirname, "data");
const LOG_DIR = path.join(__dirname, "logs");
const DB_FILE = path.join(DATA_DIR, "notifications.json");
const PUBLIC_DIR = path.join(__dirname, "public");

const notificationTypes = new Set(["Placement", "Result", "Event"]);
const typeWeight = { Placement: 3, Result: 2, Event: 1 };

const seedNotifications = [
  {
    id: "n-placement-001",
    studentId: 1042,
    type: "Placement",
    message: "CSX Corporation hiring drive opens this week",
    timestamp: "2026-04-22T17:51:18.000Z",
    isRead: false,
  },
  {
    id: "n-result-001",
    studentId: 1042,
    type: "Result",
    message: "Mid-sem result has been published",
    timestamp: "2026-04-22T17:51:30.000Z",
    isRead: false,
  },
  {
    id: "n-event-001",
    studentId: 1042,
    type: "Event",
    message: "Tech Fest volunteer briefing at 4 PM",
    timestamp: "2026-04-22T17:50:06.000Z",
    isRead: true,
  },
  {
    id: "n-placement-002",
    studentId: 1043,
    type: "Placement",
    message: "Advanced Micro Devices Inc. hiring",
    timestamp: "2026-04-22T17:49:42.000Z",
    isRead: false,
  },
  {
    id: "n-result-002",
    studentId: 1042,
    type: "Result",
    message: "Project review shortlist is ready",
    timestamp: "2026-04-22T17:50:42.000Z",
    isRead: false,
  },
  {
    id: "n-event-002",
    studentId: 1044,
    type: "Event",
    message: "Farewell event registration closes tonight",
    timestamp: "2026-04-22T17:51:06.000Z",
    isRead: false,
  },
];

function sendJson(res, statusCode, body) {
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(payload),
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
  });
  res.end(payload);
}

function sendNoContent(res) {
  res.writeHead(204, {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
  });
  res.end();
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  return raw ? JSON.parse(raw) : {};
}

async function ensureStore() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(LOG_DIR, { recursive: true });
  try {
    await fs.access(DB_FILE);
  } catch {
    await fs.writeFile(DB_FILE, JSON.stringify(seedNotifications, null, 2), "utf8");
  }
}

async function readNotifications() {
  await ensureStore();
  const content = await fs.readFile(DB_FILE, "utf8");
  return JSON.parse(content);
}

async function writeNotifications(notifications) {
  await fs.writeFile(DB_FILE, JSON.stringify(notifications, null, 2), "utf8");
}

function normalizeNotification(input, fallbackStudentId = 1042) {
  const type = input.type || input.Type;
  const message = input.message || input.Message;
  const timestamp = input.timestamp || input.Timestamp || new Date().toISOString();

  return {
    id: input.id || input.ID || crypto.randomUUID(),
    studentId: Number(input.studentId || input.studentID || fallbackStudentId),
    type,
    message,
    timestamp: new Date(timestamp).toISOString(),
    isRead: Boolean(input.isRead || false),
  };
}

function priorityScore(notification, now = Date.now()) {
  const created = new Date(notification.timestamp).getTime();
  const hoursOld = Math.max(0, (now - created) / 36e5);
  const recency = Math.max(0, 72 - hoursOld) / 72;
  return typeWeight[notification.type] * 100 + recency * 50;
}

function shapeNotification(notification) {
  return {
    ...notification,
    priorityScore: Number(priorityScore(notification).toFixed(2)),
  };
}

async function listNotifications(url) {
  const studentId = url.searchParams.get("studentId");
  const type = url.searchParams.get("type");
  const unread = url.searchParams.get("unread");
  const page = Math.max(Number(url.searchParams.get("page") || 1), 1);
  const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 10), 1), 50);
  const sort = url.searchParams.get("sort") || "priority";

  let notifications = await readNotifications();

  if (studentId) {
    notifications = notifications.filter((item) => item.studentId === Number(studentId));
  }

  if (type && type !== "All") {
    notifications = notifications.filter((item) => item.type === type);
  }

  if (unread === "true") {
    notifications = notifications.filter((item) => !item.isRead);
  }

  notifications.sort((left, right) => {
    if (sort === "oldest") {
      return new Date(left.timestamp) - new Date(right.timestamp);
    }
    if (sort === "newest") {
      return new Date(right.timestamp) - new Date(left.timestamp);
    }
    return priorityScore(right) - priorityScore(left);
  });

  const total = notifications.length;
  const totalPages = Math.max(Math.ceil(total / limit), 1);
  const start = (page - 1) * limit;

  return {
    notifications: notifications.slice(start, start + limit).map(shapeNotification),
    page,
    limit,
    total,
    totalPages,
    unreadCount: notifications.filter((item) => !item.isRead).length,
  };
}

async function createNotification(body) {
  if (!notificationTypes.has(body.type)) {
    const allowedTypes = Array.from(notificationTypes).join(", ");
    const err = new Error(`type must be one of: ${allowedTypes}`);
    err.statusCode = 400;
    throw err;
  }

  if (!body.message || String(body.message).trim().length < 3) {
    const err = new Error("message is required");
    err.statusCode = 400;
    throw err;
  }

  const notifications = await readNotifications();
  const notification = normalizeNotification(body);
  notifications.push(notification);
  await writeNotifications(notifications);
  await Log("backend", "info", "service", `Created ${notification.type} notification`);
  return shapeNotification(notification);
}

async function markNotification(id, isRead) {
  const notifications = await readNotifications();
  const index = notifications.findIndex((item) => item.id === id);
  if (index === -1) {
    const err = new Error("notification not found");
    err.statusCode = 404;
    throw err;
  }
  notifications[index].isRead = isRead;
  await writeNotifications(notifications);
  return shapeNotification(notifications[index]);
}

async function notifyAll(body) {
  const studentIds = Array.isArray(body.studentIds) ? body.studentIds : [];
  if (studentIds.length === 0) {
    const err = new Error("studentIds must contain at least one student");
    err.statusCode = 400;
    throw err;
  }

  const notifications = await readNotifications();
  const created = studentIds.map((studentId) =>
    normalizeNotification({
      studentId,
      type: body.type || "Placement",
      message: body.message || "New placement update",
      isRead: false,
    })
  );

  await writeNotifications([...notifications, ...created]);
  await Log("backend", "info", "service", `Bulk notification created for ${created.length} students`);

  return {
    accepted: created.length,
    deliveryPlan: "Saved first, email/push jobs can retry independently.",
    notifications: created.map(shapeNotification),
  };
}

async function syncFromExternalApi() {
  const url = process.env.NOTIFICATION_API_URL || "http://4.224.186.213/evaluation-service/notifications";
  const token = process.env.TEST_SERVER_TOKEN;

  if (!token) {
    await Log("backend", "warn", "service", "TEST_SERVER_TOKEN missing; using local notifications");
    return { synced: 0, source: "local", message: "Set TEST_SERVER_TOKEN to sync from test server." };
  }

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    const err = new Error(`external notification API returned ${response.status}`);
    err.statusCode = 502;
    throw err;
  }

  const data = await response.json();
  const fetched = Array.isArray(data.notifications) ? data.notifications : [];
  const normalized = fetched.map((item) => normalizeNotification(item));
  const current = await readNotifications();
  const byId = new Map(current.map((item) => [item.id, item]));
  normalized.forEach((item) => byId.set(item.id, item));
  await writeNotifications(Array.from(byId.values()));
  await Log("backend", "info", "service", `Synced ${normalized.length} notifications`);

  return { synced: normalized.length, source: "external" };
}

async function serveStatic(req, res) {
  const requested = req.url === "/" ? "/index.html" : decodeURIComponent(req.url);
  const filePath = path.normalize(path.join(PUBLIC_DIR, requested));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendJson(res, 403, { error: "Forbidden path" });
    return;
  }

  try {
    const file = await fs.readFile(filePath);
    const ext = path.extname(filePath);
    const contentTypes = {
      ".html": "text/html; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".js": "text/javascript; charset=utf-8",
      ".json": "application/json; charset=utf-8",
    };
    res.writeHead(200, { "Content-Type": contentTypes[ext] || "application/octet-stream" });
    res.end(file);
  } catch {
    const index = await fs.readFile(path.join(PUBLIC_DIR, "index.html"));
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(index);
  }
}

async function route(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const started = Date.now();

  if (req.method === "OPTIONS") {
    sendNoContent(res);
    return;
  }

  try {
    if (url.pathname === "/api/health" && req.method === "GET") {
      sendJson(res, 200, { status: "ok", service: "notification-app-be" });
      return;
    }

    if (url.pathname === "/api/notifications" && req.method === "GET") {
      sendJson(res, 200, await listNotifications(url));
      return;
    }

    if (url.pathname === "/api/notifications" && req.method === "POST") {
      sendJson(res, 201, { notification: await createNotification(await readJson(req)) });
      return;
    }

    if (url.pathname === "/api/notifications/notify-all" && req.method === "POST") {
      sendJson(res, 202, await notifyAll(await readJson(req)));
      return;
    }

    if (url.pathname === "/api/notifications/sync" && req.method === "POST") {
      sendJson(res, 200, await syncFromExternalApi());
      return;
    }

    const readMatch = url.pathname.match(/^\/api\/notifications\/([^/]+)\/read$/);
    if (readMatch && req.method === "PATCH") {
      sendJson(res, 200, { notification: await markNotification(readMatch[1], true) });
      return;
    }

    const unreadMatch = url.pathname.match(/^\/api\/notifications\/([^/]+)\/unread$/);
    if (unreadMatch && req.method === "PATCH") {
      sendJson(res, 200, { notification: await markNotification(unreadMatch[1], false) });
      return;
    }

    if (url.pathname.startsWith("/api/")) {
      sendJson(res, 404, { error: "API route not found" });
      return;
    }

    await serveStatic(req, res);
  } catch (error) {
    await Log("backend", "error", "handler", error.message);
    sendJson(res, error.statusCode || 500, { error: error.message || "Something went wrong" });
  } finally {
    Log("backend", "info", "middleware", `${req.method} ${url.pathname} finished in ${Date.now() - started}ms`).catch(
      () => {}
    );
  }
}

ensureStore().then(() => {
  http.createServer(route).listen(PORT, () => {
    Log("backend", "info", "service", `Notification server listening on ${PORT}`).catch(() => {});
  });
});
