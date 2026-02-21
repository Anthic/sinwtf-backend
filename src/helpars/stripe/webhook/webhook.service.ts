import Stripe from "stripe";
import { Request, Response } from "express";
import config from "../../../config";
import stripe from "../stripe";
import { updateStripeAccount } from "./databaseUpdate";

const stripeWebhookHandler = async (req: Request, res: Response) => {
  // @ts-ignore
  const sig = req.headers["stripe-signature"] as string;
  let event: any;

  try {
    event = stripe.webhooks.constructEvent(
      req.body as any,
      sig as string,
      config.stripe.stripe_webhook_secret as string
    );
  } catch (error: any) {
    console.error("Error processing webhook:", error);
    return res.status(400).send(`Webhook Error: ${error.message}`);
  }

  console.log("✅ event type: " + event.type);

  try {
    switch (event.type) {
      case "account.updated":
        await updateStripeAccount(event.data.object.id);
        break;

      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error("Error processing webhook:", error);
    return res.status(500).send("Webhook processing failed");
  }
};

export const webhookService = {
  stripeWebhookHandler,
};
