import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { ApiException } from '../../lib/api-error';
import { PrismaService } from '../../lib/prisma.service';
import { ListNameInput } from './list.schemas';

const MAX_LISTS_PER_USER = 100;

/** Performs list queries with ownership enforced in every database operation. */
@Injectable()
export class ListsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Returns the current user's lists with open item counts in one query. */
  async listLists(userId: string) {
    const lists = await this.prisma.list.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      include: {
        _count: { select: { items: { where: { isDone: false } } } },
      },
    });

    return lists.map(({ _count, ...list }) => ({
      ...list,
      openCount: _count.items,
    }));
  }

  /** Creates a list if the user has not reached the 100-list limit. */
  async createList(userId: string, input: ListNameInput) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await this.prisma.$transaction(
          async (transaction) => {
            const count = await transaction.list.count({ where: { userId } });
            if (count >= MAX_LISTS_PER_USER) {
              throw new ApiException(
                409,
                'LIST_LIMIT_REACHED',
                'An account cannot contain more than 100 lists.',
              );
            }

            return transaction.list.create({
              data: { name: input.name, user: { connect: { id: userId } } },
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
            'LIST_CREATE_CONFLICT',
            'The list could not be created. Please retry the request.',
          );
        }
        throw error;
      }
    }

    throw new ApiException(
      409,
      'LIST_CREATE_CONFLICT',
      'The list could not be created. Please retry the request.',
    );
  }

  /** Renames a list only when it belongs to the current user. */
  async renameList(userId: string, listId: string, input: ListNameInput) {
    try {
      return await this.prisma.list.update({
        where: { id: listId, userId },
        data: { name: input.name },
      });
    } catch (error) {
      if (isRecordNotFound(error)) {
        throw notFound();
      }
      throw error;
    }
  }

  /** Deletes a list and its items only when it belongs to the current user. */
  async deleteList(userId: string, listId: string): Promise<void> {
    try {
      await this.prisma.list.delete({ where: { id: listId, userId } });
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
