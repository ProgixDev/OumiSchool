import { Server as HttpServer } from "http";
import jwt from "jsonwebtoken";
import { Server, Socket } from "socket.io";
import { AuthPayload } from "../../middleware/auth.middleware";
import { ConversationDTO, MessageDTO } from "./messaging.types";

type MessagingSocket = Socket<
  Record<string, never>,
  Record<string, never>,
  Record<string, never>,
  { user: AuthPayload }
>;

let io: Server | null = null;

function userRoom(userId: string): string {
  return `user:${userId}`;
}

function conversationRoom(conversationId: string): string {
  return `conversation:${conversationId}`;
}

function resolveToken(socket: Socket): string | null {
  const authToken =
    typeof socket.handshake.auth?.token === "string"
      ? socket.handshake.auth.token
      : null;
  if (authToken) return authToken.replace(/^Bearer\s+/i, "");

  const authHeader = socket.handshake.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }

  return null;
}

export function initMessagingRealtime(server: HttpServer): Server {
  if (io) return io;

  io = new Server(server, {
    cors: {
      origin: process.env.ALLOWED_ORIGINS?.split(",") ?? "*",
      credentials: true,
    },
  });

  io.use((socket: MessagingSocket, next: (err?: Error) => void) => {
    const token = resolveToken(socket);
    if (!token) {
      next(new Error("Missing auth token"));
      return;
    }

    try {
      const payload = jwt.verify(
        token,
        process.env.JWT_SECRET as string,
      ) as AuthPayload;
      socket.data.user = payload;
      next();
    } catch {
      next(new Error("Invalid auth token"));
    }
  });

  io.on("connection", (socket: MessagingSocket) => {
    const { userId } = socket.data.user;
    socket.join(userRoom(userId));

    socket.on("conversation:join", (conversationId: unknown) => {
      if (typeof conversationId !== "string" || !conversationId) return;
      socket.join(conversationRoom(conversationId));
    });

    socket.on("conversation:leave", (conversationId: unknown) => {
      if (typeof conversationId !== "string" || !conversationId) return;
      socket.leave(conversationRoom(conversationId));
    });
  });

  return io;
}

function getIO(): Server | null {
  return io;
}

export function emitMessageCreated(
  conversationId: string,
  message: MessageDTO,
): void {
  const socket = getIO();
  if (!socket) return;
  socket.to(conversationRoom(conversationId)).emit("message:created", {
    conversationId,
    message,
  });
}

export function emitConversationUpdated(
  participantUserIds: string[],
  conversation: ConversationDTO,
): void {
  const socket = getIO();
  if (!socket) return;
  participantUserIds.forEach((participantId) => {
    socket.to(userRoom(participantId)).emit("conversation:updated", {
      conversation,
    });
  });
}

export function emitUnreadUpdated(userId: string, unreadCount: number): void {
  const socket = getIO();
  if (!socket) return;
  socket.to(userRoom(userId)).emit("unread:updated", { unreadCount });
}

export function emitConversationRead(
  conversationId: string,
  readByUserId: string,
  readAt: string,
): void {
  const socket = getIO();
  if (!socket) return;
  socket.to(conversationRoom(conversationId)).emit("conversation:read", {
    conversationId,
    userId: readByUserId,
    readAt,
  });
}

export function emitMessageRead(
  conversationId: string,
  messageId: string,
  readByUserId: string,
  readAt: string,
): void {
  const socket = getIO();
  if (!socket) return;
  socket.to(conversationRoom(conversationId)).emit("message:read", {
    conversationId,
    messageId,
    userId: readByUserId,
    readAt,
  });
}
