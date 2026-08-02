import { IsString } from "class-validator";

export class Preview3dDto {
  @IsString()
  cartoonGenerationAttemptId!: string;
}
