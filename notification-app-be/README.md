## Notification App Backend

Plain Node.js backend for the campus notification assignment. It serves both:

- REST APIs under `/api`
- A working website from `public/`

No database server is required for local review. Notifications are stored in `data/notifications.json`, which keeps Postman testing simple.

### Run

```bash
npm start
```

Open:

```text
http://localhost:5000
```

### Postman APIs

```text
GET    /api/health
GET    /api/notifications?page=1&limit=5&sort=priority
GET    /api/notifications?type=Placement&unread=true
POST   /api/notifications
POST   /api/notifications/notify-all
PATCH  /api/notifications/:id/read
PATCH  /api/notifications/:id/unread
POST   /api/notifications/sync
```

Sample body for `POST /api/notifications`:

```json
{
  "studentId": 1042,
  "type": "Placement",
  "message": "New interview slot opened for the placement drive"
}
```

To sync the provided test-server notification API, set `TEST_SERVER_TOKEN` before running the app. Without it, the server keeps using local data and returns a clear message.
