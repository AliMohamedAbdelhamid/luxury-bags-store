import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { account, session, user } from "@/db/schema/auth";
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

export interface SetupLocalAdminResult {
  action: "created" | "updated";
  userId: string;
  email: string;
  name: string;
  role: "admin";
}

/**
 * Interactive local setup helper: creates the initial `"admin"` account or safely
 * updates the existing `"admin"` account's email, display name, and hashed password
 * while revoking stale sessions. Never alters or elevates non-admin user accounts.
 */
export async function setupLocalAdminAccount(
  d1: D1Database,
  rawInput: ProvisionAdminInput,
): Promise<SetupLocalAdminResult> {
  const { email, name, password } = assertValidAdminInput(rawInput);
  const db = drizzle(d1, { schema: { user, account, session } });

  const existingAdmin = await db
    .select({ id: user.id, email: user.email })
    .from(user)
    .where(eq(user.role, "admin"))
    .get();

  const existingByEmail = await db
    .select({ id: user.id, role: user.role })
    .from(user)
    .where(eq(user.email, email))
    .get();

  if (!existingAdmin) {
    if (existingByEmail) {
      throw new Error(
        "This email belongs to a non-admin account. Refusing automatic role elevation.",
      );
    }

    const created = await provisionAdminUser(d1, { email, name, password });
    return {
      action: "created",
      userId: created.userId,
      email: created.email,
      name,
      role: "admin",
    };
  }

  if (existingByEmail && existingByEmail.id !== existingAdmin.id) {
    throw new Error(
      "That email already belongs to another account in local D1.",
    );
  }

  const now = new Date();
  const passwordHash = await hashPassword(password);

  await db
    .update(user)
    .set({
      email,
      name,
      emailVerified: true,
      updatedAt: now,
    })
    .where(eq(user.id, existingAdmin.id))
    .run();

  const existingCredential = await db
    .select({ id: account.id })
    .from(account)
    .where(
      and(
        eq(account.userId, existingAdmin.id),
        eq(account.providerId, "credential"),
      ),
    )
    .get();

  if (existingCredential) {
    await db
      .update(account)
      .set({
        password: passwordHash,
        updatedAt: now,
      })
      .where(eq(account.id, existingCredential.id))
      .run();
  } else {
    await db
      .insert(account)
      .values({
        id: randomUUID(),
        accountId: existingAdmin.id,
        providerId: "credential",
        userId: existingAdmin.id,
        password: passwordHash,
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }

  // Revoke existing sessions whenever admin credentials rotate.
  await db.delete(session).where(eq(session.userId, existingAdmin.id)).run();

  return {
    action: "updated",
    userId: existingAdmin.id,
    email,
    name,
    role: "admin",
  };
}
