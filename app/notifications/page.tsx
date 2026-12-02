"use client";

import Link from "next/link";
import { useStore } from "@/lib/store";
import { timeAgo } from "@/lib/constants";
import { Container, EmptyState, PageHeader, RequireAuth } from "@/components/ui";

function NotificationList() {
  const { db, user, markAllRead } = useStore();
  const list = db.notifications.filter((n) => n.userId === user?.id);
  const unread = list.filter((n) => !n.read).length;
  return (
    <Container className="py-12 max-w-3xl">
      <PageHeader
        title="Notifications"
        subtitle={unread ? `${unread} unread` : "You're all caught up."}
        action={unread ? <button className="btn btn-secondary" onClick={markAllRead}>Mark all as read</button> : undefined}
      />
      {list.length === 0 ? (
        <EmptyState title="No notifications yet" />
      ) : (
        <ul className="card divide-y divide-[#efebe0] overflow-hidden">
          {list.map((n) => (
            <li key={n.id}>
              <Link href={n.href} className={`flex gap-3 px-5 py-4 hover:bg-[#faf9f5] ${n.read ? "" : "bg-brand-50/50"}`}>
                <span className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${n.read ? "bg-transparent" : "bg-saffron-500"}`} />
                <span className="flex-1">
                  <span className="block text-sm">{n.text}</span>
                  <span className="block text-xs text-[#7a857e] mt-0.5">{timeAgo(n.createdAt)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}

export default function NotificationsPage() {
  return (
    <RequireAuth>
      <NotificationList />
    </RequireAuth>
  );
}
