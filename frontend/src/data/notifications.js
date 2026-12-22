const minsAgo = (m) => new Date(Date.now() - m * 60000).toISOString();

/** Seed notifications in the same shape used by the mock notification service. */
export const seedNotifications = [
  {
    id: "ntf-1",
    recipientUserId: "u-st-1",
    title: "Complaint assigned",
    message:
      "CMP-1001 has been assigned to Suresh Pawar (Electrical Maintenance).",
    type: "ASSIGNMENT",
    relatedComplaintId: "CMP-1001",
    isRead: false,
    createdAt: minsAgo(180),
  },
  {
    id: "ntf-2",
    recipientUserId: "u-st-1",
    title: "Status updated",
    message:
      "CMP-1004 was marked as Resolved. You can reopen it if the issue persists.",
    type: "STATUS_UPDATE",
    relatedComplaintId: "CMP-1004",
    isRead: false,
    createdAt: minsAgo(60 * 26),
  },
  {
    id: "ntf-3",
    recipientUserId: "u-st-1",
    title: "New comment",
    message: "Suresh Pawar commented on CMP-1001.",
    type: "COMMENT",
    relatedComplaintId: "CMP-1001",
    isRead: true,
    createdAt: minsAgo(60 * 30),
  },
  {
    id: "ntf-4",
    recipientUserId: "u-stf-1",
    title: "New assignment",
    message:
      "CMP-1016 (CRITICAL) — Power socket sparking in Room 112 needs immediate attention.",
    type: "ASSIGNMENT",
    relatedComplaintId: "CMP-1016",
    isRead: false,
    createdAt: minsAgo(35),
  },
  {
    id: "ntf-5",
    recipientUserId: "u-ad-1",
    title: "New complaint",
    message: "CMP-1016 was submitted: Power socket sparking in Room 112.",
    type: "COMPLAINT",
    relatedComplaintId: "CMP-1016",
    isRead: false,
    createdAt: minsAgo(40),
  },
];
