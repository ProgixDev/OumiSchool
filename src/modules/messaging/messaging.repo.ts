import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";

export type DbClient = PrismaClient | Prisma.TransactionClient;

const conversationInclude = {
  participants: {
    include: {
      user: {
        include: {
          parent: {
            select: { firstName: true, lastName: true, avatarUrl: true },
          },
          tutor: { select: { firstName: true, lastName: true } },
          child: { select: { name: true, avatarUrl: true } },
        },
      },
    },
  },
  messages: {
    where: {
      deletedAt: null,
    },
    include: {
      sender: true,
      reads: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  },
} satisfies Prisma.ConversationInclude;

export function findConversationsByUserId(
  userId: string,
  db: DbClient = prisma,
) {
  return db.conversation.findMany({
    where: { participants: { some: { userId } } },
    include: conversationInclude,
    orderBy: { createdAt: "desc" },
  });
}

export function findConversationById(id: string, db: DbClient = prisma) {
  return db.conversation.findUnique({
    where: { id },
    include: conversationInclude,
  });
}

export function createConversation(
  participantIds: string[],
  db: DbClient = prisma,
) {
  return db.conversation.create({
    data: {
      participants: {
        createMany: {
          data: participantIds.map((userId) => ({ userId })),
        },
      },
    },
    include: conversationInclude,
  });
}

export function findMessagesByConversationId(
  conversationId: string,
  db: DbClient = prisma,
) {
  return db.message.findMany({
    where: { conversationId, deletedAt: null },
    include: {
      sender: true,
      reads: true,
    },
    orderBy: { createdAt: "asc" },
  });
}

export function createMessage(
  data: Prisma.MessageUncheckedCreateInput,
  db: DbClient = prisma,
) {
  return db.message.create({
    data,
    include: {
      sender: true,
      reads: true,
    },
  });
}

export function markMessageRead(
  messageId: string,
  userId: string,
  db: DbClient = prisma,
) {
  return db.messageRead.upsert({
    where: {
      messageId_userId: {
        messageId,
        userId,
      },
    },
    create: {
      messageId,
      userId,
    },
    update: {
      readAt: new Date(),
    },
  });
}

export async function countUnreadByUser(userId: string, db: DbClient = prisma) {
  // Count messages in user's conversations that haven't been read by user
  const conversations = await db.conversation.findMany({
    where: { participants: { some: { userId } } },
    select: { id: true },
  });
  const conversationIds = conversations.map((c) => c.id);

  return db.message.count({
    where: {
      conversationId: { in: conversationIds },
      deletedAt: null,
      senderId: { not: userId },
      reads: { none: { userId } },
    },
  });
}

export async function markConversationRead(
  conversationId: string,
  userId: string,
  db: DbClient = prisma,
) {
  const messages = await db.message.findMany({
    where: { conversationId, deletedAt: null, senderId: { not: userId } },
    select: { id: true },
  });

  const data = messages.map((m) => ({ messageId: m.id, userId }));
  if (data.length === 0) return;

  await db.messageRead.createMany({ data, skipDuplicates: true });
}

export function findMessageById(messageId: string, db: DbClient = prisma) {
  return db.message.findUnique({
    where: { id: messageId },
    include: {
      conversation: {
        include: {
          participants: true,
        },
      },
      sender: true,
      reads: true,
    },
  });
}
