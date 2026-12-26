import type { UrlUpdate } from '../../../core/environments/environment-setup';
import type { SqlDatabase } from '../database';
import type { EnvironmentRecord, VariableRecord } from '../records';
import { updateEndpointUrlStatement } from './endpoints';
import { createEnvironmentStatement } from './environments';
import { createVariableStatement } from './variables';

export interface EnvironmentSetup {
  environment: EnvironmentRecord;
  variables: VariableRecord[];
  urlUpdates: UrlUpdate[];
}

/** One transaction, so a half-created environment never reaches the outbox. */
export async function createEnvironmentWithSetup(
  database: SqlDatabase,
  setup: EnvironmentSetup,
): Promise<void> {
  await database.transaction([
    createEnvironmentStatement(setup.environment),
    ...setup.variables.map(createVariableStatement),
    ...setup.urlUpdates.map((update) => updateEndpointUrlStatement(update.id, update.url)),
  ]);
}
