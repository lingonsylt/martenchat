#!/usr/bin/env -S bun
import type { Contract as End } from '../../snapshots/ab53068e4d1a05d23d873b086e4ac068268ab5e573d26a62a84fcf0c81ed6c3e/contract';
import endContract from '../../snapshots/ab53068e4d1a05d23d873b086e4ac068268ab5e573d26a62a84fcf0c81ed6c3e/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/ed93d3277925462daf0087f7cc0b8163eb69bdf80b9a13d72d8a72975054fa10/contract';
import startContract from '../../snapshots/ed93d3277925462daf0087f7cc0b8163eb69bdf80b9a13d72d8a72975054fa10/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'JoinRequest',
        columns: [
          col('avatarFileId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('avatarKeyEncrypted', 'bytea', { codecRef: { codecId: 'pg/bytea@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('nameEncrypted', 'bytea', { notNull: true, codecRef: { codecId: 'pg/bytea@1' } }),
          col('roomId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('roomKeyEncrypted', 'bytea', { notNull: true, codecRef: { codecId: 'pg/bytea@1' } }),
          col('userId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'RoomConnector',
        column: col('requiresApproval', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'JoinRequest',
        constraint: 'JoinRequest_roomId_userId_key',
        columns: ['roomId', 'userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'JoinRequest',
        index: 'JoinRequest_roomId_idx_fe51d647',
        columns: ['roomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'JoinRequest',
        index: 'JoinRequest_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'JoinRequest',
        foreignKey: {
          name: 'JoinRequest_roomId_fkey',
          columns: ['roomId'],
          references: { schema: 'public', table: 'Room', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'JoinRequest',
        foreignKey: {
          name: 'JoinRequest_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
