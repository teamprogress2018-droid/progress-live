'use strict';

// Real Firestore rules evaluation, deliberately restricted to a loopback emulator.
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {createRequire} = require('node:module');
const path = require('node:path');
const PROJECT = 'demo-progress-autoflow';
const HOST = process.env.FIRESTORE_EMULATOR_HOST || '';
const address = /^(localhost|127\.0\.0\.1|\[::1\]):([0-9]+)$/.exec(HOST);
if (!address || +address[2] < 1024 || +address[2] > 65535) {
  throw new Error('Loopback Firestore emulator required; production access is forbidden.');
}
for (const key of ['GCLOUD_PROJECT', 'GOOGLE_CLOUD_PROJECT']) {
  if (process.env[key] && process.env[key] !== PROJECT) throw new Error('Demo project required.');
}
const runtimeRequire = createRequire(path.join(__dirname, '.runtime', 'package.json'));
const {initializeApp, deleteApp} = runtimeRequire('firebase-admin/app');
const {getFirestore} = runtimeRequire('firebase-admin/firestore');
const app = initializeApp({projectId: PROJECT}, 'tenant-test-' + randomUUID());
const db = getFirestore(app);
db.settings({host: HOST, ssl: false});
const run = 'tenant-' + Date.now() + '-' + randomUUID().slice(0, 6);
const trainerA = run + '-trainer-a', trainerB = run + '-trainer-b';
const clientA = run + '-client-a', clientSibling = run + '-client-sibling', clientB = run + '-client-b';
const userA = {uid: run + '-user-a', email: 'a@example.test'};
const sibling = {uid: run + '-user-sibling', email: 'sibling@example.test'};
const userB = {uid: run + '-user-b', email: 'b@example.test'};
const ownerA = {uid: trainerA, email: 'trainer-a@example.test'};
const ownerB = {uid: trainerB, email: 'trainer-b@example.test'};
const OWNED = ['clients', 'plans', 'sessions', 'exercises', 'exerciseGifs', 'coachVideos',
  'workouts', 'tasks', 'kb', 'metricEntries', 'progressPhotos', 'metricGroups', 'messages',
  'packages', 'invoices', 'formSends', 'reportHistory', 'forms', 'programs', 'checkins',
  'clientNotes', 'clientDocs', 'onboardingFlows', 'planTemplates', 'settings', 'notifications',
  'integrationConfigs', 'forumGroups', 'forumPosts', 'forumComments', 'odWorkouts', 'odPrograms',
  'odProgress', 'onboardingActive', 'clientGroups', 'resources', 'automationState', 'autoflows', 'commsCases', 'exerciseCues'];
const PRIVATE = ['plans', 'sessions', 'tasks', 'packages', 'invoices', 'metricEntries',
  'progressPhotos', 'odProgress', 'messages', 'checkins', 'formSends', 'commsCases'];
const SHARED = ['exercises', 'exerciseGifs', 'coachVideos', 'resources', 'odWorkouts', 'odPrograms', 'metricGroups', 'exerciseCues'];
const OWNER_ONLY = OWNED.filter(col => ![...PRIVATE, ...SHARED, 'clients', 'forumGroups', 'forumPosts', 'forumComments'].includes(col));
const base = 'http://' + HOST + '/v1/projects/' + PROJECT + '/databases/(default)/documents';
const fullName = p => 'projects/' + PROJECT + '/databases/(default)/documents/' + p;
let count = 0;

function token(user) {
  const now = Math.floor(Date.now() / 1000);
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  return encode({alg: 'none', typ: 'JWT'}) + '.' + encode({
    iss: 'https://securetoken.google.com/' + PROJECT, aud: PROJECT, iat: now,
    exp: now + 3600, auth_time: now, sub: user.uid, user_id: user.uid,
    email: user.email, email_verified: false,
    firebase: {sign_in_provider: 'custom', identities: {}},
  }) + '.';
}
function value(v) {
  if (v === null) return {nullValue: null};
  if (v instanceof Date) return {timestampValue: v.toISOString()};
  if (v && typeof v.toDate === 'function') return {timestampValue: v.toDate().toISOString()};
  if (Array.isArray(v)) return {arrayValue: {values: v.map(value)}};
  if (typeof v === 'string') return {stringValue: v};
  if (typeof v === 'boolean') return {booleanValue: v};
  if (typeof v === 'number') return Number.isInteger(v) ? {integerValue: String(v)} : {doubleValue: v};
  return {mapValue: {fields: fields(v)}};
}
function fields(data) { return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, value(v)])); }
async function request(suffix, user, method = 'GET', body) {
  const response = await fetch(base + suffix, {
    method, headers: {...(user ? {Authorization: 'Bearer ' + token(user)} : {}),
      ...(body ? {'Content-Type': 'application/json'} : {})},
    ...(body ? {body: JSON.stringify(body)} : {}), signal: AbortSignal.timeout(15000),
  });
  return {status: response.status, body: await response.json()};
}
function read(p, user) { return request('/' + p.split('/').map(encodeURIComponent).join('/'), user); }
function write(p, data, user) {
  return request('/' + p.split('/').map(encodeURIComponent).join('/'), user, 'PATCH', {fields: fields(data)});
}
function remove(p, user) { return request('/' + p.split('/').map(encodeURIComponent).join('/'), user, 'DELETE'); }
async function patch(p, update, user) {
  const existing = (await db.doc(p).get()).data();
  return write(p, {...existing, ...update}, user);
}
async function query(col, user, filters = [], parent = '') {
  const expressions = filters.map(([field, op, val]) => ({
    fieldFilter: {field: {fieldPath: field}, op, value: value(val)},
  }));
  const structuredQuery = {from: [{collectionId: col}], ...(expressions.length ? {
    where: expressions.length === 1 ? expressions[0] : {compositeFilter: {op: 'AND', filters: expressions}},
  } : {})};
  return request((parent ? '/' + parent : '') + ':runQuery', user, 'POST', {structuredQuery});
}
function ok(result, message) {
  assert.equal(result.status, 200, message + ': ' + JSON.stringify(result.body).slice(0, 500)); count++;
}
function denied(result, message) {
  assert.equal(result.status, 403, message + ': ' + JSON.stringify(result.body).slice(0, 500)); count++;
}
async function seed(p, data) { await db.doc(p).set(data); }
function clientData(extra = {}) { return {trainerId: trainerA, clientId: clientA, ...extra}; }
const tests = [];
function test(name, fn) { tests.push({name, fn}); }
async function invoiceCounterTransaction(user, readPaths, writes, label, rejectWrite = false) {
  const started = await request(':beginTransaction', user, 'POST', {options: {readWrite: {}}});
  ok(started, label + ' begins');
  const transaction = started.body.transaction;
  assert.ok(typeof transaction === 'string' && transaction.length, label + ' transaction token'); count++;
  let committed = false;
  try {
    const reads = await request(':batchGet', user, 'POST', {documents: readPaths.map(fullName), transaction});
    ok(reads, label + ' reads own counter');
    assert.ok(Array.isArray(reads.body) && readPaths.every(p => reads.body.some(row =>
      row.missing === fullName(p) || row.found && row.found.name === fullName(p))),
    label + ' returns requested counter reads'); count++;
    const result = await request(':commit', user, 'POST', {transaction, writes});
    if (rejectWrite) { denied(result, label + ' rejected'); return; }
    ok(result, label + ' commits'); committed = true;
  } finally {
    if (!committed) await request(':rollback', user, 'POST', {transaction}).catch(() => {});
  }
}
function invoiceCounterWrite(uid, data, exists) {
  return {update: {name: fullName('invoiceCounters/' + uid), fields: fields(data)},
    ...(exists === undefined ? {} : {currentDocument: {exists}})};
}
function invoiceCounterInvoiceWrite(data, exists) {
  return {update: {name: fullName('invoices/' + data.id), fields: fields(data)},
    ...(exists === undefined ? {} : {currentDocument: {exists}})};
}

