import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import skia from 'skia-canvas';
import { CompressText } from '../../compress-text/index.ts';
import { YugiohCard } from '../index.ts';

test('effect and pendulum descriptions keep backtick spans together and preserve source data', async () => {
  const span = '这段效果文字不可拆开'.repeat(4);
  const text = '前文`' + span + '`后文';
  const card = new YugiohCard({
    resourcePath: path.resolve('src/assets/yugioh-card'),
    skia,
    data: { type: 'pendulum', description: text, pendulumDescription: text, scale: 0.1 },
  });
  const leaves = card as unknown as {
    descriptionLeaf: CompressText;
    pendulumDescriptionLeaf: CompressText;
  };
  try {
    await card.whenReady();
    for (const leaf of [leaves.descriptionLeaf, leaves.pendulumDescriptionLeaf]) {
      const protectedText = leaf.rubyList.filter(ruby => ruby.noBreak);
      assert.equal(protectedText.map(ruby => ruby.text).join(''), span);
      assert.equal(new Set(protectedText.map(ruby => ruby.line)).size, 1);
      assert.equal(protectedText[0].line, 0);
      assert.ok(protectedText.every(ruby => ruby.rubyLeaf.scaleX < 1));
      assert.equal(leaf.rubyList.map(ruby => ruby.text).join(''), '前文' + span + '后文');
      assert.equal(leaf.rubyList.at(-1)!.line, 1);
      assert.ok(leaf.bounds.width! <= leaf.width + 0.001);
    }
    assert.equal(card.getDocument().text.description, text);
    assert.equal(card.getDocument().text.pendulumDescription, text);
  } finally {
    card.destroy();
  }
});
