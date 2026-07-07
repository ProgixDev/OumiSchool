import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../shared/errors/AppError";
import { NotificationType } from "../../shared/constants/enums";
import { Prisma } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";
import * as repo from "./messaging.repo";
import * as notificationService from "../notifications/notifications.service";
import * as realtime from "./messaging.realtime";
import {
  ConversationRecord,
  ConversationDTO,
  ConversationParticipantDTO,
  CreateConversationInput,
  MessagingContactDTO,
  MessageDTO,
  MessageRecord,
  SendMessageInput,
} from "./messaging.types";

async function ensureConversationMember(
  userId: string,
  conversationId: string,
): Promise<ConversationRecord> {
  const conversation = await repo.findConversationById(conversationId);
  if (!conversation) {
    throw new NotFoundError("Conversation not found");
  }

  const isMember = conversation.participants.some(
    (participant) => participant.userId === userId,
  );
  if (!isMember) {
    throw new ForbiddenError("Only participants can access conversation");
  }

  return conversation;
}

function normalizeName(value: string | null | undefined): string | null {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed ? trimmed : null;
}

function userDisplayName(user: {
  email: string;
  role: string;
  parent: { firstName: string; lastName: string } | null;
  tutor: { firstName: string | null; lastName: string | null } | null;
  child: { name: string } | null;
}): string | null {
  if (user.child?.name) return normalizeName(user.child.name);
  if (user.parent) {
    const fullName = `${user.parent.firstName} ${user.parent.lastName}`;
    return normalizeName(fullName);
  }
  if (user.tutor) {
    const fullName =
      `${user.tutor.firstName ?? ""} ${user.tutor.lastName ?? ""}`.trim();
    if (fullName) return normalizeName(fullName);
  }
  return null;
}

function toParticipantDTO(
  participant: ConversationRecord["participants"][number],
): ConversationParticipantDTO {
  const u = participant.user as typeof participant.user & {
    parent: {
      firstName: string;
      lastName: string;
      avatarUrl: string | null;
    } | null;
    tutor: { firstName: string | null; lastName: string | null } | null;
    child: { name: string; avatarUrl: string | null } | null;
  };
  return {
    id: u.id,
    email: u.email,
    role: u.role,
    name: userDisplayName({
      email: u.email,
      role: u.role,
      parent: u.parent ?? null,
      tutor: u.tutor ?? null,
      child: u.child ?? null,
    }),
    avatarUrl: u.parent?.avatarUrl ?? u.child?.avatarUrl ?? null,
  };
}

function toMessageDTO(message: MessageRecord, userId: string): MessageDTO {
  return {
    id: message.id,
    conversationId: message.conversationId,
    senderId: message.senderId,
    content: message.content,
    sentAt: message.createdAt.toISOString(),
    readAt:
      message.reads
        .find((read) => read.userId === userId)
        ?.readAt.toISOString() ?? null,
  };
}

function toConversationDTO(
  conversation: ConversationRecord,
  userId: string,
): ConversationDTO {
  const participantIds = conversation.participants.map(
    (participant) => participant.userId,
  );
  const participants = conversation.participants
    .filter((participant) => participant.userId !== userId)
    .map(toParticipantDTO);
  const visibleParticipants =
    participants.length > 0
      ? participants
      : conversation.participants.map(toParticipantDTO);
  const latest = conversation.messages[0];
  const unreadCount = conversation.messages.filter(
    (message) =>
      message.senderId !== userId &&
      !message.reads.some((read) => read.userId === userId),
  ).length;

  return {
    id: conversation.id,
    participantIds,
    participants: visibleParticipants,
    lastMessage: latest?.content ?? null,
    lastMessageAt: latest?.createdAt.toISOString() ?? null,
    unreadCount,
  };
}

async function emitUnreadForUsers(userIds: string[]): Promise<void> {
  await Promise.all(
    userIds.map(async (id) => {
      const { unreadCount } = await getUnreadCount(id);
      realtime.emitUnreadUpdated(id, unreadCount);
    }),
  );
}