async function setup() {
  const batch = db.batch();
  for (const [u, trainerId, clientId] of [[userA, trainerA, clientA], [sibling, trainerA, clientSibling], [userB, trainerB, clientB]]) {
    batch.set(db.doc('clientAccounts/' + u.uid), {role: 'client', uid: u.uid, trainerId, clientId, email: u.email, inviteToken: 'legacy'});
    batch.set(db.doc('clients/' + clientId), {id: clientId, trainerId, name: clientId, status: 'active'});
  }
  // Trainers exist only through an administrator-granted role record.
  for (const owner of [ownerA, ownerB]) {
    batch.set(db.doc('trainerRoles/' + owner.uid), {uid: owner.uid, role: 'trainer', enabled: true});
  }
  await batch.commit();
}
test('all trainer collections isolate CRUD, query ownership and immutable trainerId', async () => {
  for (const col of OWNED) {
    const id = run + '-owned-' + col, p = col + '/' + id;
    const data = {id, trainerId: trainerA, clientId: clientA, name: 'Owned fixture'};
    ok(await write(p, data, ownerA), col + ' own create');
    ok(await read(p, ownerA), col + ' own read');
    ok(await query(col, ownerA, [['trainerId', 'EQUAL', trainerA]]), col + ' scoped list');
    denied(await query(col, ownerA), col + ' broad list');
    denied(await read(p, ownerB), col + ' foreign trainer read');
    denied(await read(p, userB), col + ' foreign client read');
    denied(await read(p, null), col + ' anonymous read');
    denied(await patch(p, {trainerId: trainerB}, ownerA), col + ' ownership transfer');
    denied(await patch(p, {name: 'Hacked'}, ownerB), col + ' foreign update');
    denied(await remove(p, ownerB), col + ' foreign delete');
    ok(await patch(p, {name: 'Updated'}, ownerA), col + ' own update');
    ok(await remove(p, ownerA), col + ' own delete');
  }
});
test('unknown collections and descendants never inherit a trainer allow', async () => {
  for (const p of ['unknown/' + run, 'settings/' + run + '/private/nested',
    'automationState/' + run + '/private/nested', 'serverAutomation/private/trainers/' + trainerA]) {
    await seed(p, {trainerId: trainerA, clientId: clientA});
    for (const user of [ownerA, userA, ownerB, null]) {
      denied(await read(p, user), p + ' read');
      denied(await write(p, {trainerId: trainerA}, user), p + ' write');
      denied(await remove(p, user), p + ' delete');
    }
  }
});
test('a fresh self-registered account without a trainer role reads and writes nothing', async () => {
  // Open e-mail sign-up: signed in, no clientAccounts binding, no trainerRoles grant.
  const fresh = {uid: run + '-fresh-signup', email: 'fresh@example.test'};
  for (const col of OWNED) {
    const id = run + '-fresh-' + col, p = col + '/' + id;
    denied(await write(p, {id, trainerId: fresh.uid, name: 'Own data'}, fresh), col + ' create without role');
    denied(await query(col, fresh, [['trainerId', 'EQUAL', fresh.uid]]), col + ' scoped list without role');
    await seed(p, {id, trainerId: fresh.uid, name: 'Seeded'});
    denied(await read(p, fresh), col + ' read own-tagged data without role');
    denied(await patch(p, {name: 'Changed'}, fresh), col + ' update without role');
    denied(await remove(p, fresh), col + ' delete without role');
  }
  for (const col of ['plans', 'checkins', 'sessions']) {
    denied(await read(col + '/' + run + '-fresh-missing-' + col, fresh), col + ' missing-ID preflight without role');
  }
  denied(await write('trainerPublicProfiles/' + fresh.uid, {trainerId: fresh.uid, schemaVersion: 1,
    updatedAt: new Date().toISOString(), profile: {name: 'X'}, brand: {}, clientApp: {visibleSections: {}},
    paymentInstructions: {}}, fresh), 'public profile without role');
  denied(await read('invoiceCounters/' + fresh.uid, fresh), 'invoice counter without role');
  denied(await read('clients/' + clientA, fresh), 'foreign client without role');
  denied(await write('trainerRoles/' + fresh.uid, {uid: fresh.uid, role: 'trainer', enabled: true}, fresh),
    'fresh account cannot grant itself the role');
  const missingGrant = await read('trainerRoles/' + fresh.uid, fresh);
  assert.equal(missingGrant.status, 404, 'own missing grant is reported as not found (the app shows "no trainer role")'); count++;
  // A disabled or mismatched grant is not a role.
  await seed('trainerRoles/' + fresh.uid, {uid: fresh.uid, role: 'trainer', enabled: false});
  denied(await write('settings/' + run + '-fresh-disabled', {id: 'x', trainerId: fresh.uid}, fresh), 'disabled grant');
  await seed('trainerRoles/' + fresh.uid, {uid: 'someone-else', role: 'trainer', enabled: true});
  denied(await write('settings/' + run + '-fresh-mismatch', {id: 'x', trainerId: fresh.uid}, fresh), 'grant for another uid');
  await seed('trainerRoles/' + fresh.uid, {uid: fresh.uid, role: 'trainer', enabled: true});
  ok(await write('settings/' + run + '-fresh-granted', {id: 'x', trainerId: fresh.uid}, fresh), 'granted role unlocks own data');
  ok(await read('trainerRoles/' + fresh.uid, fresh), 'granted account can check its own role');
});
test('invoice counters are private per-trainer monotonic sequences linked to new invoices', async () => {
  const counterPath = 'invoiceCounters/' + trainerA;
  const counterData = (last, invoiceDocId) => ({trainerId: trainerA, last, invoiceDocId});
  const invoiceData = (id, numberSequence) => ({id, trainerId: trainerA, clientId: clientA,
    numberPrefix: 'INV', numberSeries: 'S', numberSequence, nr: 'INV-S-' + numberSequence,
    pkgId: run + '-counter-pkg-' + numberSequence, clientName: 'Klient', pkgTitle: 'Pakiet',
    date: '2026-10-04', amount: 100, status: 'pending'});
  const docWrite = (uid, record, requireNew) =>
    uid === 'counter' ? invoiceCounterWrite(trainerA, record, requireNew) :
      invoiceCounterInvoiceWrite(record, requireNew);

  const missing = await read(counterPath, ownerA);
  assert.equal(missing.status, 404, 'owner can get its missing counter'); count++;
  for (const user of [ownerB, userA, sibling, userB, null]) denied(await read(counterPath, user), 'foreign/client/anonymous cannot get counter');
  denied(await query('invoiceCounters', ownerA, [['trainerId', 'EQUAL', trainerA]]), 'counter collection cannot be listed');
  denied(await read('invoiceCounters/' + userA.uid, userA), 'client cannot get its own counter path');
  denied(await write('invoiceCounters/' + userA.uid, {trainerId: userA.uid, last: 1, invoiceDocId: run + '-client-counter'}, userA), 'client cannot create its own counter path');
  denied(await remove(counterPath, ownerA), 'missing counter cannot be deleted');

  const invoice1 = invoiceData(run + '-invoice-counter-1', 1);
  await invoiceCounterTransaction(ownerA, [counterPath], [
    docWrite('counter', counterData(1, invoice1.id), false),
    docWrite('invoice', invoice1, false),
  ], 'initial invoice counter');
  assert.deepEqual((await db.doc(counterPath).get()).data(), counterData(1, invoice1.id)); count++;
  assert.deepEqual((await db.doc('invoices/' + invoice1.id).get()).data(), invoice1); count++;

  const invoice2 = invoiceData(run + '-invoice-counter-2', 2);
  await invoiceCounterTransaction(ownerA, [counterPath], [
    docWrite('counter', counterData(2, invoice2.id), true),
    docWrite('invoice', invoice2, false),
  ], 'own invoice counter increment');
  assert.deepEqual((await db.doc(counterPath).get()).data(), counterData(2, invoice2.id)); count++;
  denied(await remove(counterPath, ownerA), 'existing counter cannot be deleted');
  assert.deepEqual((await db.doc(counterPath).get()).data(), counterData(2, invoice2.id)); count++;

  const skipped = invoiceData(run + '-invoice-counter-skip', 4);
  await invoiceCounterTransaction(ownerA, [counterPath], [
    docWrite('counter', counterData(4, skipped.id), true), docWrite('invoice', skipped, false),
  ], 'skipped invoice counter increment', true);
  assert.deepEqual((await db.doc(counterPath).get()).data(), counterData(2, invoice2.id)); count++;
  assert.equal((await db.doc('invoices/' + skipped.id).get()).exists, false, 'denied skip creates no invoice'); count++;

  const decreased = invoiceData(run + '-invoice-counter-decrease', 1);
  await invoiceCounterTransaction(ownerA, [counterPath], [
    docWrite('counter', counterData(1, decreased.id), true), docWrite('invoice', decreased, false),
  ], 'decreased invoice counter', true);
  assert.deepEqual((await db.doc(counterPath).get()).data(), counterData(2, invoice2.id)); count++;
  assert.equal((await db.doc('invoices/' + decreased.id).get()).exists, false, 'denied decrease creates no invoice'); count++;

  const missingInvoiceId = run + '-invoice-counter-missing';
  await invoiceCounterTransaction(ownerA, [counterPath], [
    docWrite('counter', counterData(3, missingInvoiceId), true),
  ], 'counter without invoice', true);
  assert.deepEqual((await db.doc(counterPath).get()).data(), counterData(2, invoice2.id)); count++;

  // A valid-looking sequence cannot be attached to an invoice doc that existed before this commit.
  const preexistingId = run + '-invoice-counter-preexisting';
  const preexisting = invoiceData(preexistingId, 3);
  await seed('invoices/' + preexistingId, preexisting);
  await invoiceCounterTransaction(ownerA, [counterPath], [
    docWrite('counter', counterData(3, preexistingId), true),
    docWrite('invoice', preexisting, true),
  ], 'preexisting invoice cannot back counter', true);
  assert.deepEqual((await db.doc(counterPath).get()).data(), counterData(2, invoice2.id)); count++;
  assert.deepEqual((await db.doc('invoices/' + preexistingId).get()).data(), preexisting); count++;

  const wrongOwnerCounter = counterData(3, run + '-invoice-counter-foreign');
  await invoiceCounterTransaction(ownerB, ['invoiceCounters/' + trainerB], [
    invoiceCounterWrite(trainerA, wrongOwnerCounter, true),
  ], 'counter cannot be claimed at another trainer path', true);
  denied(await write(counterPath, counterData(3, run + '-invoice-counter-client'), ownerB), 'other trainer cannot mutate counter');
  denied(await write(counterPath, counterData(3, run + '-invoice-counter-client'), userA), 'linked client cannot mutate counter');

  const max = Number.MAX_SAFE_INTEGER, beforeMaxId = run + '-invoice-counter-before-max';
  const beforeMax = {id: beforeMaxId, trainerId: trainerB, clientId: clientB, numberPrefix: 'INV',
    numberSeries: 'S', numberSequence: max - 1, nr: 'INV-S-' + (max - 1)};
  await seed('invoices/' + beforeMaxId, beforeMax);
  await seed('invoiceCounters/' + trainerB, {trainerId: trainerB, last: max - 1, invoiceDocId: beforeMaxId});
  const maxId = run + '-invoice-counter-max';
  const atMax = {...beforeMax, id: maxId, numberSequence: max, nr: 'INV-S-' + max};
  await invoiceCounterTransaction(ownerB, ['invoiceCounters/' + trainerB], [
    invoiceCounterWrite(trainerB, {trainerId: trainerB, last: max, invoiceDocId: maxId}, true),
    invoiceCounterInvoiceWrite(atMax, false),
  ], 'maximum safe invoice sequence');
  assert.equal((await db.doc('invoiceCounters/' + trainerB).get()).data().last, max); count++;
  const overflowId = run + '-invoice-counter-overflow';
  const overflow = {...beforeMax, id: overflowId, numberSequence: max + 1, nr: 'INV-S-' + (max + 1)};
  await invoiceCounterTransaction(ownerB, ['invoiceCounters/' + trainerB], [
    invoiceCounterWrite(trainerB, {trainerId: trainerB, last: max + 1, invoiceDocId: overflowId}, true),
    invoiceCounterInvoiceWrite(overflow, false),
  ], 'invoice sequence overflow', true);
  assert.equal((await db.doc('invoiceCounters/' + trainerB).get()).data().last, max); count++;
  assert.equal((await db.doc('invoices/' + overflowId).get()).exists, false, 'overflow creates no invoice'); count++;
});

