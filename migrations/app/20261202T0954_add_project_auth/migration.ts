#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/52c1c0de79847ffbf6274ed2a592a6c6f619a40336f2ea45df9571c200eb18e1/contract';
import startContract from '../../snapshots/52c1c0de79847ffbf6274ed2a592a6c6f619a40336f2ea45df9571c200eb18e1/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/f91cb0693f5c767215cf91664f50efba42081d8c55ab2c127cfedb3ce91b5186/contract';
import endContract from '../../snapshots/f91cb0693f5c767215cf91664f50efba42081d8c55ab2c127cfedb3ce91b5186/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'projects',
        column: col('auth', 'jsonb', {
          notNull: true,
          default: lit({ type: 'none' }),
          codecRef: { codecId: 'pg/jsonb@1' },
        }),
      }),
      this.setDefault({
        schema: 'public',
        table: 'requests',
        column: col('auth', 'jsonb', {
          default: lit({ type: 'inherit' }),
          codecRef: { codecId: 'pg/jsonb@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
