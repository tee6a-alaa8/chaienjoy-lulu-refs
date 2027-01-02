// شكل الإشعار: عنوان لطيف، شخصية مناسبة، وصورها موجودة فعلاً
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dressPush, hostFor, pushPic, pushIcon, HOSTS, helloAction, helloThanks } from '../src/shared/push-look.js';

const KINDS = ['friday', 'ramadan', 'occasion', 'exam', 'birthday', 'pride', 'winback', 'nudge', 'gift_lastday', 'monthly', 'gift', 'reward', 'rankup', 'stamp', 'points', 'broadcast', 'direct', 'wake', 'wallet', 'champion', 'league', 'update'];
const DAY = 86400000;
test('كل شخصية إلها صورة متحركة وأيقونة خفيفة', () => {
  for (const h of HOSTS) for (const [p, max] of [[pushPic(h), 260], [pushIcon(h), 90]]) { const kb = fs.statSync(new URL(`../public${p}`, import.meta.url)).size / 1024; assert.ok(kb > 1 && kb < max, `${p} ${kb.toFixed(0)}KB`); }
  const b = fs.readFileSync(new URL('../public/img/push/lulu.webp', import.meta.url)); assert.ok(b.includes('ANIM'), 'لازم تتحرك');
});
test('كل موضوع إله عنوان بصيغة الولد والبنت، وشخصية، وزر', () => {
  for (const k of KINDS) {
    const m = dressPush(k, { id: 'a1', gender: 'm' }); const f = dressPush(k, { id: 'a1', gender: 'f' });
    assert.ok((m.title && f.title) || k === 'update', k); if (!m.title) continue; // التحديث يجي بعنوانه من release.js
    assert.ok(HOSTS.includes(m.host), k); assert.equal(m.host, f.host); assert.ok(m.action && f.action, k);
    assert.ok(!/چ/.test(m.title + m.action), `${k}: ${m.title}`);
    assert.equal(Boolean(m.image), !['stamp', 'points', 'league'].includes(k), k);
  }
});
test('الشخصية تتبدل ويا الأيام ومن زبون لزبون، وثابتة بنفس اليوم', () => {
  const now = Date.parse('2027-01-02T09:00:00Z');
  for (const k of KINDS.filter((x) => x !== 'direct')) {
    assert.equal(hostFor(k, 'x', now), hostFor(k, 'x', now + 3600000));
    assert.ok(new Set([0, 1, 2, 3].map((d) => hostFor(k, 'x', now + d * DAY))).size > 1, k);
  }
  assert.ok(new Set([...'abcdefgh'].map((s) => hostFor('winback', s, now))).size > 1);
});
test('موضوع ما نعرفه: إشعار عادي بدون ما ينكسر شي', () => { assert.deepEqual(dressPush('xyz', { id: 1, gender: 'm' }), {}); assert.equal(hostFor('xyz', 1), null); });
test('رسائل السلام زرها شكر، والباقي فعل', () => { assert.ok(helloThanks('friday') && !helloThanks('wake')); assert.equal(helloAction('wake', 'f'), 'صحّي كارتچ'); assert.equal(helloAction('friday', 'm'), null); });
