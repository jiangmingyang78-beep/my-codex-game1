import { adventureSchemas } from "./schemas/adventure";
import { configurationSchemas } from "./schemas/configuration";
import { emberBoonSchema } from "./schemas/emberBoons";
import { survivalSchemas } from "./schemas/survival";
export const schemas = {
  emberBoons: emberBoonSchema,
  ...adventureSchemas,
  ...survivalSchemas,
  ...configurationSchemas,
};
