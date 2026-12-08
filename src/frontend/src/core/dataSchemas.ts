import { seedBlueprints } from "./ai/aiSchema";
import { adventureSchemas } from "./schema/adventure";
import {
  attributeProgressionSchemas,
  configurationSchemas,
  emberBoonSchema,
} from "./schema/configuration";
import { mythSchemas } from "./schema/myth";
import { survivalSchemas } from "./schema/survival";
import { survivalBalanceSchema } from "./schema/survivalPressure";
import { fields, number, shape } from "./schemaChecks";
export const schemas = {
  ...attributeProgressionSchemas,
  tiles: shape({
    ...fields(
      "path tree wall floor door ice fireBase bog",
      number(0, 255, true),
    ),
    snow: number(0, 0, true),
  }),
  emberBoons: emberBoonSchema,
  enemyAiBlueprints: seedBlueprints,
  ...adventureSchemas,
  ...survivalSchemas,
  ...mythSchemas,
  survival_balance: survivalBalanceSchema,
  ...configurationSchemas,
};
