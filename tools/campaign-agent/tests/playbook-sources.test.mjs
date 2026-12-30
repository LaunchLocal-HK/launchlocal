import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { playbooks } from '../dist/features/agents/playbooks/index.js';

const root = new URL('../docs/playbooks/', import.meta.url);
const coverage = JSON.parse(readFileSync(new URL('source-coverage.json', root), 'utf8'));

test('every original source section has an explicit mapping or documented runtime gap', () => {
  assert.equal(coverage.documents.length, 4);
  assert.equal(coverage.externalSourcesReverified, false);
  let units = 0;
  for (const doc of coverage.documents) {
    const bytes = readFileSync(new URL(doc.snapshot, root));
    assert.equal(bytes.length, doc.byteLength);
    const headings = ['(文档开头与范围)', ...[...bytes.toString('utf8').matchAll(/^## (.+)$/gm)].map(match => match[1])];
    assert.deepEqual(doc.entries.map(entry => entry.heading), headings);
    units += headings.length;
    for (const entry of doc.entries) {
      assert.ok(['configured', 'partial', 'documented'].includes(entry.runtimeSupport));
      assert.ok(entry.note.trim());
      for (const book of doc.platform ? [playbooks[doc.platform]] : Object.values(playbooks)) {
        for (const field of entry.configFields) assert.ok(Object.hasOwn(book, field), field);
        for (const id of entry.ruleIds) assert.ok(book.checklist.some(rule => rule.id === id), id);
      }
    }
  }
  assert.equal(units, 54);
});

test('reviewable Markdown configuration and runtime TS configuration cannot drift', () => {
  for (const [platform, book] of Object.entries(playbooks)) {
    const markdown = readFileSync(new URL(`${platform}-market-playbook.md`, root), 'utf8');
    const block = markdown.match(/```json\s*([\s\S]*?)```/);
    assert.ok(block);
    assert.deepEqual(JSON.parse(block[1]), book);
    assert.equal(book.version, coverage.configurationVersion);
    assert.equal(book.status, 'draft');
    assert.deepEqual(book.approvedExamples, []);
  }
});

test('source scope restrictions remain conservative and schema choices are not platform policy', () => {
  const rule = (platform, id) => playbooks[platform].checklist.find(row => row.id === id);
  for (const id of ['kuaishou_shop_name_scope', 'kuaishou_cosmetics_scope']) {
    assert.equal(rule('kuaishou', id).enabled, false);
    assert.equal(rule('kuaishou', id).configured, false);
  }
  assert.equal(rule('douyin', 'douyin_charity_draft_review').severity, 'warning');
  assert.ok(rule('douyin', 'douyin_charity_draft_review').instruction.includes('征求意见稿'));
  for (const book of Object.values(playbooks)) {
    assert.ok(book.culturalNotes.some(note => note.includes('requiresHumanReview') && note.includes('接口待办')));
    assert.ok(book.culturalNotes.some(note => note.includes('商品款式') && note.includes('不是营销文案A/B')));
    assert.ok(!book.contentPatterns.some(pattern => pattern.includes('outputProfile')));
  }
});
