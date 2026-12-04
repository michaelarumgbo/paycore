import z from "zod";

export const externalTransactionSchema = z.object({
  owner_name: z
    .string("owner name is required")
    .trim()
    .min(10, "owner name must be at least 10 char long")
    .max(120, "owner name cannot exceed 120 chars"),
  email: z.email("email is required").trim(),
  currency: z
    .string("currency is required")
    .trim()
    .length(3, "currency must be a 3-letter code")
    .toUpperCase(),
  amount: z.int("amount is needed").min(1).max(1000000),
  description: z.string("description is must be a string").optional(),
  metadata: z.object().optional(),
});

export const internalTransactionSchema = z.object({
  reciever_email: z.email("email is required").trim(),
  currency: z
    .string("currency is required")
    .trim()
    .length(3, "currency must be a 3-letter code")
    .toUpperCase(),
  amount: z.int("amount is needed").min(1).max(1000000),
  description: z.string("description is must be a string").optional(),
});
