import { ConfigService } from "@nestjs/config";
import Stripe from "stripe";

export const STRIPE_CLIENT = Symbol("STRIPE_CLIENT");

export const stripeClientProvider = {
  provide: STRIPE_CLIENT,
  inject: [ConfigService],
  useFactory: (config: ConfigService) => new Stripe(config.get<string>("STRIPE_SECRET_KEY")!)
};
