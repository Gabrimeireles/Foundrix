import { Controller, Get, Param, Query } from "@nestjs/common";
import { LibraryService } from "./library.service";

@Controller("library")
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  @Get()
  findAll(
    @Query("category") category?: string,
    @Query("material") material?: string,
    @Query("style") style?: string,
    @Query("page") page?: string
  ) {
    return this.library.findAll({ category, material, style }, page ? Number(page) : 1);
  }

  @Get(":id")
  findById(@Param("id") id: string) {
    return this.library.findById(id);
  }
}