test('linked clients see only their records and explicitly shared libraries', async () => {
  for (const col of PRIVATE) {
    const p = col + '/' + run + '-private';
    await seed(p, clientData({id: run + '-private'}));
    ok(await read(p, userA), col + ' linked read');
    denied(await read(p, sibling), col + ' sibling read');
    ok(await query(col, userA, [['trainerId', 'EQUAL', trainerA], ['clientId', 'EQUAL', clientA]]), col + ' both-key list');
    denied(await query(col, userA, [['trainerId', 'EQUAL', trainerA]]), col + ' all trainer clients list');
    denied(await query(col, userA, [['clientId', 'EQUAL', clientA]]), col + ' missing tenant query');
  }
  for (const col of SHARED) {
    const p = col + '/' + run + '-shared'; await seed(p, {trainerId: trainerA});
    ok(await read(p, userA), col + ' shared read');
    ok(await query(col, userA, [['trainerId', 'EQUAL', trainerA]]), col + ' shared list');
    denied(await write(p, {trainerId: trainerA}, userA), col + ' shared mutation');
  }
  for (const col of OWNER_ONLY) {
    const p = col + '/' + run + '-secret'; await seed(p, clientData({secret: 'private'}));
    denied(await read(p, userA), col + ' private trainer data');
  }
  ok(await read('clients/' + clientA, userA), 'own client profile');
  denied(await read('clients/' + clientSibling, userA), 'sibling profile');
  ok(await patch('clients/' + clientA, {weight: 75, baselineDone: true, baselineAt: '2026-09-26'}, userA), 'client measurement sync');
  denied(await patch('clients/' + clientA, {status: 'archived'}, userA), 'client cannot archive itself');
  // Progress Lab A09-03: wartości pól profilu wpisywanych przez klienta.
  ok(await patch('clients/' + clientA, {goal: 'masa', level: 'poczatkujacy', trainingFreq: 3, preferredWeekdays: [1, 3, 5], preferredTrainTime: 'Rano, przed pracą', goalDesc: 'Chcę mieć więcej siły i mniej bólu pleców.', injuries: 'Kolano lewe — stara kontuzja'}, userA), 'client intake fields with valid values');
  ok(await patch('clients/' + clientA, {weight: '72,5'}, userA), 'client weight as text from form');
  for (const [k, v, why] of [
    ['goal', '<img src=x onerror=alert(1)>', 'goal with HTML'], ['goal', 'x'.repeat(41), 'goal too long'],
    ['level', '"><svg onload=1>', 'level outside the list'], ['trainingFreq', '3<script>', 'trainingFreq as text'], ['trainingFreq', 99, 'trainingFreq too high'],
    ['weight', '<b>80</b>', 'weight with HTML'], ['weight', 5000, 'weight out of range'],
    ['preferredWeekdays', [1, 2, 3, 4, 5, 6, 7, 8], 'more than 7 weekdays'],
    ['preferredTrainTime', '<i>rano</i>', 'train time with HTML'], ['goalDesc', 'a'.repeat(601), 'goalDesc too long'],
    ['injuries', '<img src=x>', 'injuries with HTML']]) {
    denied(await patch('clients/' + clientA, {[k]: v}, userA), 'client field validation: ' + why);
  }
  ok(await patch('clients/' + clientA, {baselineDone: true}, userA), 'other client fields still saved when trainer-set fields are untouched');
  const at = '2026-11-24T19:00:00.000Z';
  ok(await patch('clients/' + clientA, {consents: {privacy: {version: '2026-11-24', at}, health: {granted: true, at}}}, userA), 'client saves RODO consents');
  ok(await patch('clients/' + clientA, {consents: {privacy: {version: '2026-11-24', at}, health: {granted: false, at}}}, userA), 'client withdraws health consent');
  denied(await patch('clients/' + clientA, {consents: {privacy: {version: '2026-11-24', at}, health: {granted: 'yes', at}}}, userA), 'consent must be boolean');
  denied(await patch('clients/' + clientA, {consents: {privacy: {version: '2026-11-24', at}, admin: true}}, userA), 'consents accept only known keys');
  denied(await patch('clients/' + clientSibling, {consents: {privacy: {version: '2026-11-24', at}}}, userA), 'no consents on sibling profile');
  ok(await patch('clients/' + clientA, {guidePrefs: {mode: 'key', over: {voice: true, video: false}, at}}, userA), 'client saves guided-workout settings');
  denied(await patch('clients/' + clientA, {guidePrefs: {mode: 'boss', at}}, userA), 'guide mode only from the list');
  denied(await patch('clients/' + clientA, {guidePrefs: {mode: 'guide', over: {voice: 'yes'}, at}}, userA), 'guide option must be boolean');
  denied(await patch('clients/' + clientA, {guidePrefs: {mode: 'guide', over: {admin: true}, at}}, userA), 'guide options only known keys');
  denied(await patch('clients/' + clientSibling, {guidePrefs: {mode: 'self', at}}, userA), 'no guide settings on sibling profile');
  denied(await patch('clients/' + clientA, {guideLock: false}, userA), 'client cannot unlock guide mode');
  await db.doc('clients/' + clientA).set({guideLock: true}, {merge: true});
  denied(await patch('clients/' + clientA, {guidePrefs: {mode: 'self', at}}, userA), 'guide mode locked by trainer');
  ok(await patch('clients/' + clientA, {weight: 76}, userA), 'locked guide mode does not block other client fields');
  await db.doc('clients/' + clientA).set({guideLock: false}, {merge: true});
  ok(await patch('clients/' + clientA, {guidePrefs: {mode: 'self', at}}, userA), 'unlocked again: client can change guide mode');
  // UX 3.0: klient wybiera wygląd aplikacji (appModePref), trener może zablokować (appModeLock).
  ok(await patch('clients/' + clientA, {appModePref: {mode: 'simple', at}}, userA), 'client picks simple app look');
  ok(await patch('clients/' + clientA, {appModePref: {mode: 'full', at}}, userA), 'client picks full app look');
  denied(await patch('clients/' + clientA, {appModePref: {mode: 'pro', at}}, userA), 'app look only simple/full');
  denied(await patch('clients/' + clientA, {appModePref: {mode: 'full', at, admin: true}}, userA), 'app look only known keys');
  denied(await patch('clients/' + clientA, {appMode: 'full'}, userA), 'client cannot change trainer app look');
  denied(await patch('clients/' + clientA, {appModeLock: false}, userA), 'client cannot unlock app look');
  denied(await patch('clients/' + clientSibling, {appModePref: {mode: 'full', at}}, userA), 'no app look on sibling profile');
  await db.doc('clients/' + clientA).set({appModeLock: true}, {merge: true});
  denied(await patch('clients/' + clientA, {appModePref: {mode: 'simple', at}}, userA), 'app look locked by trainer');
  ok(await patch('clients/' + clientA, {weight: 77}, userA), 'locked app look does not block other client fields');
  await db.doc('clients/' + clientA).set({appModeLock: false}, {merge: true});
});
test('account binding cannot be rebound or forged by any trainer', async () => {
  const p = 'clientAccounts/' + userA.uid;
  ok(await read(p, userA), 'self account');
  ok(await read(p, ownerA), 'own linked account');
  denied(await read(p, ownerB), 'foreign linked account');
  denied(await patch(p, {trainerId: trainerB}, userA), 'self rebind trainer');
  denied(await patch(p, {clientId: clientSibling}, userA), 'self rebind client');
  denied(await patch(p, {role: 'trainer'}, userA), 'self role escalation');
  denied(await patch(p, {inviteToken: 'different'}, userA), 'self invite replacement');
  denied(await write('clientAccounts/' + run + '-victim', {uid: run + '-victim', role: 'client', trainerId: trainerA, clientId: clientA}, ownerA), 'trainer cannot claim arbitrary UID');
  const missing = await read('clientAccounts/' + trainerA, ownerA);
  assert.equal(missing.status, 404, 'unbound self account returns not-found'); count++;
});
function inviteData(id, email, overrides = {}) {
  return {id, trainerId: trainerA, clientId: clientA, clientName: 'Klient', trainerName: 'Trener',
    email, emailLower: email.toLowerCase(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 86400000), consumedBy: null, consumedAt: null, revoked: false, ...overrides};
}
function register(inviteId, user, overrides = {}) {
  const accountData = {role: 'client', uid: user.uid, trainerId: trainerA, clientId: clientA,
    inviteToken: inviteId, email: user.email, clientName: 'Klient', trainerName: 'Trener',
    createdAt: new Date().toISOString(), ...overrides};
  return request(':commit', user, 'POST', {writes: [
    {update: {name: fullName('clientAccounts/' + user.uid), fields: fields(accountData)}, currentDocument: {exists: false}},
    {update: {name: fullName('invites/' + inviteId), fields: fields({consumedBy: user.uid})},
      updateMask: {fieldPaths: ['consumedBy']}, currentDocument: {exists: true},
      updateTransforms: [{fieldPath: 'consumedAt', setToServerValue: 'REQUEST_TIME'}]},
  ]});
}
test('invites require authenticated matching email, expiry and atomic one-use redemption', async () => {
  const id = run + '-invite', user = {uid: run + '-new-user', email: 'new@example.test'};
  ok(await write('invites/' + id, inviteData(id, user.email), ownerA), 'owner creates current invite');
  denied(await read('invites/' + id, null), 'anonymous invite PII');
  denied(await read('invites/' + id, ownerB), 'wrong email invite');
  ok(await read('invites/' + id, user), 'recipient reads invite');
  denied(await write('clientAccounts/' + user.uid, {role: 'client', uid: user.uid,
    trainerId: trainerA, clientId: clientA, inviteToken: id, email: user.email}, user), 'non-atomic registration');
  denied(await register(id, user, {trainerId: trainerB}), 'mismatched tenant registration');
  assert.equal((await db.doc('invites/' + id).get()).data().consumedBy, null);
  ok(await register(id, user), 'atomic registration');
  assert.equal((await db.doc('invites/' + id).get()).data().consumedBy, user.uid); count++;
  ok(await read('invites/' + id, user), 'own redemption recovery');
  denied(await register(id, {uid: run + '-replay-user', email: user.email}), 'invite replay');
  for (const [suffix, overrides] of [['expired', {expiresAt: new Date(Date.now() - 1000)}],
    ['revoked', {revoked: true}], ['wrong-email', {emailLower: 'someone-else@example.test'}],
    ['legacy', {expiresAt: null}]]) {
    const inviteId = run + '-invite-' + suffix;
    const blockedUser = {uid: run + '-blocked-' + suffix, email: 'blocked@example.test'};
    await seed('invites/' + inviteId, inviteData(inviteId, blockedUser.email, overrides));
    denied(await register(inviteId, blockedUser), suffix + ' redemption');
    assert.equal((await db.doc('clientAccounts/' + blockedUser.uid).get()).exists, false); count++;
  }
});
test('concurrent invite redemption creates exactly one binding', async () => {
  const id = run + '-race-invite', email = 'race@example.test';
  await seed('invites/' + id, inviteData(id, email));
  const results = await Promise.all([
    register(id, {uid: run + '-race-a', email}), register(id, {uid: run + '-race-b', email}),
  ]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 403]); count++;
});
test('public profile projection excludes settings secrets and supports missing projection', async () => {
  const p = 'trainerPublicProfiles/' + trainerA;
  assert.equal((await read(p, userA)).status, 404); count++;
  const profile = {trainerId: trainerA, schemaVersion: 1, updatedAt: new Date().toISOString(),
    profile: {name: 'Trener', title: '', avatar: 'T', avatarUrl: null},
    brand: {accentColor: '#ff0000', theme: 'dark', appName: 'Progress', logo: null, font: 'Inter'},
    clientApp: {appName: 'Progress', visibleSections: {home: true, calendar: false}},
    paymentInstructions: {name: 'Trener', bank: 'PL00', currency: 'PLN', footer: ''}};
  ok(await write(p, profile, ownerA), 'owner safe projection');
  ok(await read(p, userA), 'linked safe projection');
  denied(await read(p, userB), 'foreign projection');
  denied(await read(p, null), 'anonymous projection');
  denied(await patch(p, {apiKey: 'secret'}, ownerA), 'secret top-level projection');
  denied(await patch(p, {profile: {...profile.profile, email: 'private@example.test'}}, ownerA), 'secret nested projection');
  denied(await patch(p, {paymentInstructions: {...profile.paymentInstructions, apiKey: 'secret'}}, ownerA), 'secret payment projection');
  denied(await write('trainerPublicProfiles/' + trainerB, profile, ownerA), 'foreign profile path');
  // Ekran „Kontakt” i przełącznik masy ciała w aplikacji klienta.
  const contact = {name: 'P&P Progress', phone: '+48 692 535 692', address: 'Owczarska 64, 54-020 Wrocław', website: 'https://teamprogress.pl/'};
  ok(await write(p, {...profile, contact, clientApp: {...profile.clientApp, visibleSections: {home: true, bodyWeight: true}}}, ownerA), 'contact and body weight flag');
  denied(await patch(p, {contact: {...contact, email: 'private@example.test'}}, ownerA), 'extra contact field');
  denied(await patch(p, {contact: {...contact, phone: 123}}, ownerA), 'non-text contact phone');
  denied(await patch(p, {clientApp: {...profile.clientApp, visibleSections: {bodyWeight: 'yes'}}}, ownerA), 'non-boolean body weight flag');
});
test('client submission actions preserve assignment, authority and other clients', async () => {
  const taskId = run + '-task', taskPath = 'tasks/' + taskId;
  await seed(taskPath, clientData({id: taskId, status: 'open', kind: 'task', title: 'Zadanie', due: '2026-09-26'}));
  ok(await patch(taskPath, {status: 'done', updatedAt: new Date().toISOString()}, userA), 'complete own task');
  denied(await patch(taskPath, {title: 'Changed by client'}, userA), 'rewrite assigned task');
  denied(await patch(taskPath, {clientId: clientSibling}, userA), 'move task to sibling');
  denied(await patch(taskPath, {status: 'done'}, sibling), 'complete sibling task');
  const formId = run + '-form', formPath = 'formSends/' + formId;
  await seed(formPath, clientData({id: formId, formId: 'df1', status: 'sent', questions: [{id: 'q1'}], answers: {}}));
  denied(await patch(formPath, {questions: []}, userA), 'rewrite sent form questions');
  ok(await patch(formPath, {status: 'filled', answers: {q1: 'Odpowiedź'}, filledAt: new Date().toISOString()}, userA), 'submit assigned form');
  denied(await patch(formPath, {answers: {q1: 'Changed'}}, userA), 'rewrite completed form');
  const messageId = run + '-message';
  const msg = clientData({id: messageId, text: 'Moja wiadomość', out: false, kind: 'direct', createdAt: new Date().toISOString()});
  ok(await write('messages/' + messageId, msg, userA), 'client message');
  denied(await write('messages/' + messageId + '-forged', {...msg, id: messageId + '-forged', out: true}, userA), 'impersonated trainer message');
  denied(await patch('messages/' + messageId, {text: 'Changed'}, userA), 'rewrite message');
  const ciId = run + '-checkin';
  ok(await write('checkins/' + ciId, clientData({id: ciId, date: '2026-09-26', status: 'filled', score: 80,
    answers: {energy: 4}, filledBy: 'client', filledAt: new Date().toISOString(), createdAt: new Date().toISOString()}), userA), 'client checkin');
  denied(await patch('checkins/' + ciId, {filledBy: 'trainer'}, userA), 'impersonated trainer checkin');
  const metricId = run + '-metric';
  ok(await write('metricEntries/' + metricId, clientData({id: metricId, groupId: 'mg1',
    date: '2026-09-26', values: {m1: 75}, notes: 'Check-in', createdAt: new Date().toISOString()}), userA), 'client metric');
  const evilMetricId = metricId + "-x');p('";
  denied(await write('metricEntries/' + evilMetricId, clientData({id: evilMetricId, groupId: 'mg1',
    date: '2026-09-26', values: {m1: 75}, notes: 'Check-in', createdAt: new Date().toISOString()}), userA), 'client metric id with quote and parenthesis');
  const photoId = run + '-photo';
  denied(await read('progressPhotos/' + photoId, userA), 'missing private photo preflight is denied');
  ok(await write('progressPhotos/' + photoId, clientData({id: photoId, source: 'client', photos: {front: 'data:test'},
    date: '2026-09-26', weight: '', note: '', createdAt: new Date().toISOString()}), userA), 'client photo');
  ok(await remove('progressPhotos/' + photoId, userA), 'delete own client photo');
  const evilPhotoId = photoId + "-x');p('";
  denied(await write('progressPhotos/' + evilPhotoId, clientData({id: evilPhotoId, source: 'client', photos: {front: 'data:test'},
    date: '2026-09-26', weight: '', note: '', createdAt: new Date().toISOString()}), userA), 'client photo id with quote and parenthesis');
  const odId = run + '-od-progress';
  ok(await write('odProgress/' + odId, clientData({id: odId, programId: 'program-1', done: [], updatedAt: new Date().toISOString()}), userA), 'client on-demand progress');
  ok(await patch('odProgress/' + odId, {done: ['program-1:0:0']}, userA), 'complete on-demand day');
  denied(await patch('odProgress/' + odId, {programId: 'other-program'}, userA), 'rebind on-demand program');
});

