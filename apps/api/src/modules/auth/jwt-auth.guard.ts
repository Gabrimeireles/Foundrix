import { Injectable } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

/** Exige um access token JWT válido (Authorization: Bearer ...). */
@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {}
