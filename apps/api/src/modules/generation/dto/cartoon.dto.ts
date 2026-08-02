import { IsIn } from "class-validator";
import { CARTOON_STYLES } from "../cartoon-styles";

const STYLE_KEYS = Object.keys(CARTOON_STYLES) as Array<keyof typeof CARTOON_STYLES>;

export class CartoonDto {
  @IsIn(STYLE_KEYS)
  style!: keyof typeof CARTOON_STYLES;
}
