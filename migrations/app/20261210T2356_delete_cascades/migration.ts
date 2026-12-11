#!/usr/bin/env -S bun
import type { Contract as Start } from '../../snapshots/4eaf9317fcdcef9054ee407029077328dd75fb64f38c49f0d3ae297b140aa2b0/contract';
import startContract from '../../snapshots/4eaf9317fcdcef9054ee407029077328dd75fb64f38c49f0d3ae297b140aa2b0/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/a6fc3afcafabaaca0b7477911b0f95dce6bb8193347f9f012a174aaaec218175/contract';
import endContract from '../../snapshots/a6fc3afcafabaaca0b7477911b0f95dce6bb8193347f9f012a174aaaec218175/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

// Deleting a room cascades to its topics (and memberships), deleting a topic cascades to its
// messages. Deleting a user cascades to their memberships, which leaves their messages with a
// null author (deleted author placeholder). Deleting a message nulls replyToId on its replies.
export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropNotNull({ schema: 'public', table: 'Message', column: 'authorId' }),

      this.dropConstraint({ schema: 'public', table: 'Topic', constraint: 'Topic_roomId_fkey', kind: 'foreignKey' }),
      this.addForeignKey({
        schema: 'public',
        table: 'Topic',
        foreignKey: {
          name: 'Topic_roomId_fkey',
          columns: ['roomId'],
          references: { schema: 'public', table: 'Room', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),

      this.dropConstraint({ schema: 'public', table: 'Message', constraint: 'Message_topicId_fkey', kind: 'foreignKey' }),
      this.addForeignKey({
        schema: 'public',
        table: 'Message',
        foreignKey: {
          name: 'Message_topicId_fkey',
          columns: ['topicId'],
          references: { schema: 'public', table: 'Topic', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),

      this.dropConstraint({ schema: 'public', table: 'Message', constraint: 'Message_authorId_fkey', kind: 'foreignKey' }),
      this.addForeignKey({
        schema: 'public',
        table: 'Message',
        foreignKey: {
          name: 'Message_authorId_fkey',
          columns: ['authorId'],
          references: { schema: 'public', table: 'Membership', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),

      this.dropConstraint({ schema: 'public', table: 'Message', constraint: 'Message_replyToId_fkey', kind: 'foreignKey' }),
      this.addForeignKey({
        schema: 'public',
        table: 'Message',
        foreignKey: {
          name: 'Message_replyToId_fkey',
          columns: ['replyToId'],
          references: { schema: 'public', table: 'Message', columns: ['id'] },
          onDelete: 'setNull',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