test('communication: client cases, contact preferences, push subscriptions and server-only job queue', async () => {
  const now = new Date().toISOString();
  const meetId = run + '-meeting', meetSibling = run + '-meeting-sibling';
  await seed('sessions/' + meetId, clientData({id: meetId, date: '2026-12-01', time: '18:00', source: 'planned'}));
  await seed('sessions/' + meetSibling, {id: meetSibling, trainerId: trainerA, clientId: clientSibling, date: '2026-12-01', time: '19:00'});
  const caseData = (id, extra = {}) => clientData({id, type: 'meeting_confirm', sessionId: meetId, sessionStamp: '2026-12-01T18:00',
    status: 'done', source: 'app', createdAt: now, ...extra});
  const c1 = run + '-case-confirm';
  ok(await write('commsCases/' + c1, caseData(c1), userA), 'client confirms own meeting');
  ok(await read('commsCases/' + c1, userA), 'client reads own case status');
  denied(await read('commsCases/' + c1, sibling), 'sibling cannot read case');
  ok(await read('commsCases/' + c1, ownerA), 'trainer reads case');
  denied(await patch('commsCases/' + c1, {status: 'new'}, userA), 'client cannot change case status');
  ok(await patch('commsCases/' + c1, {status: 'in_progress'}, ownerA), 'trainer changes case status');
  const c2 = run + '-case-change';
  ok(await write('commsCases/' + c2, caseData(c2, {type: 'meeting_change', status: 'new', reason: 'inna godzina', text: 'Czy może być 19:00?'}), userA), 'client asks to reschedule');
  const c3 = run + '-case-foreign';
  denied(await write('commsCases/' + c3, caseData(c3, {sessionId: meetSibling}), userA), 'cannot confirm someone else meeting');
  const c4 = run + '-case-done';
  denied(await write('commsCases/' + c4, caseData(c4, {type: 'meeting_change', status: 'done'}), userA), 'client cannot close own request');
  const c5 = run + '-case-trainer';
  denied(await write('commsCases/' + c5, caseData(c5, {type: 'trainer_contact', status: 'new'}), userA), 'client cannot create trainer task');
  const c6 = run + '-case-wa';
  denied(await write('commsCases/' + c6, caseData(c6, {source: 'whatsapp'}), userA), 'client cannot pretend WhatsApp source');
  const c7 = run + '-case-well';
  ok(await write('commsCases/' + c7, clientData({id: c7, type: 'wellbeing', mood: 'zmeczenie', text: '', status: 'new', source: 'app', createdAt: now}), userA), 'client reports wellbeing');

  const prefs = clientData({id: clientA, channel: 'whatsapp', whatsapp: {optIn: true, phone: '48600100200', optInAt: now,
    consentText: 'Zgoda na przypomnienia od Progress Studio przez WhatsApp'}, push: {subscribed: false},
    categories: {meetings: true, plan: true, checkins: false}, quiet: {from: '21:00', to: '08:00'}, fallback: true, updatedAt: now});
  ok(await write('commsPrefs/' + clientA, prefs, userA), 'client saves own contact preferences and consent');
  ok(await patch('commsPrefs/' + clientA, {channel: 'push'}, userA), 'client changes channel');
  ok(await patch('commsPrefs/' + clientA, {push: {subscribed: false, off: true, at: '2026-11-24T06:00:00Z', device: 'iPhone'}}, userA), 'client turns push off on this phone');
  denied(await patch('commsPrefs/' + clientA, {push: {subscribed: false, off: 'yes'}}, userA), 'push.off must be true/false');
  ok(await read('commsPrefs/' + clientA, ownerA), 'trainer reads preferences');
  denied(await patch('commsPrefs/' + clientA, {channel: 'whatsapp'}, ownerA), 'trainer cannot give consent for client');
  denied(await write('commsPrefs/' + clientSibling, {...prefs, id: clientSibling, clientId: clientSibling}, userA), 'cannot set sibling preferences');
  denied(await read('commsPrefs/' + clientA, ownerB), 'foreign trainer cannot read preferences');
  denied(await patch('commsPrefs/' + clientA, {channel: 'sms'}, userA), 'unknown channel rejected');

  // Progress Voice: nagrania z imieniem klienta — czyta ten klient i ten trener, zapisuje tylko serwer.
  await seed('clientVoice/' + clientA, {trainerId: trainerA, clientId: clientA, name: 'Anno', items: {'Brawo, Anno!': 'n_0123456789abcdef.mp3'}});
  ok(await read('clientVoice/' + clientA, userA), 'client reads own voice-name list');
  ok(await read('clientVoice/' + clientA, ownerA), 'trainer reads own client voice-name list');
  denied(await read('clientVoice/' + clientA, sibling), 'another client of the same trainer cannot read voice names');
  denied(await read('clientVoice/' + clientA, ownerB), 'another trainer cannot read voice names');
  denied(await write('clientVoice/' + clientA, {trainerId: trainerA, clientId: clientA, items: {}}, ownerA), 'trainer cannot write voice names (server only)');
  denied(await write('clientVoice/' + clientA, {trainerId: trainerA, clientId: clientA, items: {}}, userA), 'client cannot write voice names');
  await seed('cueVoice/' + trainerA, {trainerId: trainerA, items: {'Plecy proste.': 'c_0123456789abcdef.mp3'}});
  ok(await read('cueVoice/' + trainerA, ownerA), 'trainer reads own cue voice list');
  ok(await read('cueVoice/' + trainerA, userA), 'client of the trainer reads cue voice list');
  ok(await read('cueVoice/' + trainerA, sibling), 'every client of the trainer reads cue voice list');
  denied(await read('cueVoice/' + trainerA, ownerB), 'another trainer cannot read cue voice list');
  denied(await read('cueVoice/' + trainerA, userB), 'client of another trainer cannot read cue voice list');
  denied(await write('cueVoice/' + trainerA, {trainerId: trainerA, items: {}}, ownerA), 'trainer cannot write cue voice list (server only)');
  denied(await write('cueVoice/' + trainerA, {trainerId: trainerA, items: {}}, userA), 'client cannot write cue voice list');
  ok(await patch('commsPrefs/' + clientA, {categories: {meetings: true, plan: true, checkins: true, habits: false}}, userA), 'client turns off habit reminders (3.0)');
  denied(await patch('commsPrefs/' + clientA, {categories: {meetings: true, ads: true}}, userA), 'unknown notification category rejected');

  const subId = run + '-sub';
  const sub = clientData({id: subId, endpoint: 'https://push.example.test/abc', keys: {p256dh: 'k', auth: 'a'}, device: 'iPhone', createdAt: now});
  ok(await write('pushSubscriptions/' + subId, sub, userA), 'client stores own push subscription');
  denied(await read('pushSubscriptions/' + subId, ownerA), 'trainer cannot read push keys');
  denied(await write('pushSubscriptions/' + run + '-sub2', {...sub, id: run + '-sub2', endpoint: 'http://insecure.test'}, userA), 'insecure endpoint rejected');
  ok(await remove('pushSubscriptions/' + subId, userA), 'client removes own subscription');

  // Koniec przerwy na zablokowanym telefonie: jeden dokument rp_<clientId>, tylko własny klient.
  const rpDoc = (o = {}) => ({...clientData({id: 'rp_' + clientA, fireAt: now, createdAt: now, next: 'Przysiad'}), ...o});
  ok(await write('restPushes/rp_' + clientA, rpDoc(), userA), 'client schedules end-of-rest push');
  ok(await patch('restPushes/rp_' + clientA, {fireAt: now + 'x'}, userA), 'client moves own end-of-rest push');
  denied(await read('restPushes/rp_' + clientA, sibling), 'another client cannot read it');
  denied(await remove('restPushes/rp_' + clientA, sibling), 'another client cannot cancel it');
  denied(await write('restPushes/rp_other', rpDoc({id: 'rp_other'}), userA), 'doc id must be rp_<own clientId>');
  denied(await write('restPushes/rp_' + clientA, rpDoc({extra: 1}), userA), 'no extra fields');
  ok(await remove('restPushes/rp_' + clientA, userA), 'client cancels own end-of-rest push');

  const ptId = run + '-pt';
  const pt = clientData({id: ptId, createdAt: now});
  ok(await write('pushTests/' + ptId, pt, userA), 'client orders a server test push');
  ok(await read('pushTests/' + ptId, userA), 'client reads own push test result');
  denied(await read('pushTests/' + ptId, sibling), 'another client cannot read the push test');
  denied(await write('pushTests/' + run + '-pt2', {...pt, id: run + '-pt2', status: 'sent'}, userA), 'client cannot fake the result');
  denied(await patch('pushTests/' + ptId, {status: 'sent'}, userA), 'client cannot change the result');
  denied(await write('pushTests/' + run + '-pt3', {...pt, id: run + '-pt3', clientId: 'someone-else'}, userA), 'client cannot order a test for another client');

  // Klucze dostępu (passkeys): tylko serwer zapisuje, właściciel czyta i usuwa swoje.
  const pkId = run + '-pk';
  await seed('passkeys/' + pkId, {id: pkId, uid: userA.uid, credentialId: 'cred', publicKey: 'pub', counter: 0, device: 'iPhone', createdAt: now});
  ok(await read('passkeys/' + pkId, userA), 'owner reads own passkey');
  ok(await query('passkeys', userA, [['uid', 'EQUAL', userA.uid]]), 'owner lists own passkeys');
  denied(await query('passkeys', userB, [['uid', 'EQUAL', userA.uid]]), 'another user cannot list someone else’s passkeys');
  denied(await read('passkeys/' + pkId, ownerA), 'trainer cannot read client passkey');
  denied(await write('passkeys/' + run + '-pk2', {id: run + '-pk2', uid: userA.uid, credentialId: 'x', publicKey: 'attacker', counter: 0}, userA), 'client cannot plant a passkey (server only)');
  denied(await patch('passkeys/' + pkId, {publicKey: 'attacker'}, userA), 'owner cannot swap the public key');
  denied(await remove('passkeys/' + pkId, userB), 'another user cannot delete the passkey');
  ok(await remove('passkeys/' + pkId, userA), 'owner removes own passkey');
  await seed('passkeyChallenges/' + run + '-ch', {challenge: 'c', kind: 'login', uid: null});
  denied(await read('passkeyChallenges/' + run + '-ch', userA), 'challenges are server only');

  const tsubId = run + '-tsub';
  const tsub = {id: tsubId, trainerId: trainerA, endpoint: 'https://push.example.test/trainer', keys: {p256dh: 'k', auth: 'a'}, device: 'iPhone', kinds: ['message', 'video'], createdAt: now};
  ok(await write('trainerPushSubscriptions/' + tsubId, tsub, ownerA), 'trainer stores own device for client-activity push');
  ok(await read('trainerPushSubscriptions/' + tsubId, ownerA), 'trainer reads own device');
  denied(await read('trainerPushSubscriptions/' + tsubId, ownerB), 'foreign trainer cannot read device keys');
  denied(await read('trainerPushSubscriptions/' + tsubId, userA), 'client cannot read trainer device keys');
  denied(await write('trainerPushSubscriptions/' + run + '-tsub2', {...tsub, id: run + '-tsub2'}, ownerB), 'trainer cannot register device for another trainer');
  denied(await write('trainerPushSubscriptions/' + run + '-tsub3', {...tsub, id: run + '-tsub3', trainerId: userA.uid}, userA), 'client cannot register as trainer');
  denied(await write('trainerPushSubscriptions/' + run + '-tsub4', {...tsub, id: run + '-tsub4', endpoint: 'http://insecure.test'}, ownerA), 'insecure trainer endpoint rejected');
  denied(await write('trainerPushSubscriptions/' + run + '-tsub5', {...tsub, id: run + '-tsub5', kinds: ['sms']}, ownerA), 'unknown notification kind rejected');
  denied(await write('trainerPushSubscriptions/' + run + '-tsub6', {...tsub, id: run + '-tsub6', extra: 1}, ownerA), 'extra fields rejected');
  denied(await patch('trainerPushSubscriptions/' + tsubId, {kinds: ['workout']}, ownerA), 'device record cannot be edited in place');
  denied(await remove('trainerPushSubscriptions/' + tsubId, ownerB), 'foreign trainer cannot remove device');
  ok(await remove('trainerPushSubscriptions/' + tsubId, ownerA), 'trainer removes own device');

  const jobId = run + '-job';
  await seed('commsJobs/' + jobId, clientData({id: jobId, status: 'scheduled'}));
  ok(await read('commsJobs/' + jobId, ownerA), 'trainer reads job status');
  denied(await read('commsJobs/' + jobId, ownerB), 'foreign trainer cannot read jobs');
  denied(await read('commsJobs/' + jobId, userA), 'client cannot read job queue');
  denied(await patch('commsJobs/' + jobId, {status: 'delivered'}, ownerA), 'browser cannot fake delivery status');
  denied(await write('commsJobs/' + run + '-job2', clientData({id: run + '-job2', status: 'delivered'}), ownerA), 'browser cannot create jobs');

  // Stan serwera wiadomości: czyta trener i jego klienci, zapisuje tylko serwer (Admin SDK).
  await seed('commsStatus/' + trainerA, {id: trainerA, trainerId: trainerA, lastRunAt: now, live: false, channels: {push: {mode: 'simulation', missing: []}}});
  ok(await read('commsStatus/' + trainerA, ownerA), 'trainer reads messaging server status');
  ok(await read('commsStatus/' + trainerA, userA), 'own client reads messaging server status');
  denied(await read('commsStatus/' + trainerA, ownerB), 'foreign trainer cannot read server status');
  denied(await read('commsStatus/' + trainerA, userB), 'foreign client cannot read server status');
  denied(await read('commsStatus/' + trainerA, null), 'anonymous cannot read server status');
  denied(await patch('commsStatus/' + trainerA, {live: true}, ownerA), 'browser cannot fake live sending');
  denied(await write('commsStatus/' + trainerB, {id: trainerB, trainerId: trainerB, live: true}, ownerB), 'browser cannot create server status');
});