export async function listConversations(
  userId: string,
): Promise<ConversationDTO[]> {
  const rows = await repo.findConversationsByUserId(userId);
  return rows.map((row) => toConversationDTO(row, userId));
}

export async function listContacts(
  userId: string,
  query?: string,
): Promise<MessagingContactDTO[]> {
  const currentUser = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      parent: true,
      child: true,
    },
  });
  if (!currentUser) {
    throw new NotFoundError("User not found");
  }

  const candidateIds = new Set<string>();

  const conversationRows = await repo.findConversationsByUserId(userId);
  conversationRows.forEach((conversation) => {
    conversation.participants.forEach((participant) => {
      if (participant.userId !== userId) candidateIds.add(participant.userId);
    });
  });

  if (currentUser.role === "PARENT") {
    const sessions = await prisma.session.findMany({
      where: { parent: { userId } },
      select: {
        tutor: { select: { userId: true } },
        child: { select: { userId: true } },
      },
    });
    sessions.forEach((session) => {
      candidateIds.add(session.tutor.userId);
      if (session.child.userId) candidateIds.add(session.child.userId);
    });
  } else if (currentUser.role === "TUTOR") {
    const sessions = await prisma.session.findMany({
      where: { tutor: { userId } },
      select: {
        parent: { select: { userId: true } },
        child: { select: { userId: true } },
      },
    });
    sessions.forEach((session) => {
      candidateIds.add(session.parent.userId);
      if (session.child.userId) candidateIds.add(session.child.userId);
    });
  } else if (currentUser.role === "CHILD") {
    const sessions = await prisma.session.findMany({
      where: { child: { userId } },
      select: {
        parent: { select: { userId: true } },
        tutor: { select: { userId: true } },
      },
    });
    sessions.forEach((session) => {
      candidateIds.add(session.parent.userId);
      candidateIds.add(session.tutor.userId);
    });
    if (currentUser.child?.parentId) {
      const parent = await prisma.parent.findUnique({
        where: { id: currentUser.child.parentId },
        select: { userId: true },
      });
      if (parent?.userId) candidateIds.add(parent.userId);
    }
  } else if (currentUser.role === "ADMIN") {
    const users = await prisma.user.findMany({
      where: { status: "ACTIVE", id: { not: userId } },
      select: { id: true },
      take: 200,
    });
    users.forEach((user) => candidateIds.add(user.id));
  }

  const where: Prisma.UserWhereInput = {
    id: { in: Array.from(candidateIds) },
    status: "ACTIVE",
  };
  if (query?.trim()) {
    const q = query.trim();
    where.OR = [
      { email: { contains: q, mode: "insensitive" } },
      { parent: { is: { firstName: { contains: q, mode: "insensitive" } } } },
      { parent: { is: { lastName: { contains: q, mode: "insensitive" } } } },
      { child: { is: { name: { contains: q, mode: "insensitive" } } } },
    ];
  }

  const users = await prisma.user.findMany({
    where,
    include: {
      parent: {
        select: {
          firstName: true,
          lastName: true,
        },
      },
      tutor: {
        select: {
          firstName: true,
          lastName: true,
        },
      },
      child: {
        select: {
          name: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return users.map((user) => ({
    id: user.id,
    role: user.role,
    email: user.email,
    name: userDisplayName(user),
  }));
}

export async function createConversation(
  userId: string,
  data: CreateConversationInput,
): Promise<ConversationDTO> {
  const participants = Array.from(new Set([userId, ...data.participantIds]));
  if (participants.length < 2) {
    throw new ValidationError(
      "Conversation requires at least two participants",
    );
  }

  const users = await prisma.user.findMany({
    where: { id: { in: participants } },
  });
  if (users.length !== participants.length) {
    throw new ValidationError("One or more participants do not exist");
  }

  const existingRows = await repo.findConversationsByUserId(userId);
  const targetSet = new Set(participants);
  const existing = existingRows.find((conversation) => {
    if (conversation.participants.length !== targetSet.size) return false;
    return conversation.participants.every((participant) =>
      targetSet.has(participant.userId),
    );
  });

  const conversation =
    existing ?? (await repo.createConversation(participants));
  const dto = toConversationDTO(conversation, userId);
  realtime.emitConversationUpdated(participants, dto);
  await emitUnreadForUsers(participants);
  return dto;
}

export async function getConversation(
  userId: string,
  id: string,
): Promise<ConversationDTO> {
  const conversation = await ensureConversationMember(userId, id);
  return toConversationDTO(conversation, userId);
}

export async function listMessages(
  userId: string,
  conversationId: string,
): Promise<MessageDTO[]> {
  await ensureConversationMember(userId, conversationId);
  const rows = await repo.findMessagesByConversationId(conversationId);
  return rows.map((row) => toMessageDTO(row, userId));
}

export async function sendMessage(
  userId: string,
  data: SendMessageInput,
): Promise<MessageDTO> {
  const conversation = await ensureConversationMember(
    userId,
    data.conversationId,
  );

  const message = await repo.createMessage({
    conversationId: data.conversationId,
    senderId: userId,
    content: data.content,
  });

  await Promise.all(
    conversation.participants
      .filter((participant) => participant.userId !== userId)
      .map((participant) =>
        notificationService.createNotification(
          participant.userId,
          NotificationType.NEW_MESSAGE,
          {
            conversationId: data.conversationId,
            messageId: message.id,
          },
        ),
      ),
  );

  const dto = toMessageDTO(message, userId);
  realtime.emitMessageCreated(data.conversationId, dto);
  const refreshedConversation = await repo.findConversationById(
    data.conversationId,
  );
  if (refreshedConversation) {
    conversation.participants.forEach((participant) => {
      realtime.emitConversationUpdated(
        [participant.userId],
        toConversationDTO(refreshedConversation, participant.userId),
      );
    });
  }
  await emitUnreadForUsers(
    conversation.participants.map((participant) => participant.userId),
  );
  return dto;
}

export async function getUnreadCount(
  userId: string,
): Promise<{ unreadCount: number }> {
  const unreadCount = await repo.countUnreadByUser(userId);
  return { unreadCount };
}

export async function markConversationRead(
  userId: string,
  conversationId: string,
): Promise<void> {
  const conversation = await ensureConversationMember(userId, conversationId);
  await repo.markConversationRead(conversationId, userId);
  realtime.emitConversationRead(
    conversationId,
    userId,
    new Date().toISOString(),
  );
  const participantIds = conversation.participants.map(
    (participant) => participant.userId,
  );
  const refreshedConversation = await repo.findConversationById(conversationId);
  if (refreshedConversation) {
    participantIds.forEach((participantId) => {
      realtime.emitConversationUpdated(
        [participantId],
        toConversationDTO(refreshedConversation, participantId),
      );
    });
  }
  await emitUnreadForUsers(participantIds);
}

export async function markMessageRead(
  userId: string,
  messageId: string,
): Promise<MessageDTO> {
  const message = await repo.findMessageById(messageId);
  if (!message || message.deletedAt) {
    throw new NotFoundError("Message not found");
  }

  const isMember = message.conversation.participants.some(
    (participant) => participant.userId === userId,
  );
  if (!isMember) {
    throw new ForbiddenError("Only conversation participants can mark reads");
  }

  const read = await repo.markMessageRead(messageId, userId);
  realtime.emitMessageRead(
    message.conversationId,
    messageId,
    userId,
    read.readAt.toISOString(),
  );
  const participantIds = message.conversation.participants.map(
    (participant) => participant.userId,
  );
  const refreshedConversation = await repo.findConversationById(
    message.conversationId,
  );
  if (refreshedConversation) {
    participantIds.forEach((participantId) => {
      realtime.emitConversationUpdated(
        [participantId],
        toConversationDTO(refreshedConversation, participantId),
      );
    });
  }
  await emitUnreadForUsers(participantIds);

  const refreshed = await repo.findMessageById(messageId);
  if (!refreshed) {
    throw new NotFoundError("Message not found after update");
  }

  return toMessageDTO(refreshed, userId);
}
