/** Service number → the code people see, e.g. 123 → "SAH-000123". */
export function serviceCode(number: number): string {
  return `SAH-${String(number).padStart(6, "0")}`;
}
