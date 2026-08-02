import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Inject, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Job } from "bullmq";
import { QuoteStatus, RecallChannel } from "@prisma/client";
import { Resend } from "resend";
import { PrismaService } from "../../prisma/prisma.service";
import { RESEND_CLIENT } from "../../common/resend-client.provider";
import { RecallTokenService } from "./recall-token.service";
import { RecallSchedulerService } from "./recall-scheduler.service";
import { recallEmailHtml, recallEmailSubject } from "./templates/recall-email.template";
import { RECALL_DISPATCH_QUEUE, RecallDispatchJobData } from "./recall-dispatch.constants";

export { RECALL_DISPATCH_QUEUE };

@Processor(RECALL_DISPATCH_QUEUE)
export class RecallDispatchProcessor extends WorkerHost {
  private readonly logger = new Logger(RecallDispatchProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly tokenService: RecallTokenService,
    private readonly scheduler: RecallSchedulerService,
    @Inject(RESEND_CLIENT) private readonly resend: Resend
  ) {
    super();
  }

  async process(job: Job<RecallDispatchJobData>): Promise<void> {
    await this.dispatch(job.data.quoteId, job.data.label);
  }

  /** Corpo do processor extraído — testável diretamente, sem precisar simular um Job do BullMQ. */
  async dispatch(quoteId: string, label: string): Promise<void> {
    const quote = await this.prisma.quote.findUnique({ where: { id: quoteId }, include: { order: true, user: true } });
    if (!quote) return;

    // Já convertido (Order criado, pago ou não) — cancela os jobs restantes e não envia (FR-010).
    if (quote.order) {
      await this.scheduler.cancelRemaining(quoteId, label);
      await this.prisma.recallEvent.updateMany({ where: { quoteId, convertedAt: null }, data: { convertedAt: new Date() } });
      return;
    }

    const now = new Date();
    if (quote.expiresAt < now && quote.status === QuoteStatus.PENDING) {
      // FR-006 — a partir daqui só o link de recall (com token assinado) consegue reabrir este Quote.
      await this.prisma.quote.update({ where: { id: quoteId }, data: { status: QuoteStatus.EXPIRED } });
    }

    const token = this.tokenService.create(quoteId);
    const webUrl = this.config.get<string>("WEB_URL", "http://localhost:5173");
    const reopenUrl = `${webUrl}/recall/${quoteId}/reopen?token=${token}`;

    await this.prisma.recallEvent.create({ data: { quoteId, channel: RecallChannel.EMAIL, label, sentAt: now } });

    try {
      await this.resend.emails.send({
        from: "Foundrix <lembretes@foundrix.com>",
        to: quote.user.email,
        subject: recallEmailSubject(label),
        html: recallEmailHtml(reopenUrl, label)
      });
    } catch (err) {
      this.logger.warn(`Falha ao enviar e-mail de recall (${label}) para o quote ${quoteId}: ${(err as Error).message}`);
    }
  }
}
