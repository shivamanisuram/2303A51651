const fs = require("fs/promises");
const path = require("path");

const allowed = {
  stack: new Set(["backend", "frontend"]),
  level: new Set(["debug", "info", "warn", "error", "fatal"]),
  backendPackage: new Set([
    "cache",
    "controller",
    "cron_job",
    "db",
    "domain",
    "handler",
    "repository",
    "route",
    "service",
  ]),
  frontendPackage: new Set(["api", "component", "hook", "page", "state", "style"]),
  sharedPackage: new Set(["auth", "config", "middleware", "utils"]),
};

const defaultLogFile = path.join(__dirname, "..", "notification-app-be", "logs", "app.log");

function isPackageAllowed(stack, packageName) {
  return (
    allowed.sharedPackage.has(packageName) ||
    (stack === "backend" && allowed.backendPackage.has(packageName)) ||
    (stack === "frontend" && allowed.frontendPackage.has(packageName))
  );
}

async function Log(stack, level, packageName, message, options = {}) {
  const normalized = {
    stack: String(stack || "").toLowerCase(),
    level: String(level || "").toLowerCase(),
    package: String(packageName || "").toLowerCase(),
    message: String(message || ""),
    timestamp: new Date().toISOString(),
  };

  if (!allowed.stack.has(normalized.stack)) {
    throw new Error("Invalid log stack. Use backend or frontend.");
  }

  if (!allowed.level.has(normalized.level)) {
    throw new Error("Invalid log level.");
  }

  if (!isPackageAllowed(normalized.stack, normalized.package)) {
    throw new Error(`Package ${normalized.package} is not allowed for ${normalized.stack}.`);
  }

  const filePath = options.filePath || process.env.LOG_FILE || defaultLogFile;
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.appendFile(filePath, `${JSON.stringify(normalized)}\n`, "utf8");

  const logApiUrl =
    options.logApiUrl || process.env.LOG_API_URL || "http://4.224.186.213/evaluation-service/logs";
  const token = options.token || process.env.TEST_SERVER_TOKEN;

  if (logApiUrl && token && typeof fetch === "function") {
    try {
      await fetch(logApiUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          stack: normalized.stack,
          level: normalized.level,
          package: normalized.package,
          message: normalized.message,
        }),
      });
    } catch {
      await fs.appendFile(
        filePath,
        `${JSON.stringify({
          ...normalized,
          level: "warn",
          message: "Remote log API unavailable; saved log locally.",
        })}\n`,
        "utf8"
      );
    }
  }

  return normalized;
}

function requestLogger() {
  return async (req, res, next) => {
    const started = Date.now();
    res.on("finish", () => {
      Log(
        "backend",
        res.statusCode >= 500 ? "error" : "info",
        "middleware",
        `${req.method} ${req.url} ${res.statusCode} ${Date.now() - started}ms`
      ).catch(() => {});
    });
    next();
  };
}

module.exports = { Log, requestLogger };
