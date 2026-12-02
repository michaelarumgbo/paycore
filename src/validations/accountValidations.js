import z from "zod";

export const createWalletSchema = z.object({
  owner_name: z
    .string("owner name is required")
    .trim()
    .min(10, "owner name must be at least 10 char long")
    .max(120, "owner name cannot exceed 120 chars"),
  email: z.email("email is required").trim(),
  currency: z
    .string("currency is required")
    .trim()
    .length(3, "currency must be a 3=letter code")
    .toUpperCase(),
});

export const getTokenSchema = z.object({
  email: z.email("email is required").trim(),
  currency: z
    .string("currency is required")
    .trim()
    .length(3, "currency must be a 3-letter code")
    .toUpperCase(),
});

export const getTransHistorySchema = z.object({
  interval: z
    .int("interval is required")
    .min(1, "interval must be at least 1")
    .max(365, "interval cannot exceed 365"),
});
export const updateAccountSchema = z.object({
  status: z.enum(
    ["ACTIVE", "FROZEN", "CLOSED"],
    "status must be one of 'ACTIVE', 'FROZEN', 'CLOSED'",
  ),
});
