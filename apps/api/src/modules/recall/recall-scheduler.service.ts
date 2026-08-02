import { Injectable } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";
import { RECALL_DISPATCH_QUEUE } from "./recall-dispatch.constants";

/** FR-010 — janelas de recall a partir do Quote (preview 3D visto, sem Order criado). */
export const RECALL_DELAYS: { label: string; delayMs: number }[] = [
  { label: "1h", delayMs: 60 * 60 * 1000 },
  { label: "24h", delayMs: 24 * 60 * 60 * 1000 },
  { label: "72h", delayMs: 72 * 60 * 60 * 1000 },
  { label: "7d", delayMs: 7 * 24 * 60 * 60 * 1000 }
];

export function recallJobId(quoteId: string, label: string): string {
  return `recall-${quoteId}-${label}`;
}

@Injectable()
export class RecallSchedulerService {
  constructor(@InjectQueue(RECALL_DISPATCH_QUEUE) private readonly queue: Queue) {}

  async scheduleForQuote(quoteId: string): Promise<void> {
    for (const { label, delayMs } of RECALL_DELAYS) {
      await this.queue.add(
        "dispatch",
        { quoteId, label },
        { jobId: recallJobId(quoteId, label), delay: delayMs }
      );
    }
  }

  /** Chamado quando o dispatch detecta conversão — remove os jobs ainda não disparados. */
  async cancelRemaining(quoteId: string, exceptLabel: string): Promise<void> {
    for (const { label } of RECALL_DELAYS) {
      if (label === exceptLabel) continue;
      const job = await this.queue.getJob(recallJobId(quoteId, label));
      await job?.remove();
    }
  }
}
