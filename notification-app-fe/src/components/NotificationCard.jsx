import { Box, Button, Chip, Paper, Stack, Typography } from "@mui/material";

const typeColor = {
  Placement: "success",
  Result: "primary",
  Event: "warning",
};

export function NotificationCard({ notification, onToggleRead }) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2,
        borderRadius: 2,
        borderLeft: 5,
        borderLeftColor: `${typeColor[notification.type]}.main`,
        backgroundColor: notification.isRead ? "background.paper" : "rgba(37, 99, 235, 0.04)",
      }}
    >
      <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={2}>
        <Box>
          <Stack direction="row" spacing={1} flexWrap="wrap" mb={1}>
            <Chip label={notification.type} color={typeColor[notification.type]} size="small" />
            <Chip label={`score ${notification.priorityScore}`} size="small" />
            {!notification.isRead && <Chip label="unread" size="small" color="error" />}
          </Stack>
          <Typography fontWeight={700}>{notification.message}</Typography>
          <Typography variant="body2" color="text.secondary" mt={0.5}>
            Student {notification.studentId} · {new Date(notification.timestamp).toLocaleString()}
          </Typography>
        </Box>
        <Button variant="outlined" onClick={() => onToggleRead(notification)}>
          {notification.isRead ? "Mark unread" : "Mark read"}
        </Button>
      </Stack>
    </Paper>
  );
}
