import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ZodValidationPipe } from '../../lib/zod-validation.pipe';
import { AuthenticatedUser } from '../auth/auth.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { RequireAuthGuard } from '../auth/require-auth.guard';
import { listIdSchema, listNameSchema, ListNameInput } from './list.schemas';
import { ListsService } from './lists.service';

/** Exposes authenticated list management endpoints. */
@Controller('api/lists')
@UseGuards(RequireAuthGuard)
export class ListsController {
  constructor(private readonly listsService: ListsService) {}

  /** Returns the current user's lists with open item counts. */
  @Get()
  listLists(@CurrentUser() user: AuthenticatedUser) {
    return this.listsService.listLists(user.id);
  }

  /** Creates a list for the current user. */
  @Post()
  createList(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(listNameSchema)) input: ListNameInput,
  ) {
    return this.listsService.createList(user.id, input);
  }

  /** Renames one of the current user's lists. */
  @Patch(':listId')
  renameList(
    @CurrentUser() user: AuthenticatedUser,
    @Param('listId', new ZodValidationPipe(listIdSchema)) listId: string,
    @Body(new ZodValidationPipe(listNameSchema)) input: ListNameInput,
  ) {
    return this.listsService.renameList(user.id, listId, input);
  }

  /** Deletes one of the current user's lists and its items. */
  @Delete(':listId')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteList(
    @CurrentUser() user: AuthenticatedUser,
    @Param('listId', new ZodValidationPipe(listIdSchema)) listId: string,
  ): Promise<void> {
    return this.listsService.deleteList(user.id, listId);
  }
}
