import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { account, user } from "@/db/schema/auth";
import { hashPassword } from "better-auth/crypto";
import { MAX_ADMIN_PASSWORD_LENGTH, MIN_ADMIN_PASSWORD_LENGTH } from "./constants";

export interface ProvisionAdminInput {
  email: string;
  name: string;
  password: string;
}

export interface ProvisionAdminResult {
  created: boolean;
  userId: string;
  email: string;
  role: "admin";
}

function normalizeEmail(rawEmail: string): string {
  return rawEmail.trim().toLowerCase();
}

function assertValidAdminInput(input: ProvisionAdminInput): {
  email: string;
  name: string;
  password: string;
} {
  const email = normalizeEmail(input.email);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("A valid administrator email address is required.");
  }

  const name = input.name.trim();
  if (!name) {
    throw new Error("An administrator display name is required.");
  }

  if (!input.password || input.password.length < MIN_ADMIN_PASSWORD_LENGTH) {
    throw new Error(
      `Administrator password must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters long.`,
    );
  }

  if (input.password.length > MAX_ADMIN_PASSWORD_LENGTH) {
    throw new Error(
      `Administrator password must not exceed ${MAX_ADMIN_PASSWORD_LENGTH} characters.`,
    );
  }

  return { email, name, password: input.password };
}

/**
 * Provisions an administrator account directly in D1 without enabling public registration.
 * Refuses to overwrite or elevate an existing account.
 */
export async function provisionAdminUser(
  d1: D1Database,
  rawInput: ProvisionAdminInput,
): Promise<ProvisionAdminResult> {
  const { email, name, password } = assertValidAdminInput(rawInput);
  const db = drizzle(d1, { schema: { user, account } });

  const existingByEmail = await db
    .select({ id: user.id, role: user.role })
    .from(user)
    .where(eq(user.email, email))
    .get();

  if (existingByEmail) {
    return {
      created: false,
      userId: existingByEmail.id,
      email,
      role: "admin",
    };
  }

  const existingAdmin = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.role, "admin"))
    .get();

  if (existingAdmin) {
    throw new Error(
      "An administrator account already exists. Refusing to provision an additional admin automatically.",
    );
  }

  const userId = randomUUID();
  const accountId = randomUUID();
  const now = new Date();
  const passwordHash = await hashPassword(password);

  await db
    .insert(user)
    .values({
      id: userId,
      name,
      email,
      emailVerified: true,
      role: "admin",
      createdAt: now,
      updatedAt: now,
    })
    .run();

  await db
    .insert(account)
    .values({
      id: accountId,
      accountId: userId,
      providerId: "credential",
      userId,
      password: passwordHash,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return {
    created: true,
    userId,
    email,
    role: "admin",
  };
}
