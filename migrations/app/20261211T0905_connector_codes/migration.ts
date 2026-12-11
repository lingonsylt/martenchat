#!/usr/bin/env -S bun
import type { Contract as End } from '../../snapshots/c046ee8b6d5e80796b6b22b6c1195cf217fd93390060f4386b31b5e8c6c1df5f/contract';
import endContract from '../../snapshots/c046ee8b6d5e80796b6b22b6c1195cf217fd93390060f4386b31b5e8c6c1df5f/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/dafd528f074b7c299903a74a77c602a4940e193239d840fe92b8200d13296e18/contract';
import startContract from '../../snapshots/dafd528f074b7c299903a74a77c602a4940e193239d840fe92b8200d13296e18/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      // Existing connectors get random codes. A collision makes the unique constraint below fail,
      // running the migration again picks new codes
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'RoomConnector',
        column: 'code',
        type: 'text',
        temporaryDefault: sql`lpad(floor(random() * 1000000)::int::text, 6, '0')`,
      }),
      // Existing connectors get random codes. A collision makes the unique constraint below fail,
      // running the migration again picks new codes
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'UserConnector',
        column: 'code',
        type: 'text',
        temporaryDefault: sql`lpad(floor(random() * 1000000)::int::text, 6, '0')`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'RoomConnector',
        constraint: 'room_connector_code_format_f25508ce',
        expression: sql`"code" ~ '^[0-9]{6}$'`,
      }),
      this.addUnique({
        schema: 'public',
        table: 'RoomConnector',
        constraint: 'RoomConnector_code_key',
        columns: ['code'],
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'UserConnector',
        constraint: 'user_connector_code_format_f25508ce',
        expression: sql`"code" ~ '^[0-9]{6}$'`,
      }),
      this.addUnique({
        schema: 'public',
        table: 'UserConnector',
        constraint: 'UserConnector_code_key',
        columns: ['code'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
