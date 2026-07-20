import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { OrderStatus, QuoteStatus } from "@prisma/client";
import Stripe from "stripe";
import { PrismaService } from "../../prisma/prisma.service";
import { STRIPE_CLIENT } from "./stripe-client.provider";
import { OrderTimelineService } from "../orders/order-timeline.service";

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    @Inject(STRIPE_CLIENT) private readonly stripe: Stripe,
    private readonly timeline: OrderTimelineService
  ) {}

  /**
   * FR-009 — cobrança única pelo valor integral do Quote. Não existe
   * parâmetro de valor parcial em lugar nenhum desta chamada.
   */
  async createPaymentIntent(userId: string, orderId: string): Promise<{ clientSecret: string }> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { quote: true, payment: true } });
    if (!order || order.userId !== userId) throw new NotFoundException();
    if (order.payment) throw new BadRequestException("Este pedido já tem um pagamento associado");

    const amountBrl = order.quote.priceBrl;
    const intent = await this.stripe.paymentIntents.create({
      amount: brlToCents(amountBrl.toNumber()),
      currency: "brl",
      metadata: { orderId: order.id }
    });

    await this.prisma.payment.create({
      data: {
        orderId: order.id,
        stripePaymentId: intent.id,
        amountBrl,
        status: "pending"
      }
    });

    return { clientSecret: intent.client_secret! };
  }

  /** FR-008 — só libera produção após o webhook confirmar; idempotente por stripePaymentId. */
  async handleWebhook(rawBody: Buffer, signature: string): Promise<void> {
    const event = this.stripe.webhooks.constructEvent(rawBody, signature, this.config.get<string>("STRIPE_WEBHOOK_SECRET")!);

    if (event.type === "payment_intent.succeeded") {
      await this.onPaymentSucceeded(event.data.object as Stripe.PaymentIntent);
    } else if (event.type === "payment_intent.payment_failed") {
      await this.onPaymentFailed(event.data.object as Stripe.PaymentIntent);
    }
  }

  private async onPaymentSucceeded(intent: Stripe.PaymentIntent): Promise<void> {
    const payment = await this.prisma.payment.findUnique({ where: { stripePaymentId: intent.id }, include: { order: true } });
    if (!payment) {
      this.logger.warn(`Webhook succeeded para stripePaymentId desconhecido: ${intent.id}`);
      return;
    }
    if (payment.status === "succeeded") {
      return; // reentrega do webhook — idempotente, nada a fazer
    }

    await this.prisma.$transaction([
      this.prisma.payment.update({ where: { id: payment.id }, data: { status: "succeeded" } }),
      this.prisma.order.update({ where: { id: payment.orderId }, data: { status: OrderStatus.IN_PRODUCTION } }),
      this.prisma.quote.update({ where: { id: payment.order.quoteId }, data: { status: QuoteStatus.CLOSED, closedAt: new Date() } }),
      this.timeline.statusEventCreateOp(payment.orderId, OrderStatus.IN_PRODUCTION)
    ]);
    await this.timeline.notifyStatusChange(payment.orderId, OrderStatus.IN_PRODUCTION);
  }

  private async onPaymentFailed(intent: Stripe.PaymentIntent): Promise<void> {
    await this.prisma.payment.updateMany({ where: { stripePaymentId: intent.id, status: "pending" }, data: { status: "failed" } });
  }
}

function brlToCents(amountBrl: number): number {
  return Math.round(amountBrl * 100);
}
