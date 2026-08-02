import { IsString } from "class-validator";

export class Final3dDto {
  @IsString()
  orderId!: string;
}