test('builder plan transactions read missing IDs without exposing existing foreign plans', async () => {
  const id = run + '-builder-assigned', p = 'plans/' + id;
  const libraryId = run + '-builder-library', libraryPath = 'plans/' + libraryId;
  const createdAt = new Date().toISOString();
  const data = clientData({id, clientName: clientA, name: 'Plan kreatora', method: 'FBW', duration: '8',
    progression: 'double', level: 'sredni', goal: 'masa', createdAt, currentWeek: 'w1',
    weekKeys: ['w1', 'w2'], phases: [{name: 'Pierwszy etap', weeks: 2}], source: 'builder',
    days: [{day: 'Poniedziałek', weekday: 1, rest: false, muscles: 'Całe ciało', sets: 3,
      exercises: [{name: 'Przysiad', sets: '3', reps: '8-10', kg: '40', w1: {s: '3', r: '8-10', kg: '40'}}]}]});
  const library = {...data, id: libraryId, clientId: '', clientName: '', name: 'Szablon w bibliotece'};
  // Mirror tx.set(ref, payload, {merge:true}), with no create precondition.
  const planWrite = (target, payload) => ({update: {name: fullName(target), fields: fields(payload)},
    updateMask: {fieldPaths: Object.keys(payload)}});
  async function planTransaction(user, readPaths, target, payload, label, rejection, missingPaths = []) {
    const started = await request(':beginTransaction', user, 'POST', {options: {readWrite: {}}});
    ok(started, label + ' begins transaction');
    const transaction = started.body.transaction;
    assert.ok(typeof transaction === 'string' && transaction.length, label + ' transaction token'); count++;
    let committed = false;
    try {
      if (readPaths.length) {
        const reads = await request(':batchGet', user, 'POST', {documents: readPaths.map(fullName), transaction});
        if (rejection === 'read') { denied(reads, label + ' unauthorized document read'); return; }
        ok(reads, label + ' reads required client and plan documents');
        assert.ok(Array.isArray(reads.body) && readPaths.every(docPath =>
          reads.body.some(row => missingPaths.includes(docPath)
            ? row.missing === fullName(docPath)
            : row.found && row.found.name === fullName(docPath))),
        label + ' expected existing and missing documents are distinguished'); count++;
      }
      const result = await request(':commit', user, 'POST', {transaction, writes: [planWrite(target, payload)]});
      ok(result, label + ' commits plan');
      committed = true;
    } finally {
      if (!committed) await request(':rollback', user, 'POST', {transaction}).catch(() => {});
    }
  }

  const missing = await read(p, ownerA);
  assert.equal(missing.status, 404, 'trainer missing plan GET is authorized and returns not-found: ' + JSON.stringify(missing.body)); count++;
  assert.equal((await read(p, ownerB)).status, 404, 'another trainer may also observe that the plan ID is absent'); count++;
  denied(await read(p, null), 'anonymous missing plan GET remains forbidden');
  denied(await read(p, userA), 'linked client does not inherit missing-plan permission');
  await planTransaction(ownerA, ['clients/' + clientA, p], p, data, 'assigned plan create', null, [p]);
  assert.deepEqual((await db.doc(p).get()).data(), data, 'assigned plan persists exactly after client and missing-plan reads'); count++;
  ok(await read(p, ownerA), 'trainer reads assigned plan after commit');
  ok(await read(p, userA), 'assigned client reads committed plan');

  assert.equal((await read(libraryPath, ownerA)).status, 404, 'trainer may observe that the library plan ID is absent'); count++;
  denied(await read(libraryPath, null), 'anonymous cannot inspect missing library plan');
  denied(await read(libraryPath, userA), 'linked client cannot inspect missing library plan');
  await planTransaction(ownerA, [libraryPath], libraryPath, library, 'library create after missing-plan read', null, [libraryPath]);
  assert.deepEqual((await db.doc(libraryPath).get()).data(), library, 'library plan persists after reading its missing target'); count++;
  ok(await read(libraryPath, ownerA), 'trainer reads its unassigned library plan');
  denied(await read(libraryPath, userA), 'linked client cannot read unassigned library plan');

  const edited = {...data, name: 'Plan po korekcie', updatedAt: new Date().toISOString()};
  await planTransaction(ownerA, ['clients/' + clientA, p], p, edited, 'existing plan edit');
  assert.deepEqual((await db.doc(p).get()).data(), edited, 'edit preserves identity, assignment, days, phases and week metadata'); count++;
  for (const [target, payload] of [[p, edited], [libraryPath, library]]) {
    denied(await read(target, ownerB), 'foreign trainer cannot read ' + target);
    denied(await write(target, {...payload, trainerId: trainerB}, ownerB), 'foreign trainer cannot claim ' + target);
    denied(await write(target, {...payload, name: 'Niedozwolona edycja'}, userA), 'client cannot edit ' + target);
    assert.deepEqual((await db.doc(target).get()).data(), payload, 'denied writes preserve ' + target); count++;
  }

  const foreignClientPath = 'plans/' + run + '-builder-foreign-client';
  const foreignClientCandidate = {...data, id: run + '-builder-foreign-client', clientId: clientB};
  await planTransaction(ownerA, ['clients/' + clientB, foreignClientPath], foreignClientPath, foreignClientCandidate,
    'assignment to foreign client', 'read');
  assert.equal((await db.doc(foreignClientPath).get()).exists, false, 'denied client read never creates a plan'); count++;

  const collisionId = run + '-builder-collision', collisionPath = 'plans/' + collisionId;
  const foreign = {...data, id: collisionId, trainerId: trainerB, clientId: clientB, clientName: clientB};
  await seed(collisionPath, foreign);
  denied(await read(collisionPath, ownerA), 'existing foreign plan collision is not readable');
  await planTransaction(ownerA, ['clients/' + clientA, collisionPath], collisionPath, {...data, id: collisionId},
    'create colliding with foreign plan', 'read');
  assert.deepEqual((await db.doc(collisionPath).get()).data(), foreign, 'colliding create never overwrites another trainer plan'); count++;
});


// Calendar refill uses the same REST transaction protocol as the browser SDK.
// These tests exercise actual rules/commit atomicity; the app separately validates
// calendar meaning and refuses to overwrite different records owned by the trainer.
function calendarId(trainerId, clientId, planId, dayIdx, date) {
  return 'calfill_' + encodeURIComponent(JSON.stringify([trainerId, clientId, planId, dayIdx, date]));
}
function calendarCandidate(planId, dayIdx, date, overrides = {}) {
  const id = calendarId(trainerA, clientA, planId, dayIdx, date);
  return clientData({id, source: 'planned', planId, dayIdx, date, time: '18:00',
    type: 'FBW', duration: 60, exercises: [], ...overrides});
}
function calendarWrite(data, requireNew = false) {
  return {update: {name: fullName('sessions/' + data.id), fields: fields(data)},
    ...(requireNew ? {currentDocument: {exists: false}} : {})};
}
async function calendarTransaction(user, readPaths, writes, label, rejection) {
  const started = await request(':beginTransaction', user, 'POST', {options: {readWrite: {}}});
  ok(started, label + ' begins');
  const transaction = started.body.transaction;
  assert.ok(typeof transaction === 'string' && transaction.length, label + ' transaction token'); count++;
  let committed = false;
  try {
    const reads = await request(':batchGet', user, 'POST', {documents: readPaths.map(fullName), transaction});
    if (rejection === 'read') { denied(reads, label + ' denied read'); return; }
    ok(reads, label + ' reads');
    assert.ok(Array.isArray(reads.body) && readPaths.every(p => reads.body.some(row =>
      row.missing === fullName(p) || (row.found && row.found.name === fullName(p)))),
    label + ' every requested existing/missing document returned'); count++;
    const result = await request(':commit', user, 'POST', {transaction, writes});
    if (rejection === 'write') { denied(result, label + ' denied write'); return; }
    if (rejection === 'collision') {
      assert.ok([400, 409].includes(result.status) &&
        ['ALREADY_EXISTS', 'FAILED_PRECONDITION'].includes(result.body.error && result.body.error.status),
      label + ' create-only collision rejected: ' + JSON.stringify(result)); count++;
      return;
    }
    ok(result, label + ' committed'); committed = true;
  } finally {
    if (!committed) await request(':rollback', user, 'POST', {transaction}).catch(() => {});
  }
}
test('calendar missing-session GET is trainer-only and does not widen list or create permissions', async () => {
  const data = calendarCandidate(run + '-calendar-missing', 0, '2026-10-05'), p = 'sessions/' + data.id;
  for (const user of [ownerA, ownerB]) {
    const result = await read(p, user);
    assert.equal(result.status, 404, 'trainer observes a missing calendar ID, never permission-denied: ' + JSON.stringify(result.body)); count++;
  }
  for (const user of [userA, sibling, userB, null]) {
    denied(await read(p, user), 'client/anonymous cannot inspect absent calendar ID');
  }
  denied(await query('sessions', ownerA), 'missing-ID exception grants no broad session list');
  denied(await write(p, data, userA), 'linked client still cannot create planned sessions');
  denied(await write(p, data, null), 'anonymous still cannot create planned sessions');
  assert.equal((await db.doc(p).get()).exists, false, 'denied writes leave the deterministic ID absent'); count++;
});
test('calendar transaction reads owned client, plan and missing IDs then atomically creates all terms', async () => {
  const planId = run + '-calendar-atomic-plan';
  await seed('plans/' + planId, clientData({id: planId, name: 'Plan FBW', days: []}));
  const candidates = ['2026-10-05', '2026-10-07', '2026-10-09'].map((date, i) => calendarCandidate(planId, i, date));
  const paths = candidates.map(item => 'sessions/' + item.id);
  await calendarTransaction(ownerA, ['clients/' + clientA, 'plans/' + planId, ...paths],
    candidates.map(item => calendarWrite(item)), 'calendar atomic create');
  for (const item of candidates) {
    const p = 'sessions/' + item.id;
    assert.deepEqual((await db.doc(p).get()).data(), item, 'each new calendar record is exact'); count++;
    ok(await read(p, ownerA), 'trainer reads confirmed term');
    ok(await read(p, userA), 'assigned client reads confirmed term');
    for (const user of [ownerB, userB, sibling, null]) denied(await read(p, user), 'existing term remains private');
  }
  ok(await query('sessions', ownerA, [['trainerId', 'EQUAL', trainerA], ['clientId', 'EQUAL', clientA]]),
    'refill preflight uses tenant-and-client-scoped session query');
});

test('calendar rules support an atomic twelve-week horizon with all 84 missing targets', async () => {
  const planId = run + '-calendar-max-horizon';
  await seed('plans/' + planId, clientData({id: planId, name: 'Twelve-week fixture', days: []}));
  const candidates = Array.from({length: 84}, (_, i) => {
    const date = new Date(Date.UTC(2026, 9, 5 + i)).toISOString().slice(0, 10);
    return calendarCandidate(planId, i % 7, date);
  });
  await calendarTransaction(ownerA, ['clients/' + clientA, 'plans/' + planId,
    ...candidates.map(item => 'sessions/' + item.id)], candidates.map(item => calendarWrite(item)),
    'full calendar horizon');
  const saved = await db.getAll(...candidates.map(item => db.doc('sessions/' + item.id)));
  assert.equal(saved.length, 84, 'whole requested horizon returned'); count++;
  assert.deepEqual(saved.map(snapshot => snapshot.data()), candidates, 'every horizon target persisted exactly'); count++;
});

