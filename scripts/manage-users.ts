/**
 * Operator CLI for account management. Passwords are read from a hidden prompt (or the
 * ADMIN_PASSWORD / ADMIN_PASSWORD_FILE env vars for automation) and are never written to the repo or the console.
 *
 *   npx tsx scripts/manage-users.ts create-admin --username khaled.admin --name "خالد"
 *   npx tsx scripts/manage-users.ts create-admin --phone 05XXXXXXXX --name "الاسم"
 *   npx tsx scripts/manage-users.ts set-password --username khaled.admin
 *
 * IMPORTANT - stop the server first.
 * The server keeps the whole store in memory and rewrites store.json on every change, so a CLI edit made
 * while it runs would be overwritten (and could in turn overwrite the server's newest data). To make that
 * impossible, the server holds an exclusive lock on the data directory (`data/.store.lock`) while it runs and
 * this command refuses to start if the lock is held:
 *
 *   1. stop the server   2. run the command   3. start the server again
 *
 * The lock is held only while the store is read, backed up and rewritten; the password prompt and hashing
 * happen before it is taken. A timestamped backup of store.json is saved in data/backups/ before every change.
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { eq, sql } from 'drizzle-orm';
import { createUserRecord } from '../server/auth/accounts';
import { normalizeSaudiMobile } from '../server/auth/phone';
import { passwordMinLength, validatePasswordWithPolicy } from '../server/auth/passwordPolicy';
import { normalizeUsername } from '../server/auth/username';
import { hashPassword } from '../server/auth/password';
import { resolvePostgresConfigFromEnv } from '../server/config';
import { createDb, createPgPool, verifyDatabaseStartup } from '../server/db/client';
import { sessions, userCredentials, users } from '../server/db/schema';
import { loadEnvForEntryPoint } from '../server/env';
import { acquireStoreLock, resolveDataDir, STORE_FILE_NAME, StoreLockedError } from '../server/storage';

// Same .env the server reads, so DATA_DIR and STORAGE_BACKEND can never differ (real env vars still win).
loadEnvForEntryPoint();

const STORAGE_BACKEND = (process.env.STORAGE_BACKEND || 'json').trim().toLowerCase();
const DATA_DIR = resolveDataDir(process.env.DATA_DIR);
const STORE_PATH = path.join(DATA_DIR, STORE_FILE_NAME);

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 ? process.argv[i + 1] : undefined;
}

const promptsEn = () => process.env.MANAGE_USERS_PROMPTS === 'en';

function localizePasswordValidationError(message: string): string {
  if (!promptsEn()) return message;
  const map: Record<string, string> = {
    'كلمة المرور مطلوبة': 'Password is required.',
    'كلمة المرور يجب ألا تقل عن 12 حرفاً': 'Password must be at least 12 characters.',
    'كلمة المرور يجب ألا تقل عن 8 أحرف': 'Password must be at least 8 characters.',
    'كلمة المرور طويلة جداً (الحد الأقصى 128 حرفاً)': 'Password is too long (max 128 characters).',
    'كلمة المرور ضعيفة جداً': 'Password is too weak.',
    'كلمة المرور شائعة وسهلة التخمين': 'Password is too common.',
    'لا يمكن أن تكون كلمة المرور هي رقم الجوال': 'Password cannot be the same as the phone number.',
    'كلمتا المرور غير متطابقتين': 'Passwords do not match.',
  };
  return map[message] ?? message;
}

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const write = (rl as any)._writeToOutput;
    (rl as any)._writeToOutput = (text: string) => {
      if (text.startsWith(question)) write.call(rl, text);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

function readPasswordFromFile(): string | null {
  const filePath = process.env.ADMIN_PASSWORD_FILE?.trim();
  if (!filePath) return null;
  if (!fs.existsSync(filePath)) {
    throw new Error('ملف كلمة المرور غير موجود (ADMIN_PASSWORD_FILE)');
  }
  let password: string;
  try {
    password = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '').replace(/\r?\n$/, '');
  } finally {
    try {
      fs.unlinkSync(filePath);
    } catch {
      /* best effort — operator should delete manually if unlink fails */
    }
  }
  return password;
}

