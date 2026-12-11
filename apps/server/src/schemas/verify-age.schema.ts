import * as v from "valibot";
import { DateOfBirthSchema } from "./date-of-birth.schema.js";
import { DisplayNameSchema } from "./display-name.schema.js";

export const VerifyAgeBodySchema = v.strictObject({
  birthDate: DateOfBirthSchema,
  displayName: DisplayNameSchema,
});