test('foreign client, foreign plan and colliding foreign session abort calendar preflight without writes', async () => {
  const ownPlanId = run + '-calendar-owned-plan', foreignPlanId = run + '-calendar-foreign-plan';
  await seed('plans/' + ownPlanId, clientData({id: ownPlanId}));
  await seed('plans/' + foreignPlanId, {id: foreignPlanId, trainerId: trainerB, clientId: clientB});
  const next = calendarCandidate(ownPlanId, 0, '2026-10-12'), nextPath = 'sessions/' + next.id;
  const collision = calendarCandidate(ownPlanId, 1, '2026-10-14', {trainerId: trainerB, clientId: clientB});
  const collisionPath = 'sessions/' + collision.id;
  await seed(collisionPath, collision);
  for (const [label, blocked] of [['foreign client', 'clients/' + clientB], ['foreign plan', 'plans/' + foreignPlanId],
    ['foreign target collision', collisionPath]]) {
    await calendarTransaction(ownerA, ['clients/' + clientA, 'plans/' + ownPlanId, nextPath, blocked],
      [calendarWrite(next)], label, 'read');
    assert.equal((await db.doc(nextPath).get()).exists, false, label + ' creates no partial calendar entry'); count++;
  }
  denied(await read(collisionPath, ownerA), 'missing-session rule cannot expose an existing foreign collision');
  denied(await write(collisionPath, {...collision, trainerId: trainerA, clientId: clientA}, ownerA),
    'trainer cannot claim the foreign deterministic target');
  assert.deepEqual((await db.doc(collisionPath).get()).data(), collision, 'foreign collision is unchanged'); count++;
});
test('one denied write rolls back all new terms in the same calendar transaction', async () => {
  const planId = run + '-calendar-denied-batch-plan';
  await seed('plans/' + planId, clientData({id: planId}));
  const first = calendarCandidate(planId, 0, '2026-10-19'), second = calendarCandidate(planId, 1, '2026-10-21');
  const foreign = calendarCandidate(planId, 2, '2026-10-23', {trainerId: trainerB, clientId: clientB, note: 'Preserve'});
  const foreignPath = 'sessions/' + foreign.id;
  await seed(foreignPath, foreign);
  // Deliberately bypass the app's foreign-target read guard to test server atomicity itself.
  await calendarTransaction(ownerA, ['clients/' + clientA, 'plans/' + planId, 'sessions/' + first.id, 'sessions/' + second.id],
    [calendarWrite(first), calendarWrite(second), calendarWrite({...foreign, trainerId: trainerA, clientId: clientA})],
    'mixed owned creates and foreign update', 'write');
  for (const item of [first, second]) {
    assert.equal((await db.doc('sessions/' + item.id).get()).exists, false, 'valid earlier write is also rolled back'); count++;
  }
  assert.deepEqual((await db.doc(foreignPath).get()).data(), foreign, 'denied batch preserves foreign record'); count++;
});
test('a create-only collision preserves the existing term and atomically rejects other creates', async () => {
  const planId = run + '-calendar-collision-plan';
  await seed('plans/' + planId, clientData({id: planId}));
  const first = calendarCandidate(planId, 0, '2026-10-26');
  const collision = calendarCandidate(planId, 1, '2026-10-28', {time: '19:30', status: 'skipped', note: 'Preserve my change'});
  await seed('sessions/' + collision.id, collision);
  ok(await read('sessions/' + collision.id, ownerA), 'owner may inspect its existing collision');
  await calendarTransaction(ownerA, ['clients/' + clientA, 'plans/' + planId, 'sessions/' + first.id, 'sessions/' + collision.id],
    [calendarWrite(first, true), calendarWrite({...collision, time: '18:00'}, true)],
    'create-only target collision', 'collision');
  assert.equal((await db.doc('sessions/' + first.id).get()).exists, false, 'collision rejects the whole commit'); count++;
  assert.deepEqual((await db.doc('sessions/' + collision.id).get()).data(), collision, 'collision cannot overwrite the existing record'); count++;
});

test('trainer check-in transactions can read a missing ID without exposing existing foreign records', async () => {
  const id = run + '-trainer-checkin-transaction', p = 'checkins/' + id;
  const missing = await read(p, ownerA);
  assert.equal(missing.status, 404, 'trainer missing check-in read is authorized and returns not-found: ' + JSON.stringify(missing.body)); count++;
  const otherMissing = await read(p, ownerB);
  assert.equal(otherMissing.status, 404, 'another trainer may also observe that an ID is absent'); count++;
  denied(await read(p, null), 'anonymous missing check-in read remains denied');
  denied(await read(p, userA), 'linked client does not inherit trainer missing-document permission');
  const data = clientData({id, date: '2026-09-26', status: 'filled', score: 80,
    answers: {energy: 4, sleep: 4, stress: 2, nutrition: 4, workouts: 3, weight: '', notes: 'Wpis trenera'},
    filledBy: 'trainer', filledAt: new Date().toISOString(), createdAt: new Date().toISOString(), source: 'manual'});
  const started = await request(':beginTransaction', ownerA, 'POST', {options: {readWrite: {}}});
  ok(started, 'trainer begins check-in transaction');
  const transaction = started.body.transaction;
  assert.equal(typeof transaction, 'string', 'transaction token returned'); assert.ok(transaction.length); count++;
  let committed = false;
  try {
    const reads = await request(':batchGet', ownerA, 'POST', {
      documents: [fullName('clients/' + clientA), fullName(p)], transaction,
    });
    ok(reads, 'transaction reads owned client and missing check-in');
    assert.ok(Array.isArray(reads.body), 'batch read response contains per-document results'); count++;
    assert.ok(reads.body.some(row => row.found && row.found.name === fullName('clients/' + clientA)),
      'owned client was read in the same transaction'); count++;
    assert.ok(reads.body.some(row => row.missing === fullName(p)),
      'missing check-in is observable as missing rather than permission-denied'); count++;
    const result = await request(':commit', ownerA, 'POST', {transaction, writes: [
      {update: {name: fullName(p), fields: fields(data)}, currentDocument: {exists: false}},
    ]});
    ok(result, 'trainer atomically creates filled check-in after both reads');
    committed = true;
  } finally {
    if (!committed) await request(':rollback', ownerA, 'POST', {transaction}).catch(() => {});
  }
  assert.deepEqual((await db.doc(p).get()).data(), data, 'filled trainer check-in persisted exactly'); count++;
  ok(await read(p, ownerA), 'owner still reads created check-in');
  ok(await read(p, userA), 'linked client reads its trainer-filled check-in');
  denied(await read(p, ownerB), 'missing-document exception does not expose existing foreign trainer check-in');
  denied(await read(p, userB), 'other trainer client cannot read existing check-in');
  denied(await read(p, sibling), 'same trainer sibling cannot read existing check-in');
  denied(await read(p, null), 'anonymous cannot read existing check-in');
  denied(await write(p, {...data, trainerId: trainerB, clientId: clientB}, ownerB),
    'foreign trainer cannot claim a check-in after a successful missing read');
  assert.deepEqual((await db.doc(p).get()).data(), data, 'denied foreign write preserves original report'); count++;
});
test('public profile fields reject nested structures that could carry secret configuration', async () => {
  const p = 'trainerPublicProfiles/' + trainerA;
  const previous = (await db.doc(p).get()).data();
  denied(await patch(p, {profile: {...previous.profile, name: {apiKey: 'secret'}}}, ownerA), 'name must be text');
  denied(await patch(p, {paymentInstructions: {...previous.paymentInstructions, bank: {token: 'secret'}}}, ownerA), 'bank must be text');
  denied(await patch(p, {clientApp: {...previous.clientApp, visibleSections: {home: {apiKey: 'secret'}}}}, ownerA), 'visibility must be boolean');
  denied(await patch(p, {clientApp: {...previous.clientApp, visibleSections: {calendar: 'yes'}}}, ownerA), 'calendar visibility must be boolean');
  denied(await patch(p, {updatedAt: {token: 'secret'}}, ownerA), 'timestamp cannot hide a map');
});
test('client sessions are tied to assigned plans or homework', async () => {
  const planId = run + '-assigned-plan', sessionId = run + '-session';
  await seed('plans/' + planId, clientData({id: planId}));
  const data = clientData({id: sessionId, date: '2026-09-26', source: 'client', planId,
    duration: 30, exercises: [], volume: 0, feedback: 4, note: '', createdAt: new Date().toISOString()});
  denied(await read('sessions/' + sessionId, userA), 'missing private session preflight is denied');
  ok(await write('sessions/' + sessionId, data, userA), 'logged own plan session');
  const evilSessionId = sessionId + "-x');p('";
  denied(await write('sessions/' + evilSessionId, {...data, id: evilSessionId}, userA), 'client session id with quote and parenthesis');
  denied(await write('sessions/' + sessionId + '-foreign', {...data, id: sessionId + '-foreign', clientId: clientSibling}, userA), 'sibling session');
  denied(await write('sessions/' + sessionId + '-planned', {...data, id: sessionId + '-planned', source: 'planned'}, userA), 'client calendar scheduling');
  denied(await patch('sessions/' + sessionId, {source: 'live'}, userA), 'impersonated live source');
  const collisionId = sessionId + '-collision';
  const foreign = {...data, id: collisionId, trainerId: trainerB, clientId: clientB};
  await seed('sessions/' + collisionId, foreign);
  denied(await read('sessions/' + collisionId, userA), 'foreign collision preflight is denied');
  denied(await write('sessions/' + collisionId, {...data, id: collisionId}, userA), 'denied preflight never permits claiming an existing foreign ID');
  assert.deepEqual((await db.doc('sessions/' + collisionId).get()).data(), foreign); count++;
});
// W03: run the real app's merge/transaction adapter against the loopback emulator and authenticated client rules.
test('W03 client transaction preserves newer series and merges different sets', async () => {
  const vm=require('node:vm'),fs=require('node:fs');
  const source=fs.readFileSync(path.join(__dirname,'../../10-client-app.js'),'utf8');
  const first=source.indexOf('const CW_W03_FIELDS='),last=source.indexOf('async function cwPersist(cw,status)',first);
  assert.ok(first>0&&last>first);
  const context={console,cwCopy:v=>JSON.parse(JSON.stringify(v)),clientTenantError:code=>Object.assign(Error(code),{code}),requireClientTenantSession:()=>{},exerciseSetVolumeKg:es=>es.reduce((n,e)=>n+e.sets.filter(s=>s.done).reduce((a,s)=>a+Number(s.kg)*Number(s.reps),0),0)};
  context.window=context;vm.createContext(context);vm.runInContext(source.slice(first,last),context);
  function decode(v){if('nullValue'in v)return null;if('stringValue'in v)return v.stringValue;if('booleanValue'in v)return v.booleanValue;if('integerValue'in v)return Number(v.integerValue);if('doubleValue'in v)return Number(v.doubleValue);if('arrayValue'in v)return (v.arrayValue.values||[]).map(decode);if('mapValue'in v)return unpack(v.mapValue.fields||{});throw Error('Unsupported emulator value');}
  function unpack(f){return Object.fromEntries(Object.entries(f).map(([k,v])=>[k,decode(v)]));}
  const plan=run+'-w03-plan',id=run+'-w03-session',docPath='sessions/'+id;
  await seed('plans/'+plan,clientData({id:plan}));
  const set=(n,reps,kg=20)=>({setNo:n,kind:'work',kg:String(kg),reps:String(reps),rir:'',rirReported:false,confirmed:true});
  const base=clientData({id,source:'client',planId:plan,dayIdx:0,date:'2026-12-26',time:'10:00',type:'A',createdAt:'2026-12-26T09:00:00Z',startedAt:'2026-12-26T09:00:00Z',planSnapshot:{exercises:[]},status:'in_progress',duration:1,volume:200,confirmedSets:1,issues:[],feedback:0,difficulty:0,note:'',updatedAt:'2026-12-26T09:01:00Z',exercises:[{name:'Przysiad',sets:[set(1,10)],plannedSets:[set(1,10),set(2,10)]},{name:'Wiosłowanie',sets:[],plannedSets:[set(1,10,18)]}]});
  denied(await read(docPath,userA),'W03: initial missing read still denied');
  ok(await write(docPath,base,userA),'W03: initial own create with existing rules');
  const copy=v=>JSON.parse(JSON.stringify(v));let actor=userA;
  context._db={fixture:'actual-loopback-emulator'};context._doc=(_db,col,i)=>col+'/'+i;
  context._runTransaction=async(_db,fn)=>{
    const begin=await request(':beginTransaction',actor,'POST',{options:{readWrite:{}}});ok(begin,'W03 transaction begins');const transaction=begin.body.transaction;let committed=false;const writes=[];
    try{
      const tx={get:async p=>{const r=await request(':batchGet',actor,'POST',{documents:[fullName(p)],transaction});if(r.status===403)throw Object.assign(Error('permission denied'),{code:'permission-denied'});ok(r,'W03 transaction read');const found=r.body.find(row=>row.found)?.found;return {exists:()=>!!found,data:()=>unpack(found.fields||{})};},set:(p,o)=>{writes.push({update:{name:fullName(p),fields:fields(o)},updateMask:{fieldPaths:Object.keys(o)}});return tx;}};
      const result=await fn(tx);if(writes.length){const commit=await request(':commit',actor,'POST',{transaction,writes});ok(commit,'W03 transaction commit');committed=true;}return result;
    }finally{if(!committed)await request(':rollback',actor,'POST',{transaction}).catch(()=>{});}
  };
  const remote=copy(base);remote.exercises[0].sets.push(set(2,8));remote.confirmedSets=2;remote.volume=360;
  await context.cwW03Write({_w03Base:base},remote,{});
  const conflicting=copy(base);conflicting.exercises[0].sets.push(set(2,9));conflicting.confirmedSets=2;conflicting.volume=380;
  await assert.rejects(context.cwW03Write({_w03Base:base},conflicting,{}),e=>e.code==='client-workout-conflict');count++;
  assert.equal((await db.doc(docPath).get()).data().exercises[0].sets[1].reps,'8');count++;
  assert.equal(conflicting.exercises[0].sets[1].reps,'9');count++;
  const stale=await context.cwW03Write({_w03Base:base},copy(base),{});assert.equal(stale.confirmedSets,2);count++;
  const independent=copy(base);independent.exercises[1].sets.push(set(1,7,18));independent.confirmedSets=2;independent.volume=326;
  const merged=await context.cwW03Write({_w03Base:base},independent,{});assert.equal(merged.confirmedSets,3);count++;
  const actual=(await db.doc(docPath).get()).data();assert.equal(actual.exercises[0].sets[1].reps,'8');assert.equal(actual.exercises[1].sets[0].reps,'7');assert.equal(actual.confirmedSets,3);count+=3;
  actor=sibling;await assert.rejects(context.cwW03Write({_w03Base:base},independent,{}),e=>e.code==='permission-denied');count++;
  assert.deepEqual((await db.doc(docPath).get()).data(),actual);count++;
});
test('homework continuation is bounded and cannot replay under another ID', async () => {
  const parentId = run + '-parent', nextId = parentId + '_next';
  const parent = clientData({id: parentId, kind: 'homework', status: 'done', repeatLeft: 3,
    odWorkoutId: 'workout-1', title: 'Mobilność', desc: '', repeatWeekdays: [1], due: '2026-09-21'});
  await seed('tasks/' + parentId, parent);
  const next = {...parent, id: nextId, status: 'open', parentTaskId: parentId, repeatLeft: 2,
    repeatWeeks: 2, cat: 'trening', priority: 'medium', due: '2026-09-28', createdAt: new Date().toISOString()};
  ok(await write('tasks/' + nextId, next, userA), 'authorized continuation');
  denied(await write('tasks/' + nextId + '-replay', {...next, id: nextId + '-replay'}, userA), 'different ID duplicate');
  denied(await patch('tasks/' + nextId, {repeatLeft: 100}, userA), 'increase assigned recurrence');
});

