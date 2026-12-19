import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { consumeSetupToken, hasOwnerAccount, hashPassword } from '../auth.js';
import { db } from '../db.js';

async function main() {
  const rl = readline.createInterface({ input, output });
  try {
    const exists = hasOwnerAccount();
    console.log('\n=== Portfolio Owner Account Setup ===');
    if (exists) {
      const confirm = (
        await rl.question('An owner account already exists. Reset its email/password? (yes/no): ')
      )
        .trim()
        .toLowerCase();
      if (confirm !== 'yes') {
        console.log('Aborted.');
        return;
      }
    }

    const email = (await rl.question('Owner email: ')).trim().toLowerCase();
    const displayName =
      (await rl.question('Display name [Lakshmi Ramana Sai Chaitanya]: ')).trim() ||
      'Lakshmi Ramana Sai Chaitanya';
    const password = await rl.question('New password (min 10 chars, letters + numbers): ');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      console.error('Invalid email address.');
      process.exitCode = 1;
      return;
    }
    if (password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      console.error('Password must be at least 10 characters and include both letters and numbers.');
      process.exitCode = 1;
      return;
    }

    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    if (exists) {
      db.prepare(`DELETE FROM sessions`).run();
      db.prepare(`DELETE FROM owners`).run();
    }

    db.prepare(
      `INSERT INTO owners (id, email, password_hash, display_name, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(crypto.randomUUID(), email, passwordHash, displayName, now, now);

    consumeSetupToken();
    console.log('\nOwner account saved securely. You can now sign in at /admin.\n');
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