function readPasswordFromStdinIfPiped(): Promise<string | null> {
  if (process.stdin.isTTY) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    process.stdin.on('data', (chunk) => chunks.push(chunk as Buffer));
    process.stdin.on('end', () => resolve(Buffer.concat(chunks).toString('utf8').replace(/\r?\n$/, '')));
    process.stdin.on('error', reject);
  });
}

async function getPassword(identityHint?: string): Promise<string> {
  const fromFile = readPasswordFromFile();
  const fromEnv = process.env.ADMIN_PASSWORD;
  const fromStdin =
    fromFile === null && !fromEnv ? await readPasswordFromStdinIfPiped() : null;
  const automated = Boolean(fromFile ?? fromEnv ?? fromStdin);
  const password =
    fromFile ??
    fromEnv ??
    fromStdin ??
    (await askHidden(
      promptsEn()
        ? `Password (${passwordMinLength('admin')}+ characters): `
        : `كلمة المرور (${passwordMinLength('admin')} أحرف على الأقل): `
    ));
  if (!automated) {
    const again = await askHidden(
      promptsEn() ? 'Confirm password: ' : 'أعد إدخال كلمة المرور: '
    );
    if (again !== password) {
      throw new Error(localizePasswordValidationError('كلمتا المرور غير متطابقتين'));
    }
  }
  const problem = validatePasswordWithPolicy(password, {
    policy: 'admin',
    phone: identityHint ?? undefined,
  });
  if (problem) throw new Error(localizePasswordValidationError(problem));
  return password;
}

type AdminIdentity = { phone: string | null; username: string | null };

function resolveAdminIdentity(): AdminIdentity {
  const phone = normalizeSaudiMobile(arg('phone'));
  const usernameRaw = arg('username');
  const username = usernameRaw ? normalizeUsername(usernameRaw) : null;
  if (usernameRaw && !username) throw new Error('اسم المستخدم غير صالح (a-z 0-9 . _ - ، 3-32 حرفاً)');
  if (!phone && !username) {
    throw new Error('حدد --username و/أو --phone لتحديد الحساب');
  }
  return { phone, username };
}

function findJsonUser(store: any, identity: AdminIdentity) {
  if (identity.phone) {
    return store.users.find((u: any) => u.phone === identity.phone);
  }
  if (identity.username) {
    return store.users.find(
      (u: any) => typeof u.username === 'string' && normalizeUsername(u.username) === identity.username
    );
  }
  return undefined;
}

function assertUsernameAvailableJson(store: any, username: string) {
  if (
    store.users.some(
      (u: any) => typeof u.username === 'string' && normalizeUsername(u.username) === username
    )
  ) {
    throw new Error('اسم المستخدم مستخدم مسبقاً');
  }
}

function readStore(): { raw: string; store: any } {
  if (!fs.existsSync(STORE_PATH)) throw new Error(`Store not found at ${STORE_PATH}. Start the server once first.`);
  const raw = fs.readFileSync(STORE_PATH, 'utf-8');
  let store: any;
  try {
    store = JSON.parse(raw);
  } catch {
    throw new Error(`${STORE_PATH} is not valid JSON; nothing was changed. Restore it from data/backups/ if needed.`);
  }
  if (!store || !Array.isArray(store.users)) throw new Error(`${STORE_PATH} has an unexpected format; nothing was changed.`);
  store.credentials ??= [];
  return { raw, store };
}

/** Safety copy of the exact bytes we are about to replace. Never overwrites an existing backup. */
function backupStore(raw: string): string {
  const backupDir = path.join(DATA_DIR, 'backups');
  fs.mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const file = path.join(backupDir, `store.pre-cli-${stamp}-${process.pid}.json`);
  fs.writeFileSync(file, raw, { encoding: 'utf-8', mode: 0o600, flag: 'wx' });
  return file;
}

