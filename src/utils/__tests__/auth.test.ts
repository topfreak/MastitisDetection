import test from 'node:test';
import assert from 'node:assert/strict';
import {
  authenticate,
  createDefaultAccounts,
  getDefaultWebTab,
  getRolePermissions,
  hashPassword,
  registerAccount,
} from '../auth.ts';

test('hashPassword is deterministic with same salt and differs across salts', async () => {
  const h1 = await hashPassword('rahasia123', 'salt-a');
  const h2 = await hashPassword('rahasia123', 'salt-a');
  const h3 = await hashPassword('rahasia123', 'salt-b');
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
  assert.equal(h1.length, 64); // SHA-256 hex
});

test('createDefaultAccounts seeds dokter and petugas without plaintext passwords', async () => {
  const accounts = await createDefaultAccounts();
  assert.equal(accounts.length, 2);

  const dokter = accounts.find((a) => a.username === 'dokter');
  const petugas = accounts.find((a) => a.username === 'petugas');
  assert.ok(dokter);
  assert.ok(petugas);
  assert.equal(dokter.role, 'dokter');
  assert.equal(petugas.role, 'petugas');
  assert.notEqual(dokter.passwordHash, 'dokter123');
  assert.notEqual(petugas.passwordHash, 'petugas123');
  assert.ok(!JSON.stringify(accounts).includes('dokter123'));
  assert.ok(!JSON.stringify(accounts).includes('petugas123'));
});

test('authenticate validates credentials case-insensitively and rejects bad logins', async () => {
  const accounts = await createDefaultAccounts();

  const ok = await authenticate('DOKTER', 'dokter123', accounts);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.user.username, 'dokter');
    assert.equal(ok.user.role, 'dokter');
    assert.equal('passwordHash' in ok.user, false);
  }

  const wrongPass = await authenticate('dokter', 'salah123', accounts);
  assert.equal(wrongPass.ok, false);

  const unknown = await authenticate('tidakada', 'dokter123', accounts);
  assert.equal(unknown.ok, false);

  const empty = await authenticate('', '', accounts);
  assert.equal(empty.ok, false);
});

test('registerAccount validates input, prevents duplicates, and allows login', async () => {
  const base = await createDefaultAccounts();

  const dup = await registerAccount(
    {
      username: 'Dokter',
      name: 'Duplikat',
      role: 'dokter',
      password: 'password123',
      confirmPassword: 'password123',
    },
    base
  );
  assert.equal(dup.ok, false);

  const mismatch = await registerAccount(
    {
      username: 'staf1',
      name: 'Siti Aminah',
      role: 'petugas',
      password: 'password123',
      confirmPassword: 'password999',
    },
    base
  );
  assert.equal(mismatch.ok, false);

  const shortPass = await registerAccount(
    {
      username: 'staf1',
      name: 'Siti Aminah',
      role: 'petugas',
      password: '123',
      confirmPassword: '123',
    },
    base
  );
  assert.equal(shortPass.ok, false);

  const created = await registerAccount(
    {
      username: 'staf_kandang',
      name: 'Siti Aminah',
      role: 'petugas',
      password: 'password123',
      confirmPassword: 'password123',
    },
    base
  );
  assert.equal(created.ok, true);
  if (created.ok) {
    assert.equal(created.accounts.length, 3);
    const login = await authenticate('staf_kandang', 'password123', created.accounts);
    assert.equal(login.ok, true);
  }
});

test('getRolePermissions strictly separates dokter and petugas capabilities', () => {
  const dokter = getRolePermissions('dokter');
  const petugas = getRolePermissions('petugas');

  assert.equal(dokter.canImportCsv, true);
  assert.equal(dokter.canDeleteCow, true);
  assert.equal(dokter.canEditThresholds, true);
  assert.equal(dokter.canViewModelEval, true);
  assert.equal(dokter.canManageIot, true);
  assert.equal(dokter.canViewAllLogs, true);
  assert.equal(dokter.canResetData, true);
  assert.equal(getDefaultWebTab('dokter'), 'kawanan');
  assert.deepEqual(dokter.allowedWebTabs, ['kawanan', 'iot', 'W4', 'logs', 'ringkasan-v4']);

  assert.equal(petugas.canInputReading, true);
  assert.equal(petugas.canRecordCmt, true);
  assert.equal(petugas.canAddCow, true);
  assert.equal(petugas.canImportCsv, false);
  assert.equal(petugas.canDeleteCow, false);
  assert.equal(petugas.canEditThresholds, false);
  assert.equal(petugas.canViewModelEval, false);
  assert.equal(petugas.canManageIot, false);
  assert.equal(petugas.canViewAllLogs, false);
  assert.equal(petugas.canResetData, false);
  assert.equal(getDefaultWebTab('petugas'), 'prioritas');
  assert.deepEqual(petugas.allowedWebTabs, ['prioritas', 'kawanan', 'riwayat']);
});
