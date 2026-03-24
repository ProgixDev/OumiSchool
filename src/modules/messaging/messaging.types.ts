import { Prisma } from "@prisma/client";
import { z } from "zod";

export const SendMessageSchema = z.object({
  conversationId: z.string().uuid(),
  content: z.string().min(1),
});

export const CreateConversationSchema = z.object({
  participantIds: z.array(z.string().uuid()).min(1),
});

export type CreateConversationInput = z.infer<typeof CreateConversationSchema>;
export type SendMessageInput = z.infer<typeof SendMessageSchema>;

export type ConversationRecord = Prisma.ConversationGetPayload<{
  include: {
    participants: {
      include: {
        user: true;
      };
    };
    messages: {
      include: {
        sender: true;
        reads: true;
      };
      where: {
        deletedAt: null;
      };
      orderBy: {
        createdAt: "desc";
      };
    };
  };
}>;

export type MessageRecord = Prisma.MessageGetPayload<{
  include: {
    sender: true;
    reads: true;
  };
}>;

export interface ConversationParticipantDTO {
  id: string;
  email: string;
  role: string;
  name: string | null;
  avatarUrl: string | null;
}

export interface ConversationDTO {
  id: string;
  participantIds: string[];
  participants: ConversationParticipantDTO[];
  lastMessage: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
}

export interface MessageDTO {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  sentAt: string;
  readAt: string | null;
}

export interface MessagingContactDTO {
  id: string;
  role: string;
  email: string;
  name: string | null;
}
