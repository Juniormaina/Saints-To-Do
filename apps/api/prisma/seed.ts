import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import * as argon2 from 'argon2';

const JUDGE_EMAIL = 'judges@example.com';
const JUDGE_LIST_NAME = "Judge's Demo List";
const PASSWORD_OPTIONS: argon2.HashOptions = {
  type: argon2.argon2id,
  memoryCost: 19 * 1024,
  timeCost: 2,
  parallelism: 1,
};

/** Creates or refreshes the repeatable judge account and its demo list. */
async function seedJudgeAccount(): Promise<void> {
  const password = process.env.JUDGES_PASSWORD;
  if (
    !password ||
    Array.from(password).length < 12 ||
    Array.from(password).length > 128
  ) {
    throw new Error(
      'JUDGES_PASSWORD must contain between 12 and 128 characters.',
    );
  }

  const connectionString =
    process.env.NODE_ENV === 'test'
      ? process.env.TEST_DATABASE_URL
      : process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('The database URL for this environment is required.');
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const passwordHash = await argon2.hash(password, PASSWORD_OPTIONS);
    await prisma.$transaction(async (transaction) => {
      const user = await transaction.user.upsert({
        where: { email: JUDGE_EMAIL },
        create: { email: JUDGE_EMAIL, passwordHash },
        update: { passwordHash },
        select: { id: true },
      });

      const existingList = await transaction.list.findFirst({
        where: { userId: user.id, name: JUDGE_LIST_NAME },
        select: { id: true },
      });
      const list = existingList
        ? await transaction.list.update({
            where: { id: existingList.id, userId: user.id },
            data: { name: JUDGE_LIST_NAME },
            select: { id: true },
          })
        : await transaction.list.create({
            data: { name: JUDGE_LIST_NAME, userId: user.id },
            select: { id: true },
          });

      // Refresh the fixed demo contents so each seed run leaves the same state.
      await transaction.item.deleteMany({ where: { listId: list.id } });
      await transaction.item.createMany({
        data: [
          {
            text: 'Review the project requirements',
            isDone: true,
            listId: list.id,
          },
          {
            text: 'Explore the to-do list app',
            isDone: false,
            listId: list.id,
          },
        ],
      });
    });

    console.log('Judge account and demo list seeded.');
  } finally {
    await prisma.$disconnect();
  }
}

seedJudgeAccount().catch(() => {
  // Do not print environment values or database connection details on seed errors.
  console.error(
    'Judge account seed failed. Check JUDGES_PASSWORD and database configuration.',
  );
  process.exitCode = 1;
});
