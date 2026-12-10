#!/usr/bin/env node
'use strict';
/** Program „Silna od Podstaw” (dp31): 12 tygodni, 3 dni A–B–A, etapy Fundament/Progres/Transformacja, deload 4 i 8.
 *  Po przypisaniu klientce każdy tydzień planu niesie serie i powtórzenia z programu dla KAŻDEGO ćwiczenia
 *  (ćwiczenia na tych samych pozycjach co w tygodniu 1 — inaczej plan dostałby domyślne 3 serie). */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const six = fs.readFileSync(path.join(__dirname, '../..', '06-inbox-exercises-ai-programs.js'), 'utf8');
let failed = 0;
function ok(n, c, x) { if (!c) { console.error('FAIL ' + n + (x ? ' — ' + x : '')); failed++; } else console.log('OK   ' + n); }
const sl = (a, b) => { const i = six.indexOf(a); return six.slice(i, six.indexOf(b, i + 1)); };
const ctx = { window: {}, console };
vm.createContext(ctx);
vm.runInContext(sl('const PROG_EX_ALIASES', 'window.parseProgramDayExercises'), ctx);
vm.runInContext('function sessionIsRestFocus(){return false;}function expandSessionFromDayFocus(f){return [];}', ctx);
vm.runInContext(sl('function planDaysFromProgram', 'window.planDaysFromProgram=planDaysFromProgram;'), ctx);
vm.runInContext(sl('function programWeekAt', 'window.programWeekAt=programWeekAt;'), ctx);
vm.runInContext(sl('const DEMO_PROGRAMS=[', 'function allPrograms') + ';this.D=DEMO_PROGRAMS;', ctx);
const p = ctx.D.find((x) => x.id === 'dp31');
ok('program istnieje', !!p && /Silna od Podstaw/.test(p.name));
ok('12 tygodni, 3 dni, początkujący', p.duration === 12 && p.daysPerWeek === 3 && p.level === 'poczatkujacy' && p.weeks.length === 12);
ok('etapy', p.weeks.slice(0, 4).every((w) => /^Fundament/.test(w.label)) && p.weeks.slice(4, 8).every((w) => /^Progres/.test(w.label)) && p.weeks.slice(8).every((w) => /^Transformacja/.test(w.label)));
ok('deload w tyg. 4 i 8', p.weeks.filter((w) => /deload/i.test(w.label)).map((w) => w.nr).join(',') === '4,8');
const days = ctx.planDaysFromProgram(p, 0);
ok('tydzień 1: 3 dni po 5 ćwiczeń', days.length === 3 && days.every((d) => d.exercises.length === 5 && !d.autoEx));
const meta = ctx.programPlanWeekMeta(p, days);
ok('plan ma 12 tygodni z fazami', meta.weekKeys.length === 12 && /Fundament/.test(meta.phases.w1) && /Progres/.test(meta.phases.w5) && /Transformacja/.test(meta.phases.w12));
let miss = [];
p.weeks.forEach((w, i) => {
  const wk = 'w' + (i + 1);
  w.days.forEach((wd, j) => {
    const listed = ctx.parseProgramDayExercises(wd.name);
    days[j].exercises.forEach((ex, k) => {
      const v = ex[wk];
      if (!v || !listed[k] || v.s !== listed[k].sets || v.r !== listed[k].reps) miss.push(wk + ' ' + ex.name + ' ' + JSON.stringify(v));
    });
  });
});
ok('każdy tydzień: serie i powtórzenia z programu dla każdego ćwiczenia', !miss.length, miss.slice(0, 4).join(' | '));
const sq = days[0].exercises[0];
ok('przysiad: 2×10 → 3×8-10 → 4×6-8', sq.w1.s === '2' && sq.w1.r === '10' && sq.w6.r === '8-10' && sq.w11.s === '4' && sq.w11.r === '6-8', JSON.stringify([sq.w1, sq.w6, sq.w11]));
if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('\nAll Silna od Podstaw tests passed');
