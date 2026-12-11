#!/usr/bin/env -S bun
import type { Contract as Start } from '../../snapshots/ab53068e4d1a05d23d873b086e4ac068268ab5e573d26a62a84fcf0c81ed6c3e/contract';
import startContract from '../../snapshots/ab53068e4d1a05d23d873b086e4ac068268ab5e573d26a62a84fcf0c81ed6c3e/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/dafd528f074b7c299903a74a77c602a4940e193239d840fe92b8200d13296e18/contract';
import endContract from '../../snapshots/dafd528f074b7c299903a74a77c602a4940e193239d840fe92b8200d13296e18/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'RoomBan',
        column: col('nameEncrypted', 'bytea', { codecRef: { codecId: 'pg/bytea@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
