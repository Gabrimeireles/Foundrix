import { IsEmail } from "class-validator";

export class CaptureEmailDto {
  @IsEmail()
  email!: string;
}
