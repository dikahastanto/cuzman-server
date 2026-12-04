#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/80930702489136d3100d79742abec58610b499bd3bbc4cb2d9d9bbdf1330d15c/contract';
import startContract from '../../snapshots/80930702489136d3100d79742abec58610b499bd3bbc4cb2d9d9bbdf1330d15c/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/a7117276b8aa06a937c0c53d1b8bcc2b8f5e79dd4a9975c747a4f9c5fffa7343/contract';
import endContract from '../../snapshots/a7117276b8aa06a937c0c53d1b8bcc2b8f5e79dd4a9975c747a4f9c5fffa7343/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createNativeEnumType({
        schema: 'public',
        typeName: 'UserRole',
        members: ['SUPERADMIN', 'USER'],
      }),
      this.addColumn({
        schema: 'public',
        table: 'users',
        column: col('is_active', 'bool', {
          notNull: true,
          default: lit(true),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'users',
        column: col('must_change_password', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'users',
        column: col('role', '"UserRole"', {
          notNull: true,
          default: lit('USER'),
          codecRef: { codecId: 'pg/enum@1', typeParams: { typeName: 'UserRole' } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'users',
        column: col('token_version', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
