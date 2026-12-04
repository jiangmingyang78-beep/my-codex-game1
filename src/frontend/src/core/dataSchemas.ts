import { fields, number, shape } from "./schemaChecks";
import { adventureSchemas } from "./schemas/adventure";
import { attributeProgressionSchemas } from "./schemas/attributeProgression";
import { configurationSchemas } from "./schemas/configuration";
import { emberBoonSchema } from "./schemas/emberBoons";
import { mythSchemas } from "./schemas/myth";
import { survivalSchemas } from "./schemas/survival";
import { survivalBalanceSchema } from "./schemas/survivalPressure";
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
  ...adventureSchemas,
  ...survivalSchemas,
  ...mythSchemas,
  survival_balance: survivalBalanceSchema,
  ...configurationSchemas,
};
