import { Router } from "express";
import { stripeWebhook } from "./payments.controller";

const webhookRouter = Router();

webhookRouter.post("/", stripeWebhook);

export default webhookRouter;
