import { IsOptional, IsString, MinLength } from "class-validator";

export class CompleteRegistrationDto {
  @IsString()
  @MinLength(8)
  password!: string;

  @IsOptional()
  @IsString()
  name?: string;
}
