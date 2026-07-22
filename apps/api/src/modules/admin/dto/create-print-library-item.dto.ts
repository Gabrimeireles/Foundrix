import { IsOptional, IsString, MinLength } from "class-validator";

export class CreatePrintLibraryItemDto {
  @IsString()
  @MinLength(2)
  title!: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  material?: string;

  @IsOptional()
  @IsString()
  style?: string;

  @IsString()
  @MinLength(1)
  imageUrl!: string;
}
