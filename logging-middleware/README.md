## Logging Middleware

Reusable logging helper used by the backend.

```js
const { Log } = require("../logging-middleware");

await Log("backend", "info", "service", "Notification created");
```

The helper validates the required assignment fields:

- `stack`: `backend`, `frontend`
- `level`: `debug`, `info`, `warn`, `error`, `fatal`
- `package`: allowed backend/frontend/shared package names

Logs are written to `notification-app-be/logs/app.log`. If `LOG_API_URL` and `TEST_SERVER_TOKEN` are configured, the same log payload is also posted to the remote log API. The backend uses this helper for startup, request, sync, creation, and error logs instead of console logging.
