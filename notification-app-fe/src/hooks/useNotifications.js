import { useState, useEffect } from "react";
import { fetchNotifications } from "../api/notifications";

export function useNotifications({ type, page, unread, refreshKey = 0 }) {
  const [notifications, setNotifications] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;

    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const data = await fetchNotifications({ type, page, unread });
        if (!ignore) {
          setNotifications(data.notifications ?? []);
          setTotal(data.total ?? 0);
          setTotalPages(data.totalPages ?? 1);
          setUnreadCount(data.unreadCount ?? 0);
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      ignore = true;
    };
  }, [type, page, unread, refreshKey]);

  return { notifications, total, totalPages, unreadCount, loading, error };
}
