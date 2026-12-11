#!/usr/bin/env -S bun
import type { Contract as Start } from '../../snapshots/975aa081dcc7145924765452fb6e7eb7d8a5e756dc6b8559c4cecfb85887cf8d/contract';
import startContract from '../../snapshots/975aa081dcc7145924765452fb6e7eb7d8a5e756dc6b8559c4cecfb85887cf8d/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/ed93d3277925462daf0087f7cc0b8163eb69bdf80b9a13d72d8a72975054fa10/contract';
import endContract from '../../snapshots/ed93d3277925462daf0087f7cc0b8163eb69bdf80b9a13d72d8a72975054fa10/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'Report',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('messageId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('reason', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('reporterId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('roomId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('targetUserId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'RoomBan',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-temporal@1' },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('roomId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('userId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'Topic',
        column: col('lastMessageAt', 'timestamptz', {
          codecRef: { codecId: 'pg/timestamptz-temporal@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'User',
        column: col('bannedAt', 'timestamptz', {
          codecRef: { codecId: 'pg/timestamptz-temporal@1' },
        }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'Report',
        constraint: 'Report_roomId_reporterId_targetUserId_key',
        columns: ['roomId', 'reporterId', 'targetUserId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'RoomBan',
        constraint: 'RoomBan_roomId_userId_key',
        columns: ['roomId', 'userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Report',
        index: 'Report_reporterId_idx_aa245831',
        columns: ['reporterId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Report',
        index: 'Report_roomId_idx_fe51d647',
        columns: ['roomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Report',
        index: 'Report_roomId_targetUserId_idx_5d4b2051',
        columns: ['roomId', 'targetUserId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RoomBan',
        index: 'RoomBan_roomId_idx_fe51d647',
        columns: ['roomId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'RoomBan',
        index: 'RoomBan_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Report',
        foreignKey: {
          name: 'Report_roomId_fkey',
          columns: ['roomId'],
          references: { schema: 'public', table: 'Room', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Report',
        foreignKey: {
          name: 'Report_reporterId_fkey',
          columns: ['reporterId'],
          references: { schema: 'public', table: 'Membership', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'RoomBan',
        foreignKey: {
          name: 'RoomBan_roomId_fkey',
          columns: ['roomId'],
          references: { schema: 'public', table: 'Room', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'RoomBan',
        foreignKey: {
          name: 'RoomBan_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
