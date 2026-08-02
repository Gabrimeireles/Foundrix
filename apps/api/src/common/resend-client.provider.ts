import { ConfigService } from "@nestjs/config";
import { Resend } from "resend";

export const RESEND_CLIENT = Symbol("RESEND_CLIENT");

export const resendClientProvider = {
  provide: RESEND_CLIENT,
  inject: [ConfigService],
  // O SDK do Resend valida a chave no construtor e lança se vazia — em
  // dev sem RESEND_API_KEY configurada, isso derrubaria o boot da
  // aplicação inteira. Cai num placeholder: o envio real então falha em
  // tempo de execução, capturado pelos try/catch (best-effort) dos
  // processors que usam RESEND_CLIENT, nunca no boot.
  useFactory: (config: ConfigService) => new Resend(config.get<string>("RESEND_API_KEY") || "re_dev_placeholder")
};
