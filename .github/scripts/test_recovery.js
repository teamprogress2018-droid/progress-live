#!/usr/bin/env node
'use strict';
/** Progress Recovery (recovery.js) — czyste funkcje w vm: siatka terminów, zajęte urządzenia, odwołanie, flagi. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
let failed = 0;
function ok(name, cond, extra) { if (!cond) { console.error('FAIL ' + name + (extra ? ' — ' + extra : '')); failed++; } else console.log('OK   ' + name); }

const src = fs.readFileSync(path.join(__dirname, '../../recovery.js'), 'utf8');
const ctx = { console, document: { addEventListener() {}, querySelectorAll: () => [], getElementById: () => null }, CS_ICONS: {} };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(src, ctx);

const svc = ctx.rcSvcNorm({ id: 'rcs_t_red', minutes: 20, devices: 1, open: '08:00', close: '21:00', cancelHours: 12 });
const morning = new Date('2026-12-10T06:00:00');
const all = ctx.rcFreeSlots(svc, '2026-12-10', morning, new Set(), 't');
ok('siatka co 20 min od 08:00 do 20:40', all.length === 39 && all[0].start === '08:00' && all[all.length - 1].start === '20:40', all.length + ' ' + (all[all.length - 1] || {}).start);
ok('id terminu: trener_zabieg-urządzenie_data', all[0].id === 't_rcs_t_red-0_202612100800', all[0].id);
ok('id zgodne z rcSlotId', all[0].id === ctx.rcSlotId('t', 'rcs_t_red', 0, '2026-12-10T08:00'));

const lymph = ctx.rcSvcNorm({ id: 'rcs_t_lymph', minutes: 30, devices: 1 });
const l = ctx.rcFreeSlots(lymph, '2026-12-10', morning, new Set(), 't');
ok('presoterapia 30 min: ostatni termin 20:30, domyślne 08:00–21:00', l.length === 26 && l[l.length - 1].start === '20:30', String(l.length));

const noon = new Date('2026-12-10T12:05:00');
const after = ctx.rcFreeSlots(svc, '2026-12-10', noon, new Set(), 't');
ok('bez terminów z przeszłości i bliższych niż 15 min', after[0].start === '12:40', after[0].start);

const taken = new Set([ctx.rcSlotId('t', 'rcs_t_red', 0, '2026-12-10T08:20')]);
const t1 = ctx.rcFreeSlots(svc, '2026-12-10', morning, taken, 't');
ok('zajęty termin znika przy 1 urządzeniu', !t1.some((x) => x.start === '08:20') && t1.length === 38);
const two = ctx.rcSvcNorm({ ...svc, devices: 2 });
const t2 = ctx.rcFreeSlots(two, '2026-12-10', morning, taken, 't');
const s820 = t2.find((x) => x.start === '08:20');
ok('przy 2 urządzeniach termin zostaje na drugim', s820 && s820.device === 1 && s820.id.endsWith('-1_202612100820'), JSON.stringify(s820));

const b = { start: '2026-12-10T18:00', startTs: { toDate: () => new Date('2026-12-10T18:00:00') } };
ok('odwołanie możliwe 12 h przed', ctx.rcCanCancel(b, svc, new Date('2026-12-10T05:59:00')));
ok('odwołanie zablokowane po terminie', !ctx.rcCanCancel(b, svc, new Date('2026-12-10T06:01:00')));
ok('termin odwołania z ustawienia zabiegu', ctx.rcCancelDeadline(b, { cancelHours: 2 }).getHours() === 16);

ok('bez zaznaczeń: brak flag', ctx.rcBookingFlags([], true).length === 0);
ok('ze zgodą: nazwy przeciwwskazań', JSON.stringify(ctx.rcBookingFlags(['Ciąża'], true)) === '["Ciąża"]');
ok('bez zgody na dane o zdrowiu: tylko ogólna flaga', ctx.rcBookingFlags(['Ciąża', 'Zakrzepica lub jej podejrzenie'], false).length === 1 && !/Ciąża/.test(ctx.rcBookingFlags(['Ciąża'], false)[0]));

const n = ctx.rcSvcNorm({ minutes: 999, devices: 0, open: '25:00', cancelHours: -1, contra: ['  a ', '', 'b'] });
ok('normalizacja: złe wartości → domyślne', n.minutes === 30 && n.devices === 1 && n.open === '08:00' && n.cancelHours === 12 && n.contra.length === 2 && n.contra[0] === 'a');
ok('domyślne zabiegi: światło czerwone 20 min i presoterapia 30 min z przeciwwskazaniami',
  ctx.RC_DEFAULTS.length === 2 && ctx.RC_DEFAULTS[0].minutes === 20 && ctx.RC_DEFAULTS[1].minutes === 30
  && ctx.RC_DEFAULTS.every((x) => x.contra.length >= 5 && x.devices === 1));
ok('etykiety dni', ctx.rcDayLabel('2026-12-10', morning) === 'Dziś' && ctx.rcDayLabel('2026-12-11', morning) === 'Jutro' && /^pt\. 11\.12$|^sob\. 12\.12$/.test(ctx.rcDayLabel('2026-12-12', morning)), ctx.rcDayLabel('2026-12-12', morning));

if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('All recovery tests passed');
