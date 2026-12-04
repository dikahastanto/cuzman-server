#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/80930702489136d3100d79742abec58610b499bd3bbc4cb2d9d9bbdf1330d15c/contract';
import endContract from '../../snapshots/80930702489136d3100d79742abec58610b499bd3bbc4cb2d9d9bbdf1330d15c/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/f91cb0693f5c767215cf91664f50efba42081d8c55ab2c127cfedb3ce91b5186/contract';
import startContract from '../../snapshots/f91cb0693f5c767215cf91664f50efba42081d8c55ab2c127cfedb3ce91b5186/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'requests',
        column: col('post_script', 'text', {
          notNull: true,
          default: lit(''),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