test('client sala completion validates its planned parent and never changes packages', async () => {
  const parentId = run + '-sala-planned', id = 'sala_' + parentId;
  const parent = clientData({id: parentId, source: 'planned', date: '2026-09-26', time: '18:00',
    type: 'Trening personalny', planId: run + '-assigned-plan', dayIdx: 0});
  await seed('sessions/' + parentId, parent);
  const packageId = run + '-sala-package';
  const packageData = clientData({id: packageId, used: 2, total: 12, status: 'paid'});
  await seed('packages/' + packageId, packageData);
  const data = clientData({id, date: parent.date, time: parent.time, type: parent.type,
    duration: 60, exercises: [{name: 'Przysiad', sets: []}], source: 'sala', plannedSessionId: parentId,
    planId: parent.planId, dayIdx: parent.dayIdx, feedback: 4, note: 'Oznaczone z kalendarza (trening na sali)',
    createdAt: new Date().toISOString()});
  denied(await write('sessions/' + id, {...data, pkgTick: true}, userA), 'client may not claim a package debit');
  denied(await write('sessions/' + id, {...data, date: '2026-09-27'}, userA), 'different date from scheduled session');
  denied(await write('sessions/' + id, {...data, planId: 'foreign-plan'}, userA), 'different plan from scheduled session');
  denied(await write('sessions/' + id + '-duplicate', {...data, id: id + '-duplicate'}, userA), 'noncanonical sala ID');
  const foreignParentId = parentId + '-foreign';
  await seed('sessions/' + foreignParentId, {...parent, id: foreignParentId, clientId: clientSibling});
  const foreignId = 'sala_' + foreignParentId;
  denied(await write('sessions/' + foreignId, {...data, id: foreignId, plannedSessionId: foreignParentId}, userA), 'foreign planned parent');
  ok(await write('sessions/' + id, data, userA), 'actual client sala record');
  ok(await patch('sessions/' + id, {feedback: 5, duration: 45, note: 'Aktualizacja', updatedAt: new Date().toISOString()}, userA), 'update sala feedback');
  denied(await patch('sessions/' + id, {plannedSessionId: foreignParentId}, userA), 'rebind sala parent');
  denied(await patch('sessions/' + id, {feedback: 6}, userA), 'out of range sala feedback');
  denied(await patch('sessions/' + id, {pkgTick: true}, userA), 'update cannot add package debit');
  denied(await patch('packages/' + packageId, {used: 3}, userA), 'client cannot debit package');
  assert.deepEqual((await db.doc('packages/' + packageId).get()).data(), packageData); count++;
});
test('forum queries honor public groups and actual private membership', async () => {
  const publicId = run + '-public-group', memberId = run + '-member-group', hiddenId = run + '-hidden-group';
  for (const [id, privacy, memberIds] of [[publicId, 'public', []], [memberId, 'private', [clientA]], [hiddenId, 'private', [clientSibling]]]) {
    await seed('forumGroups/' + id, {id, trainerId: trainerA, privacy, memberIds});
  }
  ok(await query('forumGroups', userA, [['trainerId', 'EQUAL', trainerA], ['privacy', 'EQUAL', 'public']]), 'public forum groups query');
  ok(await query('forumGroups', userA, [['trainerId', 'EQUAL', trainerA], ['privacy', 'EQUAL', 'private'], ['memberIds', 'ARRAY_CONTAINS', clientA]]), 'member forum groups query');
  ok(await read('forumGroups/' + memberId, userA), 'member can read own private group');
  denied(await query('forumGroups', userA, [['trainerId', 'EQUAL', trainerA], ['privacy', 'EQUAL', 'private'], ['memberIds', 'ARRAY_CONTAINS', clientSibling]]), 'cannot query private groups for another client');
  const malformedId = run + '-malformed-group';
  await seed('forumGroups/' + malformedId, {id: malformedId, trainerId: trainerA, privacy: 'private', memberIds: {[clientA]: true}});
  denied(await read('forumGroups/' + malformedId, userA), 'a map key cannot impersonate an array membership');
  denied(await query('forumGroups', userA, [['trainerId', 'EQUAL', trainerA]]), 'all trainer forum groups');
  denied(await read('forumGroups/' + hiddenId, userA), 'hidden private group');
  const publicPost = run + '-public-post', hiddenPost = run + '-hidden-post';
  for (const [id, groupId] of [[publicPost, publicId], [hiddenPost, hiddenId]]) {
    await seed('forumPosts/' + id, {id, trainerId: trainerA, groupId, authorRole: 'trener',
      title: 'Post', body: 'Treść', reactedBy: {}, reactions: {}, likes: 0, views: 0, comments: 0});
  }
  ok(await query('forumPosts', userA, [['trainerId', 'EQUAL', trainerA], ['groupId', 'EQUAL', publicId]]), 'visible group posts');
  denied(await read('forumPosts/' + hiddenPost, userA), 'private post');
  denied(await query('forumPosts', userA, [['trainerId', 'EQUAL', trainerA]]), 'all trainer posts');
  denied(await patch('forumPosts/' + publicPost, {authorRole: 'klient', clientId: clientA}, userA), 'take over trainer post');
  denied(await patch('forumPosts/' + publicPost, {reactedBy: {[sibling.uid]: 'fire'}}, userA), 'forge sibling reaction');
  ok(await patch('forumPosts/' + publicPost, {reactedBy: {[userA.uid]: 'fire'}, reactions: {fire: 1}, likes: 1}, userA), 'own reaction');
  // Id wpisu wybiera klient: apostrof albo nawias w id mógłby zamknąć literał JS w widoku trenera.
  const clientPost = id => clientData({id, groupId: publicId, title: 'Wpis', body: 'Treść', type: 'post', authorName: 'Klient',
    authorRole: 'klient', pinned: false, date: '2026-11-17', createdAt: new Date().toISOString(),
    likes: 0, views: 0, comments: 0, reactions: {}, reactedBy: {}});
  const safePostId = run + '-client-post';
  ok(await write('forumPosts/' + safePostId, clientPost(safePostId), userA), 'client post with a safe id');
  const evilPostId = run + "-x');window.pwned=1;('";
  denied(await write('forumPosts/' + evilPostId, clientPost(evilPostId), userA), 'client post id with quote and parenthesis');
  const spacedPostId = run + ' spaced';
  denied(await write('forumPosts/' + spacedPostId, clientPost(spacedPostId), userA), 'client post id with a space');
  const commentId = run + '-comment';
  const comment = clientData({id: commentId, postId: publicPost, authorRole: 'klient', authorName: 'Klient',
    body: 'Komentarz', date: '2026-09-26', createdAt: new Date().toISOString(), likes: 0});
  ok(await write('forumComments/' + commentId, comment, userA), 'comment in accessible group');
  ok(await query('forumComments', userA, [['trainerId', 'EQUAL', trainerA], ['postId', 'EQUAL', publicPost]]), 'visible post comments');
  denied(await write('forumComments/' + commentId + '-hidden', {...comment, id: commentId + '-hidden', postId: hiddenPost}, userA), 'comment on hidden group');
  denied(await remove('forumComments/' + commentId, sibling), 'delete sibling comment');
  ok(await remove('forumComments/' + commentId, userA), 'delete own comment');
  const evilCommentId = run + "-c');x('";
  denied(await write('forumComments/' + evilCommentId, {...comment, id: evilCommentId}, userA), 'comment id with quote and parenthesis');
});
test('admin-granted trainer role enables a client account without self-escalation', async () => {
  const ownId = run + '-dual-role-owned';
  const ownPath = 'settings/' + ownId;
  const ownData = {id: ownId, trainerId: userA.uid, name: 'Dual role trainer'};

  // A client cannot grant itself the role or access trainer-owned data before
  // an administrator provisions trainerRoles/{uid}.
  denied(await write('trainerRoles/' + userA.uid,
    {uid: userA.uid, role: 'trainer', enabled: true}, userA), 'client cannot create trainer role');
  denied(await write(ownPath, ownData, userA), 'client without grant cannot create trainer data');
  denied(await read(ownPath, userA), 'client without grant cannot read trainer data');

  // Emulator admin seeding models the trusted Firebase Admin/Console grant.
  await seed('trainerRoles/' + userA.uid, {uid: userA.uid, role: 'trainer', enabled: true});
  ok(await write(ownPath, ownData, userA), 'granted client can create its own trainer data');
  ok(await read(ownPath, userA), 'granted client can read its own trainer data');
  ok(await query('settings', userA, [['trainerId', 'EQUAL', userA.uid]]), 'granted client can query its own trainer data');
  denied(await read(ownPath, userB), 'trainer role does not expose another account data');
  ok(await read('trainerRoles/' + userA.uid, userA), 'account can get only its own role grant');
  denied(await read('trainerRoles/' + userA.uid, userB), 'role grant of another account is not readable');
  denied(await query('trainerRoles', userA), 'role grants cannot be listed');
  denied(await write('trainerRoles/' + userA.uid,
    {uid: userA.uid, role: 'trainer', enabled: false}, userA), 'role grant cannot be changed through app');

  // The dual-role account retains only its existing client relationship.
  ok(await read('clients/' + clientA, userA), 'dual-role account retains its own client profile');
  denied(await read('clients/' + clientSibling, userA), 'dual-role account cannot read a sibling client profile');
});