function writeStoreAtomically(store: unknown) {
  const tmp = `${STORE_PATH}.cli.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), { encoding: 'utf-8', mode: 0o600 });
    fs.renameSync(tmp, STORE_PATH);
  } catch (err) {
    fs.rmSync(tmp, { force: true });
    throw err;
  }
}

type Command = 'create-admin' | 'set-password';

/** Conditions checked twice: once before asking for a password (fast feedback) and again under the lock / transaction (authoritative). */
function checkUserPreconditions(
  command: Command,
  user: { isDemo?: boolean } | undefined
) {
  if (command === 'create-admin') {
    if (user) throw new Error('الحساب مسجل مسبقاً. لتغيير كلمة المرور استخدم set-password.');
  } else {
    if (!user) throw new Error('لا يوجد حساب بهذا المعرف');
    if (user.isDemo && process.env.NODE_ENV === 'production') {
      throw new Error('الحسابات التجريبية لا تُفعَّل في الإنتاج');
    }
  }
}

async function findPostgresUser(db: ReturnType<typeof createDb>, identity: AdminIdentity) {
  if (identity.phone) {
    const [row] = await db.select().from(users).where(eq(users.phone, identity.phone)).limit(1);
    return row;
  }
  if (identity.username) {
    const [row] = await db
      .select()
      .from(users)
      .where(sql`lower(${users.username}) = ${identity.username}`)
      .limit(1);
    return row;
  }
  return undefined;
}

async function runPostgres(command: Command, identity: AdminIdentity, name: string) {
  const pgCfg = resolvePostgresConfigFromEnv(process.env, process.env.NODE_ENV === 'production');
  if (!pgCfg || (!pgCfg.connectionString && !(pgCfg.host && pgCfg.database && pgCfg.user))) {
    throw new Error(
      'STORAGE_BACKEND=postgres is set, but PostgreSQL credentials are missing (DATABASE_URL or PGHOST/PGDATABASE/PGUSER). Refusing to touch store.json.'
    );
  }

  const pool = createPgPool(pgCfg);
  try {
    await verifyDatabaseStartup(pool);
    const db = createDb(pool);

    const preUser = await findPostgresUser(db, identity);
    checkUserPreconditions(command, preUser);

    const password = await getPassword(identity.phone ?? identity.username ?? undefined);
    const passwordHash = await hashPassword(password);

    await db.transaction(async (tx) => {
      let existing;
      if (identity.phone) {
        [existing] = await tx.select().from(users).where(eq(users.phone, identity.phone)).limit(1);
      } else if (identity.username) {
        [existing] = await tx
          .select()
          .from(users)
          .where(sql`lower(${users.username}) = ${identity.username}`)
          .limit(1);
      }
      checkUserPreconditions(command, existing);
      const now = new Date();

      if (command === 'create-admin') {
        if (identity.username) {
          const [uName] = await tx
            .select({ id: users.id })
            .from(users)
            .where(sql`lower(${users.username}) = ${identity.username}`)
            .limit(1);
          if (uName) throw new Error('اسم المستخدم مستخدم مسبقاً');
        }
        const record = createUserRecord({
          name,
          phone: identity.phone,
          username: identity.username,
          role: 'admin',
        });
        await tx.insert(users).values({
          id: record.id,
          phone: record.phone,
          username: (record as { username?: string }).username ?? null,
          email: record.email ?? null,
          name: record.name,
          role: 'admin',
          status: 'active',
          isDemo: false,
          createdAt: new Date(record.createdAt),
        });
        await tx.insert(userCredentials).values({
          userId: record.id,
          passwordHash,
          updatedAt: now,
        });
        console.log(`تم إنشاء المشرف ${record.name} (${record.id}) في قاعدة بيانات PostgreSQL.`);
      } else {
        if (!existing) throw new Error('لا يوجد حساب بهذا المعرف');
        await tx
          .insert(userCredentials)
          .values({
            userId: existing.id,
            passwordHash,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: userCredentials.userId,
            set: { passwordHash, updatedAt: now },
          });
        await tx.delete(sessions).where(eq(sessions.userId, existing.id));
        console.log(`تم تعيين كلمة مرور جديدة للحساب ${existing.id} في PostgreSQL وإنهاء جلساته الحالية.`);
      }
    });
  } finally {
    await pool.end().catch(() => {});
  }
}

async function runJson(command: Command, identity: AdminIdentity, name: string) {
  // Phase 1 (no lock): read-only pre-check, then prompt + hash so the lock window stays short.
  const preStore = readStore().store;
  checkUserPreconditions(command, findJsonUser(preStore, identity));
  if (command === 'create-admin' && identity.username) {
    assertUsernameAvailableJson(preStore, identity.username);
  }
  const password = await getPassword(identity.phone ?? identity.username ?? undefined);
  const passwordHash = await hashPassword(password);

  // Phase 2 (exclusive lock): re-read, re-check, back up, modify, write atomically.
  const lock = acquireStoreLock(DATA_DIR, `manage-users ${command}`);
  try {
    const { raw, store } = readStore();
    const targetUser = findJsonUser(store, identity);
    checkUserPreconditions(command, targetUser);
    if (command === 'create-admin' && identity.username) {
      assertUsernameAvailableJson(store, identity.username);
    }
    const backupFile = backupStore(raw);
    const now = new Date().toISOString();

    if (command === 'create-admin') {
      const user = createUserRecord({
        name,
        phone: identity.phone,
        username: identity.username,
        role: 'admin',
      });
      store.users.push(user);
      store.credentials.push({ userId: user.id, passwordHash, updatedAt: now });
      console.log(`تم إنشاء المشرف ${user.name} (${user.id}).`);
    } else {
      const user = targetUser;
      const existing = store.credentials.find((c: any) => c.userId === user.id);
      if (existing) {
        existing.passwordHash = passwordHash;
        existing.updatedAt = now;
      } else {
        store.credentials.push({ userId: user.id, passwordHash, updatedAt: now });
      }
      // A password change ends every existing session for that account.
      store.sessions = (store.sessions || []).filter((s: any) => s.userId !== user.id);
      console.log(
        promptsEn()
          ? `Password updated for account ${user.id}; active sessions revoked.`
          : `تم تعيين كلمة مرور جديدة للحساب ${user.id} وإنهاء جلساته الحالية.`
      );
    }

    writeStoreAtomically(store);
    console.log(`نسخة احتياطية قبل التعديل: ${backupFile}`);
  } finally {
    lock.release();
  }
}

async function main() {
  const oncePath = path.join(DATA_DIR, '.admin-password-once');
  if (
    process.env.MANAGE_USERS_IGNORE_ONCE !== '1' &&
    !process.env.ADMIN_PASSWORD_FILE?.trim() &&
    fs.existsSync(oncePath)
  ) {
    process.env.ADMIN_PASSWORD_FILE = oncePath;
  }

  const command = process.argv[2];
  if (command !== 'create-admin' && command !== 'set-password') {
    throw new Error(
      'Usage: manage-users.ts <create-admin|set-password> (--username NAME | --phone 05XXXXXXXX) [--name "..."]'
    );
  }
  const identity = resolveAdminIdentity();
  const name = arg('name') || 'إدارة المنصة';

  if (STORAGE_BACKEND === 'postgres') {
    await runPostgres(command, identity, name);
  } else if (STORAGE_BACKEND === 'json') {
    await runJson(command, identity, name);
  } else {
    throw new Error(`Invalid STORAGE_BACKEND "${STORAGE_BACKEND}". Expected "json" or "postgres".`);
  }
}

main().catch((err) => {
  if (err instanceof StoreLockedError) {
    const extra = promptsEn()
      ? 'Stop the dev server on port 3002, then run this command again.'
      : 'لا يمكن تشغيل أوامر الإدارة والخادم يعمل على نفس مجلد البيانات: أوقف الخادم أولاً ثم أعد المحاولة.';
    console.error(`${err.message}\n${extra}`);
  } else {
    const message = err instanceof Error ? err.message : String(err);
    console.error(localizePasswordValidationError(message));
  }
  process.exit(1);
});
