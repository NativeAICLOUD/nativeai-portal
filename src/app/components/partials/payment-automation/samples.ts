import { DEFAULT_AMOUNT } from "./calculate";

/* Same order as the industries in the content files. `spot` is the part of the photo to keep in view. */
export const SAMPLES = [
  { id: "property", invoice: "NP-0042", amount: DEFAULT_AMOUNT, icon: "house", spot: "70%" },
  { id: "utilities", invoice: "NP-0043", amount: 1250, icon: "drop", spot: "58%" },
  { id: "municipalities", invoice: "NP-0044", amount: 600, icon: "city", spot: "54%" },
  { id: "associations", invoice: "NP-0045", amount: 1500, icon: "group", spot: "74%" },
] as const;
