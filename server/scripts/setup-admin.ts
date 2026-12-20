import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { consumeSetupToken, hasOwnerAccount, hashPassword } from '../auth.js';
import { requireSupabase } from '../supabase.js';

async function main() {
  const rl = readline.createInterface({ input, output });
  try {
    const sb = requireSupabase();
    const exists = await hasOwnerAccount();

    console.log('\n=== Supabase Portfolio Owner Account Setup ===');
    if (exists) {
      const confirm = (
        await rl.question('An owner account already exists in Supabase. Reset its email/password? (yes/no): ')
      )
        .trim()
        .toLowerCase();
      if (confirm !== 'yes') {
        console.log('Aborted.');
        return;
      }
    }

    const email = (await rl.question('Owner email: ')).trim().toLowerCase();
    const displayName = (await rl.question('Display name: ')).trim() || 'Portfolio Owner';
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
      await sb.from('sessions').delete().neq('id', '');
      await sb.from('owners').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    }

    const { error } = await sb.from('owners').insert({
      id: crypto.randomUUID(),
      email,
      password_hash: passwordHash,
      display_name: displayName,
      totp_enabled: false,
      recovery_codes_json: [],
      failed_login_count: 0,
      locked_until: null,
      created_at: now,
      updated_at: now,
    });

    if (error) {
      console.error('Failed to save owner account in Supabase:', error.message);
      process.exitCode = 1;
      return;
    }

    consumeSetupToken();
    console.log('\nOwner account saved securely in Supabase. You can now sign in at /admin.\n');
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