test('client notifications accept only known type/action and short title/body', async () => {
  const base = id => clientData({id, type: 'system', title: 'Klient w aplikacji', body: 'Anna założyła konto',
    action: 'clients', read: false, time: 'teraz', createdAt: new Date().toISOString()});
  const id = run + '-notif';
  ok(await write('notifications/' + id, base(id), userA), 'client creates a well-formed notification');
  const noAction = run + '-notif-noaction';
  ok(await write('notifications/' + noAction, {...base(noAction), action: null}, userA), 'notification without action');
  const bad = [
    ['type', {type: 'script'}, 'unknown notification type'],
    ['action', {action: 'settings'}, 'unknown notification action'],
    ['action-js', {action: 'javascript:alert(1)'}, 'script-like action'],
    ['title', {title: 'x'.repeat(121)}, 'title over 120 chars'],
    ['body', {body: 'x'.repeat(501)}, 'body over 500 chars'],
    ['time', {time: 'x'.repeat(41)}, 'time over 40 chars'],
    ['read', {read: true}, 'pre-read notification'],
    ['extra', {html: '<img src=x onerror=alert(1)>'}, 'unknown notification field'],
  ];
  for (const [suffix, change, label] of bad) {
    const badId = run + '-notif-' + suffix;
    denied(await write('notifications/' + badId, {...base(badId), ...change}, userA), label);
  }
  const edge = run + '-notif-edge';
  ok(await write('notifications/' + edge, {...base(edge), title: 'x'.repeat(120), body: 'y'.repeat(500)}, userA),
    'title 120 and body 500 chars are accepted');
  const foreign = run + '-notif-foreign';
  denied(await write('notifications/' + foreign, {...base(foreign), trainerId: trainerB}, userA), 'notification for another trainer');
  denied(await read('notifications/' + id, userA), 'client cannot read trainer notifications');
});

test('recovery: services visible to own clients, atomic booking, no double booking, cancel window, contraindications, DOMS', async () => {
  const svc = run + '-svc-led', svcB = run + '-svc-b';
  await seed('recoveryServices/' + svc, {id: svc, trainerId: trainerA, name: 'Światło czerwone', minutes: 20, devices: 1, cancelHours: 12, active: true});
  await seed('recoveryServices/' + svcB, {id: svcB, trainerId: trainerB, name: 'Inny', minutes: 20, devices: 1, cancelHours: 12, active: true});
  ok(await read('recoveryServices/' + svc, userA), 'client reads own trainer services');
  denied(await read('recoveryServices/' + svcB, userA), 'client cannot read other trainer services');
  const at = new Date(Date.now() + 3 * 24 * 3600e3); at.setUTCMinutes(0, 0, 0);
  const day = at.toISOString().slice(0, 10), start = at.toISOString().slice(0, 16);
  const id = trainerA + '_' + svc + '-0_' + start.replace(/[-:T]/g, '');
  const slot = (extra = {}) => ({id, trainerId: trainerA, serviceId: svc, device: 0, day, start, startTs: at, ...extra});
  const booking = (clientId, extra = {}) => ({id, trainerId: trainerA, clientId, serviceId: svc, serviceName: 'Światło czerwone', start, startTs: at, minutes: 20, status: 'booked', flags: [], createdAt: new Date().toISOString(), ...extra});
  const commit = (user, writes) => request(':commit', user, 'POST', {writes});
  const put = (p, data) => ({update: {name: fullName(p), fields: fields(data)}});
  const del = p => ({delete: fullName(p)});
  denied(await write('recoveryBookings/' + id, booking(clientA), userA), 'booking without slot is rejected');
  denied(await write('recoverySlots/' + id, slot(), userA), 'slot without booking is rejected');
  denied(await commit(userA, [put('recoverySlots/' + id, slot()), put('recoveryBookings/' + id, booking(clientA, {flags: ['Ciąża']}))]), 'contraindication must go to trainer review (pending)');
  ok(await commit(userA, [put('recoverySlots/' + id, slot()), put('recoveryBookings/' + id, booking(clientA))]), 'client books a free slot atomically');
  denied(await commit(sibling, [put('recoverySlots/' + id, slot()), put('recoveryBookings/' + id, booking(clientSibling))]), 'second client cannot take the same device at the same time');
  ok(await read('recoverySlots/' + id, sibling), 'other client of the trainer sees the slot is taken');
  denied(await read('recoveryBookings/' + id, sibling), 'other client cannot read the booking details');
  ok(await read('recoveryBookings/' + id, ownerA), 'trainer reads the booking');
  denied(await read('recoverySlots/' + id, userB), 'another trainer client cannot read slots');
  denied(await commit(sibling, [del('recoveryBookings/' + id), del('recoverySlots/' + id)]), 'other client cannot cancel someone else booking');
  ok(await commit(userA, [del('recoveryBookings/' + id), del('recoverySlots/' + id)]), 'client cancels before the deadline');
  ok(await commit(sibling, [put('recoverySlots/' + id, slot()), put('recoveryBookings/' + id, booking(clientSibling, {status: 'pending', flags: ['Zakrzepica']}))]), 'freed slot can be booked; contraindication goes as pending');
  denied(await patch('recoveryBookings/' + id, {status: 'booked'}, sibling), 'client cannot approve own pending booking');
  ok(await patch('recoveryBookings/' + id, {status: 'booked'}, ownerA), 'trainer approves pending booking');
  const soon = new Date(Date.now() + 2 * 3600e3); soon.setUTCMinutes(0, 0, 0); soon.setUTCHours(soon.getUTCHours() + 1);
  const s2 = soon.toISOString().slice(0, 16), id2 = trainerA + '_' + svc + '-0_' + s2.replace(/[-:T]/g, '');
  await seed('recoverySlots/' + id2, {id: id2, trainerId: trainerA, serviceId: svc, device: 0, day: s2.slice(0, 10), start: s2, startTs: soon});
  await seed('recoveryBookings/' + id2, {id: id2, trainerId: trainerA, clientId: clientA, serviceId: svc, serviceName: 'x', start: s2, startTs: soon, minutes: 20, status: 'booked', flags: [], createdAt: 'x'});
  denied(await commit(userA, [del('recoveryBookings/' + id2), del('recoverySlots/' + id2)]), 'cancel after the deadline (12 h) is rejected');
  const past = new Date(Date.now() - 3600e3), idp = trainerA + '_' + svc + '-0_past';
  denied(await commit(userA, [put('recoverySlots/' + idp, slot({id: idp, startTs: past})), put('recoveryBookings/' + idp, booking(clientA, {id: idp, startTs: past}))]), 'no booking in the past');
  const domsId = 'doms_' + clientA + '_' + day;
  ok(await write('recoveryDoms/' + domsId, {id: domsId, trainerId: trainerA, clientId: clientA, date: day, value: 6, createdAt: 'x'}, userA), 'client rates DOMS 0-10');
  denied(await write('recoveryDoms/' + domsId, {id: domsId, trainerId: trainerA, clientId: clientA, date: day, value: 11, createdAt: 'x'}, userA), 'DOMS above 10 rejected');
  denied(await read('recoveryDoms/' + domsId, sibling), 'other client cannot read DOMS');
  ok(await read('recoveryDoms/' + domsId, ownerA), 'trainer reads DOMS');
});

test('progress decisions: only the owning trainer reads and writes, clients have no access', async () => {
  const id = 'pd_' + clientA + '_' + run;
  const doc = {id, trainerId: trainerA, clientId: clientA, planId: 'p1', exercise: 'Przysiad', decision: 'rejected', note: 'technika', createdAt: new Date().toISOString()};
  ok(await write('progressDecisions/' + id, doc, ownerA), 'trainer saves a decision');
  ok(await read('progressDecisions/' + id, ownerA), 'trainer reads own decision');
  ok(await write('progressDecisions/' + id, {...doc, restored: true}, ownerA), 'trainer marks a decision as restored');
  denied(await read('progressDecisions/' + id, userA), 'client cannot read trainer decisions about them');
  denied(await read('progressDecisions/' + id, sibling), 'other client cannot read decisions');
  denied(await read('progressDecisions/' + id, userB), 'client of another trainer cannot read decisions');
  denied(await read('progressDecisions/' + id, ownerB), 'another trainer cannot read decisions');
  denied(await write('progressDecisions/' + id + 'c', {...doc, id: id + 'c'}, userA), 'client cannot create a decision');
  denied(await write('progressDecisions/' + id + 'x', {...doc, id: id + 'x', trainerId: trainerB}, ownerA), 'trainer cannot write a decision as another trainer');
});

test('vision notes: trainer writes, own client reads; meal logs: client writes own day only', async () => {
  const vn = 'vn_' + run + '_v_1.mp4';
  const note = {id: vn, trainerId: trainerA, clientId: clientA, file: run + '_v_1.mp4', exercise: 'Przysiad', notes: [{t: 4.2, text: 'Kolana na zewnątrz', shapes: [{k: 'arrow', p: [0.1, 0.2, 0.3, 0.4]}]}], updatedAt: new Date().toISOString()};
  ok(await write('videoNotes/' + vn, note, ownerA), 'trainer saves notes for own client video');
  ok(await read('videoNotes/' + vn, userA), 'client reads notes on own video');
  denied(await read('videoNotes/' + vn, sibling), 'other client of the trainer cannot read the notes');
  denied(await read('videoNotes/' + vn, userB), 'client of another trainer cannot read the notes');
  denied(await write('videoNotes/' + vn, {...note, notes: []}, userA), 'client cannot change trainer notes');
  denied(await write('videoNotes/' + vn + 'x', {...note, id: vn + 'x', trainerId: trainerB}, ownerA), 'trainer cannot write notes as another trainer');
  const date = '2026-12-05', id = 'ml_' + clientA + '_' + date;
  const ml = (extra = {}) => ({id, trainerId: trainerA, clientId: clientA, date, eaten: ['Śniadanie'], swapped: [], skipped: [], total: 4, updatedAt: new Date().toISOString(), ...extra});
  ok(await write('mealLogs/' + id, ml(), userA), 'client saves own meal log');
  ok(await write('mealLogs/' + id, ml({eaten: ['Śniadanie', 'Obiad'], swapped: ['Kolacja']}), userA), 'client updates own meal log');
  ok(await read('mealLogs/' + id, userA), 'client reads own meal log');
  ok(await read('mealLogs/' + id, ownerA), 'trainer reads client meal log');
  ok(await query('mealLogs', ownerA, [['trainerId', 'EQUAL', trainerA], ['clientId', 'EQUAL', clientA]]), 'trainer lists client meal logs');
  ok(await query('mealLogs', userA, [['trainerId', 'EQUAL', trainerA], ['clientId', 'EQUAL', clientA], ['date', 'EQUAL', date]]), 'client queries own day');
  denied(await read('mealLogs/' + id, sibling), 'other client cannot read the meal log');
  denied(await write('mealLogs/' + id, ml({kcal: 2000}), userA), 'extra fields rejected');
  denied(await write('mealLogs/' + id, ml({total: 40}), userA), 'total capped at 12');
  denied(await write('mealLogs/' + id, ml({eaten: Array.from({length: 13}, (_, i) => 'p' + i)}), userA), 'list capped at 12');
  denied(await write('mealLogs/ml_' + clientA + '_2026-12-06', ml(), userA), 'id must match client and date');
  denied(await write('mealLogs/ml_' + clientSibling + '_' + date, ml({id: 'ml_' + clientSibling + '_' + date, clientId: clientSibling}), userA), 'client cannot write another client log');
});
(async () => {
  let failed = 0, executed = 0;
  try {
    await setup();
    for (const {name, fn} of tests) {
      if(process.env.W03_ONLY==='1'&&!name.startsWith('W03 '))continue;
      executed++;
      try { await fn(); console.log('PASS ' + name); }
      catch (error) { failed++; console.error('FAIL ' + name + '\n' + error.stack); }
    }
    console.log(count + ' rule assertions across ' + executed + ' scenarios; failures: ' + failed);
    if (failed) process.exitCode = 1;
  } finally {
    await db.terminate();
    await deleteApp(app);
  }
})().catch(error => { console.error(error.stack); process.exitCode = 1; });
