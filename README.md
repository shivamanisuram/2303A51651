# 2303A51651

Campus Evaluation FS

Working full-stack notification app for the campus hiring evaluation.

## Run the Website and API

```bash
cd notification-app-be
npm start
```

Open the website:

```text
http://localhost:5000
```

Use the API in Postman:

```text
GET    http://localhost:5000/api/health
GET    http://localhost:5000/api/notifications?page=1&limit=5&sort=priority
GET    http://localhost:5000/api/notifications?type=Placement&unread=true
POST   http://localhost:5000/api/notifications
POST   http://localhost:5000/api/notifications/notify-all
PATCH  http://localhost:5000/api/notifications/:id/read
PATCH  http://localhost:5000/api/notifications/:id/unread
POST   http://localhost:5000/api/notifications/sync
```

Sample create body:

```json
{
  "studentId": 1042,
  "type": "Placement",
  "message": "New interview slot opened for the placement drive"
}
```

The backend stores local review data in `notification-app-be/data/notifications.json` when it starts. To pull the provided protected notification API, set `TEST_SERVER_TOKEN` and call `POST /api/notifications/sync`.

## What Is Included

- custom logging middleware in `logging-middleware`
- working backend in `notification-app-be`
- working static website served by the backend
- fixed React frontend scaffold in `notification-app-fe`
- stage-wise design answer in `notification-system-design.md`
- Postman-style examples in `notification-app-be/postman-examples.http`
- pre-test register/auth/logging notes in `docs/pre-test-setup.md`

## Screenshots

Proof screenshots are saved in `screenshots/`:

- `01-website-priority-notifications.png`
- `02-postman-health.png`
- `03-postman-list-priority-top.png`
- `04-postman-list-priority-scroll.png`
- `05-postman-placement-unread-top.png`
- `06-postman-placement-unread-summary.png`
- `07-postman-notify-all.png`
- `08-postman-create-notification.png`
- `09-postman-mark-read.png`
- `10-postman-sync-local.png`
- `11-postman-mark-unread.png`
- `12-website-event-filter.png`
- `13-postman-health-clear.png`
