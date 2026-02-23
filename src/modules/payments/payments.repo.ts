import { Prisma } from "@prisma/client";
import { prisma } from "../../shared/db/prisma";
import { OrderStatus, OrderType } from "../../shared/constants/enums";

export const paymentsRepo = {
  async findOrCreateStripeCustomer(parentId: string, stripeCustomerId: string) {
    return prisma.parent.update({
      where: { id: parentId },
      data: { stripeCustomerId },
      select: { id: true, stripeCustomerId: true },
    });
  },

  async getParentByUserId(userId: string) {
    return prisma.parent.findUnique({
      where: { userId },
      include: {
        user: { select: { email: true, status: true } },
      },
    });
  },

  async getTutorById(tutorId: string) {
    return prisma.tutor.findUnique({
      where: { id: tutorId },
      include: {
        user: { select: { email: true, status: true } },
        availability: true,
      },
    });
  },

  async getResourceById(resourceId: string) {
    return prisma.resource.findUnique({ where: { id: resourceId } });
  },

  async getPlanById(planId: string) {
    return prisma.plan.findUnique({ where: { id: planId } });
  },

  async getChildByIdAndParent(childId: string, parentId: string) {
    return prisma.child.findFirst({
      where: { id: childId, parentId, deletedAt: null },
    });
  },

  async createOrderAndSession(data: {
    parentId: string;
    tutorId: string;
    childId: string;
    childrenIds: string[];
    startTime: Date;
    endTime: Date;
    subjectId?: string;
    seriesId?: string;
    lessonId?: string;
    mode: string;
    type: string;
    recurring: boolean;
    price: number;
    stripePaymentIntentId: string;
    description: string;
  }) {
    return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const order = await tx.order.create({
        data: {
          parentId: data.parentId,
          type: OrderType.SESSION,
          status: OrderStatus.PENDING,
          stripePaymentIntentId: data.stripePaymentIntentId,
          amount: Math.round(data.price * 100),
          items: {
            create: {
              description: data.description,
              unitAmount: Math.round(data.price * 100),
              quantity: 1,
            },
          },
        },
      });

      const session = await tx.session.create({
        data: {
          tutorId: data.tutorId,
          childId: data.childId,
          parentId: data.parentId,
          subjectId: data.subjectId,
          seriesId: data.seriesId,
          lessonId: data.lessonId,
          mode: data.mode,
          type: data.type,
          recurring: data.recurring,
          startTime: data.startTime,
          endTime: data.endTime,
          status: "PENDING_PAYMENT",
          price: data.price,
          orderId: order.id,
          sessionChildren:
            data.childrenIds.length > 1
              ? {
                  create: data.childrenIds.map((childId) => ({ childId })),
                }
              : undefined,
        },
      });

      return { order, session };
    });
  },

  async createResourceOrder(data: {
    parentId: string;
    resourceId: string;
    amount: number;
    stripePaymentIntentId: string;
    description: string;
  }) {
    return prisma.order.create({
      data: {
        parentId: data.parentId,
        type: OrderType.RESOURCE,
        status: OrderStatus.PENDING,
        stripePaymentIntentId: data.stripePaymentIntentId,
        amount: data.amount,
        metadata: { resourceId: data.resourceId },
        items: {
          create: {
            description: data.description,
            unitAmount: data.amount,
            resourceId: data.resourceId,
            quantity: 1,
          },
        },
      },
    });
  },

  async createSubscriptionOrder(data: {
    parentId: string;
    planId: string;
    amount: number;
    stripePaymentIntentId: string;
    description: string;
  }) {
    return prisma.order.create({
      data: {
        parentId: data.parentId,
        type: OrderType.SUBSCRIPTION,
        status: OrderStatus.PENDING,
        stripePaymentIntentId: data.stripePaymentIntentId,
        amount: data.amount,
        metadata: { planId: data.planId },
        items: {
          create: {
            description: data.description,
            unitAmount: data.amount,
            quantity: 1,
          },
        },
      },
    });
  },

  async findOrderById(orderId: string, parentId?: string) {
    return prisma.order.findFirst({
      where: { id: orderId, ...(parentId ? { parentId } : {}) },
      include: { items: true, entitlements: true },
    });
  },

  async listOrdersByParent(parentId: string) {
    return prisma.order.findMany({
      where: { parentId },
      include: { items: true },
      orderBy: { createdAt: "desc" },
    });
  },

  async listOrdersByParentId(parentId: string) {
    return prisma.order.findMany({
      where: { parentId },
      include: { items: true },
      orderBy: { createdAt: "desc" },
    });
  },

  async updateOrderStatus(orderId: string, status: string) {
    return prisma.order.update({ where: { id: orderId }, data: { status } });
  },

  async findOrderByPaymentIntentId(paymentIntentId: string) {
    return prisma.order.findUnique({
      where: { stripePaymentIntentId: paymentIntentId },
      include: {
        items: true,
        parent: { include: { user: true } },
      },
    });
  },

  async handlePaymentSuccess(orderId: string, orderType: string) {
    return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const order = await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.PAID },
        include: { items: true, parent: true },
      });

      if (orderType === OrderType.SESSION) {
        await tx.session.updateMany({
          where: { orderId },
          data: { status: "REQUESTED" },
        });
      }

      if (orderType === OrderType.RESOURCE) {
        const resourceId = (order.metadata as any)?.resourceId as
          | string
          | undefined;
        if (resourceId) {
          await tx.resourceEntitlement.upsert({
            where: {
              parentId_resourceId: {
                parentId: order.parentId,
                resourceId,
              },
            },
            create: {
              parentId: order.parentId,
              resourceId,
              orderId,
            },
            update: {},
          });
        }
      }

      if (orderType === OrderType.SUBSCRIPTION) {
        const planId = (order.metadata as any)?.planId as string | undefined;
        if (planId) {
          const plan = await tx.plan.findUnique({ where: { id: planId } });
          if (plan) {
            const expiresAt = new Date();
            expiresAt.setMonth(expiresAt.getMonth() + 1);
            await tx.subscription.upsert({
              where: { parentId: order.parentId },
              create: {
                parentId: order.parentId,
                planId,
                status: "ACTIVE",
                expiresAt,
              },
              update: {
                planId,
                status: "ACTIVE",
                expiresAt,
              },
            });
          }
        }
      }

      return order;
    });
  },

  async handlePaymentFailed(orderId: string) {
    return prisma.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.FAILED },
    });
  },

  async handleRefund(orderId: string) {
    return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.order.update({
        where: { id: orderId },
        data: { status: OrderStatus.REFUNDED },
      });
      // Revoke resource entitlement if any
      const order = await tx.order.findUnique({ where: { id: orderId } });
      if (order?.type === OrderType.RESOURCE) {
        const resourceId = (order.metadata as any)?.resourceId as
          | string
          | undefined;
        if (resourceId) {
          await tx.resourceEntitlement.deleteMany({
            where: { orderId, parentId: order.parentId },
          });
        }
      }
    });
  },

  async hasEntitlement(parentId: string, resourceId: string) {
    const ent = await prisma.resourceEntitlement.findUnique({
      where: { parentId_resourceId: { parentId, resourceId } },
    });
    return !!ent;
  },

  async findStripeEventLog(eventId: string) {
    return prisma.stripeEventLog.findUnique({ where: { eventId } });
  },

  async createStripeEventLog(eventId: string, type: string) {
    return prisma.stripeEventLog.create({ data: { eventId, type } });
  },

  async markStripeEventProcessed(eventId: string) {
    return prisma.stripeEventLog.update({
      where: { eventId },
      data: { processed: true, processedAt: new Date() },
    });
  },
};
