import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { ApiException } from '../../lib/api-error';
import { PrismaService } from '../../lib/prisma.service';
import { CreateItemInput, UpdateItemInput } from './item.schemas';

const MAX_ITEMS_PER_LIST = 500;

/** Performs item queries with list ownership enforced in each database operation. */
@Injectable()
export class ItemsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Lists a user's items for an owned list, with open items first. */
  async listItems(userId: string, listId: string) {
    return this.prisma.$transaction(async (transaction) => {
      const list = await transaction.list.findFirst({
        where: { id: listId, userId },
        select: { id: true },
      });
      if (!list) {
        throw notFound();
      }

      return transaction.item.findMany({
        where: {
          listId: list.id,
          list: { userId },
        },
        orderBy: [{ isDone: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      });
    });
  }

  /** Adds an item after checking list ownership and the per-list item cap. */
  async createItem(userId: string, listId: string, input: CreateItemInput) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        // Serializable isolation prevents concurrent creates from exceeding the list cap.
        return await this.prisma.$transaction(
          async (transaction) => {
            const list = await transaction.list.findFirst({
              where: { id: listId, userId },
              select: { id: true },
            });
            if (!list) {
              throw notFound();
            }

            const itemCount = await transaction.item.count({
              where: { listId: list.id, list: { userId } },
            });
            if (itemCount >= MAX_ITEMS_PER_LIST) {
              throw new ApiException(
                409,
                'ITEM_LIMIT_REACHED',
                'A list cannot contain more than 500 items.',
              );
            }

            return transaction.item.create({
              data: {
                text: input.text,
                list: { connect: { id: list.id } },
              },
            });
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      } catch (error) {
        if (isSerializationConflict(error) && attempt < 2) {
          continue;
        }
        if (isSerializationConflict(error)) {
          throw new ApiException(
            409,
            'ITEM_CREATE_CONFLICT',
            'The item could not be added. Please retry the request.',
          );
        }
        throw error;
      }
    }

    throw new ApiException(
      409,
      'ITEM_CREATE_CONFLICT',
      'The item could not be added. Please retry the request.',
    );
  }

  /** Updates only an item whose parent list belongs to the supplied user. */
  async updateItem(userId: string, itemId: string, changes: UpdateItemInput) {
    try {
      return await this.prisma.item.update({
        where: {
          id: itemId,
          list: { userId },
        },
        data: changes,
      });
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw notFound();
      }
      throw error;
    }
  }

  /** Deletes only an item whose parent list belongs to the supplied user. */
  async deleteItem(userId: string, itemId: string): Promise<void> {
    try {
      await this.prisma.item.delete({
        where: {
          id: itemId,
          list: { userId },
        },
      });
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw notFound();
      }
      throw error;
    }
  }
}

function notFound(): ApiException {
  return new ApiException(
    404,
    'NOT_FOUND',
    'The requested resource was not found.',
  );
}

function isRecordNotFound(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2025'
  );
}

function isSerializationConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2034'
  );
}
