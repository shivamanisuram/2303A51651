# Pre-Test Setup Notes

The evaluation document provides protected test-server APIs for registration, authentication, logging, and notifications.

## Registration

Use the registration API only once with the values shared by the evaluator.

```text
POST http://4.224.186.213/evaluation-service/register
```

Example body shape:

```json
{
  "email": "your-college-email",
  "name": "your name",
  "mobileNo": "your-mobile-number",
  "githubUsername": "shivamanisuram",
  "rollNo": "2303A51651",
  "accessCode": "provided-access-code"
}
```

Save the returned `clientID` and `clientSecret`; the server will not show them again.

## Authentication

Use the saved registration credentials to get a bearer token:

```text
POST http://4.224.186.213/evaluation-service/auth
```

Set the returned token locally before starting the backend:

```powershell
$env:TEST_SERVER_TOKEN="your-access-token"
npm start
```

## Logging Middleware

The reusable middleware lives in `logging-middleware/index.js`.

It accepts:

- stack: `backend`, `frontend`
- level: `debug`, `info`, `warn`, `error`, `fatal`
- backend package: `cache`, `controller`, `cron_job`, `db`, `domain`, `handler`, `repository`, `route`, `service`
- frontend package: `api`, `component`, `hook`, `page`, `state`, `style`
- shared package: `auth`, `config`, `middleware`, `utils`

When `TEST_SERVER_TOKEN` is set, logs are sent to:

```text
POST http://4.224.186.213/evaluation-service/logs
```

They are also saved locally in `notification-app-be/logs/app.log` for debugging.
