/** Client-safe constants for the manufacturing-page A/B experiment. */

export const MFG_EXPERIMENT_COOKIE = "wdq_mfg_v2";
export const MFG_EXPERIMENT_FLAG = "mfg-v2";

export const MFG_CONTROL_PATH = "/window-and-door-manufacturing-software";
export const MFG_VARIANT_PATH = "/window-and-door-manufacturing-software/v2";

export type MfgVariant = "control" | "variant";
