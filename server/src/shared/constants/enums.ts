// Code-based enums — these replace database-level enums.
// All DB columns storing these values are typed as String.
// Services validate against these constants before writing to the DB.

export const UserRole = {
  ADMIN: "ADMIN",
  PARENT: "PARENT",
  TUTOR: "TUTOR",
  CHILD: "CHILD",
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const AccountStatus = {
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE",
  SUSPENDED: "SUSPENDED",
} as const;
export type AccountStatus = (typeof AccountStatus)[keyof typeof AccountStatus];

export const TutorApprovalStatus = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  DEACTIVATED: "DEACTIVATED",
} as const;
export type TutorApprovalStatus =
  (typeof TutorApprovalStatus)[keyof typeof TutorApprovalStatus];

export const SessionStatus = {
  PENDING_PAYMENT: "PENDING_PAYMENT",
  REQUESTED: "REQUESTED",
  ACCEPTED: "ACCEPTED",
  REJECTED: "REJECTED",
  SCHEDULED: "SCHEDULED",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
} as const;
export type SessionStatus = (typeof SessionStatus)[keyof typeof SessionStatus];

// Valid session state transitions
// Flow: REQUESTED → ACCEPTED → PENDING_PAYMENT → SCHEDULED → COMPLETED
export const SESSION_TRANSITIONS: Record<SessionStatus, SessionStatus[]> = {
  [SessionStatus.REQUESTED]: [
    SessionStatus.ACCEPTED,
    SessionStatus.REJECTED,
    SessionStatus.CANCELLED,
  ],
  [SessionStatus.ACCEPTED]: [
    SessionStatus.PENDING_PAYMENT,
    SessionStatus.CANCELLED,
  ],
  [SessionStatus.PENDING_PAYMENT]: [
    SessionStatus.SCHEDULED,
    SessionStatus.ACCEPTED, // rollback on payment cancel/failure
    SessionStatus.CANCELLED,
  ],
  [SessionStatus.SCHEDULED]: [SessionStatus.CANCELLED, SessionStatus.COMPLETED],
  [SessionStatus.REJECTED]: [],
  [SessionStatus.COMPLETED]: [],
  [SessionStatus.CANCELLED]: [],
};

export const SubscriptionStatus = {
  ACTIVE: "ACTIVE",
  INACTIVE: "INACTIVE",
  CANCELLED: "CANCELLED",
  EXPIRED: "EXPIRED",
} as const;
export type SubscriptionStatus =
  (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus];

export const ResourceStatus = {
  DRAFT: "DRAFT",
  PUBLISHED: "PUBLISHED",
  ARCHIVED: "ARCHIVED",
} as const;
export type ResourceStatus =
  (typeof ResourceStatus)[keyof typeof ResourceStatus];

export const ResourceType = {
  DOCUMENT: "document",
  VIDEO: "video",
  INTERACTIVE: "interactive",
} as const;
export type ResourceType = (typeof ResourceType)[keyof typeof ResourceType];

export const ActivityType = {
  LESSON: "lesson",
  EXERCISE: "exercise",
  QUIZ: "quiz",
  RESOURCE: "resource",
  GAME: "game",
} as const;
export type ActivityType = (typeof ActivityType)[keyof typeof ActivityType];

export const SessionMode = {
  ONLINE: "online",
  PRESENTIAL: "presential",
} as const;
export type SessionMode = (typeof SessionMode)[keyof typeof SessionMode];

export const SessionType = {
  INDIVIDUAL: "individual",
  GROUP: "group",
} as const;
export type SessionType = (typeof SessionType)[keyof typeof SessionType];

export const CalendarEventType = {
  EVENT: "event",
  SELF_DIRECTED: "self_directed",
} as const;
export type CalendarEventType =
  (typeof CalendarEventType)[keyof typeof CalendarEventType];

export const NotificationType = {
  // Sessions
  SESSION_REQUESTED: "SESSION_REQUESTED", // → tutor: parent booked a session
  SESSION_ACCEPTED: "SESSION_ACCEPTED", // → parent: tutor accepted
  SESSION_REJECTED: "SESSION_REJECTED", // → parent: tutor rejected
  SESSION_CANCELLED: "SESSION_CANCELLED", // → parent: session cancelled
  SESSION_COMPLETED: "SESSION_COMPLETED", // → parent: session completed
  SESSION_REMINDER: "SESSION_REMINDER", // → parent + tutor: starts soon (scheduled job)
  SESSION_PAYMENT_REQUIRED: "SESSION_PAYMENT_REQUIRED", // → parent: tutor accepted, please pay
  SESSION_SCHEDULED: "SESSION_SCHEDULED", // → tutor: parent paid, session confirmed
  SESSION_MEETING_LINK_ADDED: "SESSION_MEETING_LINK_ADDED", // → parent: tutor added meeting link
  // Payments
  PAYMENT_RECEIVED: "PAYMENT_RECEIVED", // → parent: payment confirmed
  PAYMENT_FAILED: "PAYMENT_FAILED", // → parent: payment failed
  ORDER_REFUNDED: "ORDER_REFUNDED", // → parent: refund processed
  // Subscriptions
  SUBSCRIPTION_EXPIRING: "SUBSCRIPTION_EXPIRING", // → parent: expiring soon
  SUBSCRIPTION_EXPIRED: "SUBSCRIPTION_EXPIRED", // → parent: expired
  // Messaging
  NEW_MESSAGE: "NEW_MESSAGE", // → recipient: new message
  // Reviews
  REVIEW_RECEIVED: "REVIEW_RECEIVED", // → tutor: parent left a review
  // Tutor account
  TUTOR_APPROVED: "TUTOR_APPROVED", // → tutor: application approved
  TUTOR_REJECTED: "TUTOR_REJECTED", // → tutor: application rejected
} as const;
export type NotificationType =
  (typeof NotificationType)[keyof typeof NotificationType];

export const OrderType = {
  RESOURCE: "RESOURCE",
  SESSION: "SESSION",
  SUBSCRIPTION: "SUBSCRIPTION",
} as const;
export type OrderType = (typeof OrderType)[keyof typeof OrderType];

export const OrderStatus = {
  PENDING: "PENDING",
  PAID: "PAID",
  FAILED: "FAILED",
  REFUNDED: "REFUNDED",
  CANCELLED: "CANCELLED",
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

export const Grade = {
  MATERNELLE: "Maternelle",
  CP: "CP",
  CE1: "CE1",
  CE2: "CE2",
  CM1: "CM1",
  CM2: "CM2",
  SIXIEME: "6ème",
  CINQUIEME: "5ème",
  QUATRIEME: "4ème",
  TROISIEME: "3ème",
} as const;
export type Grade = (typeof Grade)[keyof typeof Grade];
