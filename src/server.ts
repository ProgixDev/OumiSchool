import { createServer } from "http";
import app from "./app";
import { prisma } from "./shared/db/prisma";
import { startSubscriptionExpiryJob } from "./jobs/subscription-expiry.job";
import { initMessagingRealtime } from "./modules/messaging/messaging.realtime";

const PORT = process.env.PORT ?? 4000;
const HOST = process.env.HOST ?? "0.0.0.0";

async function bootstrap() {
  try {
    await prisma.$connect();
    console.log("✅ Database connected");

    const httpServer = createServer(app);
    initMessagingRealtime(httpServer);

    httpServer.listen(Number(PORT), HOST, () => {
      console.log(`🚀 Server running on http://${HOST}:${PORT}`);
    });

    startSubscriptionExpiryJob();
  } catch (error) {
    console.error("❌ Failed to start server:", error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

process.on("SIGTERM", async () => {
  console.log("SIGTERM received, shutting down gracefully...");
  await prisma.$disconnect();
  process.exit(0);
});

process.on("SIGINT", async () => {
  console.log("SIGINT received, shutting down gracefully...");
  await prisma.$disconnect();
  process.exit(0);
});

bootstrap();
