#!/usr/bin/env node
'use strict';
/** index.html must load each app script once (duplicate const → redeclaration in browser). */
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '../..', 'index.html'), 'utf8');
const names = [...html.matchAll(/<script src="([^"?]+\.js)(?:\?[^\"]*)?"><\/script>/g)].map((m) => m[1]);

let failed = 0;
function ok(name, cond, extra) {
  if (!cond) {
    console.error('FAIL', name + (extra ? ' — ' + extra : ''));
    failed++;
  } else console.log('OK  ', name);
}

ok('has app scripts', names.length >= 10);
const seen = new Set();
const dups = [];
for (const n of names) {
  if (seen.has(n)) dups.push(n);
  seen.add(n);
}
ok('no duplicate script src', dups.length === 0, dups.join(','));
ok('includes 04-client-portal.js', seen.has('04-client-portal.js'));
ok('includes 07-forms-metrics-calculator.js', seen.has('07-forms-metrics-calculator.js'));
ok('includes 08-client-profile-extras.js', seen.has('08-client-profile-extras.js'));
ok('includes 10-client-app.js', seen.has('10-client-app.js'));
ok('07 loaded once', names.filter((n) => n === '07-forms-metrics-calculator.js').length === 1);
ok('08 loaded once', names.filter((n) => n === '08-client-profile-extras.js').length === 1);
ok('01 loaded once', names.filter((n) => n === '01-core.js').length === 1);
ok('06 loaded once', names.filter((n) => n === '06-inbox-exercises-ai-programs.js').length === 1);
ok('calendar refill loaded once', names.filter((n) => n === 'calendar-refill.js').length === 1);
ok('calendar refill follows the calendar builder', names.indexOf('calendar-refill.js') === names.indexOf('05-clients-builder-plans-calendar.js') + 1);
const expected = [
  'landing.js', 'ex-gif-manifest.js', 'ex-drive-media-manifest.js', 'ex-photo-manifest.js', 'progress-exercise-photos.js',
  '01-core.js', 'ex-media-alias.js', 'swipe.js', '11-muscle-biomechanics-kb.js', 'muscle-map.js', '02-workouts-onboarding-templates-live.js', 'books-kb.js', '03-ai-plangen-bizstats-aicoach.js',
  '04-client-portal.js', 'client-card-save.js', 'dashboard-home.js', '05-clients-builder-plans-calendar.js', 'calendar-refill.js', 'package-save.js',
  '06-inbox-exercises-ai-programs.js', 'diet-plan.js', '07-forms-metrics-calculator.js', '08-client-profile-extras.js', 'progress-strength.js', 'progress-volume.js', 'progress-fatigue.js', 'progress-decisions.js', 'progress-deload.js', 'progress-voice.js',
  'warmup.js', 'smart-warmup.js', 'express.js', 'journey.js', 'wrapped.js', 'coach.js', 'academy-client.js', 'praise.js', 'client-video.js', 'vision.js', 'vision-compare.js',
  '09-posture-kb-invites-private.js', 'client-simple.js', 'client-pip.js', 'client-rest-push.js', 'client-progress.js', 'progress-tree.js', 'client-today.js', 'client-theme.js', 'privacy.js', 'passkeys.js', 'client-pain.js', 'client-help.js', 'client-readiness.js', 'client-voice.js', 'voice-commands.js', 'client-ai.js', 'habits.js', 'recovery.js', 'voice-names-app.js', 'coach-cues-drafts.js', 'coach-cues.js', 'coach-guide.js', '10-client-app.js', 'client-offline.js', 'client-prosty.js', 'progress-guide.js', 'comms-core.js', 'comms-app.js', '11-progress-academy.js', 'research-answer.js', 'research-academy.js', '12-manual-plan-wizard.js', '13-budget-bridge.js', '14-amateur-plan-wizard.js', '15-pro-plan-wizard.js', 'generator-workbench.js', 'plan-interview.js', 'plan-client.js', 'plan-client-ui.js', 'diet-plan-view.js', 'diet-wizard.js', 'plan-client-client.js', 'meal-log.js', 'trainer-methodology.js'
];
ok('expected app scripts in dependency order', JSON.stringify(names) === JSON.stringify(expected), 'got ' + names.length + ': ' + names.join(','));
// Pasek boczny nie może domknąć #app-root przed .main (zbalansowane <div> w <aside>).
const asideAt = html.indexOf('<aside class="sidebar"');
const asideBlock = html.slice(asideAt, html.indexOf('</aside>', asideAt));
const opens = (asideBlock.match(/<div\b/g) || []).length;
const closes = (asideBlock.match(/<\/div>/g) || []).length;
ok('sidebar divs balanced before .main', asideAt > 0 && opens === closes && html.indexOf('</aside>') < html.indexOf('class="main"'), opens + ' open / ' + closes + ' close');

// Jeden dokument: scalenie z konfliktem zostawiło kiedyś dwa <html> i zdublowaną stronę.
const count = (re) => (html.match(re) || []).length;
ok('single html document', count(/<html\b/g) === 1 && count(/<\/html>/g) === 1 && count(/<body\b/g) === 1, count(/<html\b/g) + ' <html>');
ok('single landing and app shell', count(/id="auth-screen"/g) === 1 && count(/id="auth-card"/g) === 1 && count(/id="app-root"/g) === 1);

const root = path.join(__dirname, '../..');
ok('no leftover trener_ai_v2.html', !fs.existsSync(path.join(root, 'trener_ai_v2.html')));
ok('no leftover fix_progress_live.py', !fs.existsSync(path.join(root, 'fix_progress_live.py')));
ok('no leftover sprawdz_duplikaty.py', !fs.existsSync(path.join(root, 'sprawdz_duplikaty.py')));

const dupCheck = fs.readFileSync(path.join(root, '.github/scripts/check_duplicates.py'), 'utf8');
ok('dupe scan includes 10-*.js', dupCheck.includes('NN-*.js') && dupCheck.includes('\\d{2}'));

const src02 = fs.readFileSync(path.join(root, '02-workouts-onboarding-templates-live.js'), 'utf8');
ok('saveWorkout guards missing form', /function saveWorkout[\s\S]{0,400}if\(!nameEl\)return/.test(src02));

if (failed) {
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('\nAll index-scripts-once tests passed');
