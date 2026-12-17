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
import {
  createItemSchema,
  CreateItemInput,
  itemResourceIdSchema,
  updateItemSchema,
  UpdateItemInput,
} from './item.schemas';
import { ItemsService } from './items.service';

/** Exposes the list-item and item-resource endpoints. */
@Controller('api')
@UseGuards(RequireAuthGuard)
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  /** Lists items belonging to a list in the current user's account. */
  @Get('lists/:listId/items')
  listItems(
    @CurrentUser() user: AuthenticatedUser,
    @Param('listId', new ZodValidationPipe(itemResourceIdSchema))
    listId: string,
  ) {
    return this.itemsService.listItems(user.id, listId);
  }

  /** Creates an item in one of the current user's lists. */
  @Post('lists/:listId/items')
  createItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('listId', new ZodValidationPipe(itemResourceIdSchema))
    listId: string,
    @Body(new ZodValidationPipe(createItemSchema)) input: CreateItemInput,
  ) {
    return this.itemsService.createItem(user.id, listId, input);
  }

  /** Changes the text or completion state of an owned item. */
  @Patch('items/:itemId')
  updateItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('itemId', new ZodValidationPipe(itemResourceIdSchema))
    itemId: string,
    @Body(new ZodValidationPipe(updateItemSchema)) changes: UpdateItemInput,
  ) {
    return this.itemsService.updateItem(user.id, itemId, changes);
  }

  /** Deletes an owned item. */
  @Delete('items/:itemId')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('itemId', new ZodValidationPipe(itemResourceIdSchema))
    itemId: string,
  ): Promise<void> {
    return this.itemsService.deleteItem(user.id, itemId);
  }
}
