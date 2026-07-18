import { BadRequestException, Body, Controller, Headers, HttpCode, HttpStatus, Post, RawBodyRequest, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { PaymentsService } from "./payments.service";
import { CreatePaymentIntentDto } from "./dto/create-payment-intent.dto";

@Controller("payments")
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post("intent")
  @UseGuards(JwtAuthGuard)
  createIntent(@CurrentUser() user: { id: string }, @Body() dto: CreatePaymentIntentDto) {
    return this.payments.createPaymentIntent(user.id, dto.orderId);
  }

  @Post("webhook")
  @HttpCode(HttpStatus.OK)
  async webhook(@Req() req: RawBodyRequest<Request>, @Headers("stripe-signature") signature: string) {
    if (!signature || !req.rawBody) {
      throw new BadRequestException("Assinatura ausente");
    }
    await this.payments.handleWebhook(req.rawBody, signature);
    return { received: true };
  }
}
