# Notification System Design

## Stage 1

The notification service should expose small, predictable REST endpoints. The frontend can fetch a paginated inbox, filter by type, mark items as read/unread, create a notification, and trigger a bulk placement update.

Core endpoints:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/notifications?page=1&limit=10&type=Placement&unread=true` | List notifications with pagination and filters |
| POST | `/api/notifications` | Create one notification |
| PATCH | `/api/notifications/:id/read` | Mark notification as read |
| PATCH | `/api/notifications/:id/unread` | Mark notification as unread |
| POST | `/api/notifications/notify-all` | Create a bulk notification job |
| POST | `/api/notifications/sync` | Pull notifications from the provided evaluation API when a token is configured |

Notification response shape:

```json
{
  "notifications": [
    {
      "id": "n-placement-001",
      "studentId": 1042,
      "type": "Placement",
      "message": "CSX Corporation hiring drive opens this week",
      "timestamp": "2026-04-22T17:51:18.000Z",
      "isRead": false,
      "priorityScore": 348.1
    }
  ],
  "page": 1,
  "limit": 10,
  "total": 1,
  "totalPages": 1,
  "unreadCount": 1
}
```

Headers:

```text
Content-Type: application/json
Authorization: Bearer <token>   // only needed while calling the external test server
```

Real-time support can be added with Server-Sent Events at `/api/notifications/stream`. For this submission, the UI refreshes after writes and supports manual sync, which keeps the local build simple and reviewable.

## Stage 2

For production storage I would use PostgreSQL. Notifications need reliable writes, filtering by student, sorting by time and priority, and transactional updates when marking reads. PostgreSQL handles this cleanly, gives strong indexing options, and still leaves room for partitioning when the table becomes large.

Schema:

```sql
CREATE TYPE notification_type AS ENUM ('Placement', 'Result', 'Event');

CREATE TABLE notifications (
  id UUID PRIMARY KEY,
  student_id BIGINT NOT NULL,
  notification_type notification_type NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_student_unread_created
  ON notifications (student_id, is_read, created_at DESC);

CREATE INDEX idx_notifications_type_created
  ON notifications (notification_type, created_at DESC);
```

As volume grows, the main problems are oversized indexes, hot reads on every page load, and slow fan-out writes. I would use pagination, composite indexes that match actual queries, table partitioning by month when needed, and a queue for bulk delivery.

## Stage 3

The query is logically fine for one student's unread notifications, but it is slow at scale if the database scans a large table and then sorts:

```sql
SELECT *
FROM notifications
WHERE student_id = 1042 AND is_read = false
ORDER BY created_at ASC;
```

The useful index is not "index every column". That wastes memory and slows writes. The useful index matches the filter and sort:

```sql
CREATE INDEX idx_notifications_student_unread_created_asc
  ON notifications (student_id, is_read, created_at ASC);
```

With that index the database can seek to one student's unread rows and read them in order. Cost becomes close to `O(log n + k)` where `k` is the number of returned rows, instead of scanning millions.

Placement notifications in the last 7 days:

```sql
SELECT student_id, id, message, created_at
FROM notifications
WHERE notification_type = 'Placement'
  AND created_at >= now() - interval '7 days'
ORDER BY created_at DESC;
```

Index:

```sql
CREATE INDEX idx_notifications_type_created_student
  ON notifications (notification_type, created_at DESC, student_id);
```

## Stage 4

Fetching notifications on every page load for every student will pressure the database. I would combine these changes:

- Cache the first page of each student's inbox for a short TTL.
- Use conditional requests or a `lastSeenAt` cursor so unchanged inboxes do not re-fetch everything.
- Push new notification counts through WebSocket/SSE instead of making every page poll.
- Keep pagination mandatory so no client asks for an unbounded inbox.

Tradeoff: caching improves read speed but adds invalidation work when a new notification arrives. Push updates reduce repeated reads but need connection management. The practical answer is to cache the common read path and invalidate the student's cache after writes.

## Stage 5

The original bulk loop is risky because email, DB insert, and push happen inline. If email fails midway, some students receive emails, some get DB records, and retries may duplicate work.

Better design:

```text
function notify_all(student_ids, message):
  job_id = create_job(message)
  for each student_id:
    save_notification(student_id, message, job_id, status='pending')
    enqueue_delivery(job_id, student_id)
  return job_id

worker process:
  read delivery job
  send email with idempotency key
  send push with idempotency key
  mark delivery status as sent or retryable_failed
```

DB save should happen before external delivery. Email and push should be retried independently with idempotency keys. That makes the API fast and reliable even when one provider has a temporary failure.

## Stage 6

Priority is calculated from type weight and recency. Placement is more important than Result, and Result is more important than Event. Recent messages get a small boost.

```js
const typeWeight = { Placement: 3, Result: 2, Event: 1 };

function priorityScore(notification, now = Date.now()) {
  const created = new Date(notification.timestamp).getTime();
  const hoursOld = Math.max(0, (now - created) / 36e5);
  const recency = Math.max(0, 72 - hoursOld) / 72;
  return typeWeight[notification.type] * 100 + recency * 50;
}
```

The backend implements this in `notification-app-be/server.js`. The list endpoint sorts by priority by default and returns the score in each notification object. To maintain top 10 efficiently in production, keep a small sorted set per student in Redis and update it when new notifications arrive. The database remains the source of truth.

## Stage 7

The frontend now has a complete notifications page with:

- all notifications and priority notifications on the same screen
- type filters for All, Placement, Result, and Event
- unread count
- pagination
- mark read/unread actions
- a small form to create a notification for Postman parity


