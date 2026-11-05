import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { useCanvas } from 'leafer-unified';
import skia from 'skia-canvas';
import { loadFontNode } from '../../utils/index.ts';
import { CompressText } from '../compress-text.ts';

useCanvas('skia', skia);
loadFontNode(path.resolve('./src/assets/yugioh-card/yugioh/font'), skia);

const createText = config => new CompressText({
  fontSize: 32,
  lineHeight: 1.5,
  rtFontSize: 16,
  rtTop: -8,
  width: 320,
  ...config,
});

const lineText = instance => Array.from(instance.rubyLineMap.values(), line => {
  return line.map(ruby => ruby.text).join('').replace(/\n/g, '');
});

const assertFitsWidth = instance => {
  for (const line of instance.rubyLineMap.values()) {
    const last = line.at(-1);
    const right = last.rubyLeaf.x + last.width + (last.paddingRight || 0) * (last.lineScale ?? 1);
    assert.ok(right <= instance.width + 0.001, `Line exceeds width: ${right}`);
  }
};

test('backtick spans compress the current line and wrap the following text', () => {
  const instance = createText({ text: '前文前文`这段文字不可拆开`后续文字' });
  try {
    assert.deepEqual(lineText(instance), ['前文前文这段文字不可拆开', '后续文字']);
    const firstLine = instance.rubyLineMap.get(0);
    assert.ok(firstLine.every(ruby => ruby.rubyLeaf.scaleX > 0 && ruby.rubyLeaf.scaleX < 1));
    assert.ok(instance.rubyLineMap.get(1).every(ruby => ruby.rubyLeaf.scaleX === 1));
    assertFitsWidth(instance);
  } finally {
    instance.destroy();
  }
});

test('fitting backtick spans keep following text on the same line', () => {
  const instance = createText({ text: '前`不拆分`后', width: 640 });
  try {
    assert.deepEqual(lineText(instance), ['前不拆分后']);
    assert.ok(instance.rubyList.every(ruby => ruby.rubyLeaf.scaleX === 1));
  } finally {
    instance.destroy();
  }
});

test('oversized backtick spans bypass the long-word splitting fallback', () => {
  const span = 'longlonglonglonglonglonglonglonglonglonglonglonglonglong';
  const instance = createText({ text: '`' + span + '`后文', width: 120 });
  try {
    assert.deepEqual(lineText(instance), [span, '后文']);
    assert.equal(instance.parseList[0].length, 1);
    assert.equal(instance.parseList[0][0].ruby.text, span);
    assertFitsWidth(instance);
  } finally {
    instance.destroy();
  }
});

test('adjacent overflowing spans start separate lines without an empty final line', () => {
  const instance = createText({ text: '`第一段内容不拆分``第二段内容不拆分`', width: 150 });
  try {
    assert.deepEqual(lineText(instance), ['第一段内容不拆分', '第二段内容不拆分']);
    assert.equal(instance.currentLine, 1);
    assertFitsWidth(instance);
  } finally {
    instance.destroy();
  }
});

test('backtick spans preserve bold, ruby and effect symbols during relayout', () => {
  const instance = createText({
    text: '<b>前`①[魔(まほうほうほう)]</b>[法(ほう)]卡 A B不可拆开`后',
    width: 180,
    wordSpacing: 8,
  });
  try {
    assert.deepEqual(lineText(instance), ['前①魔法卡 A B不可拆开', '后']);
    const magic = instance.flatItemList.find(item => item.ruby.text === '魔');
    const spell = instance.flatItemList.find(item => item.ruby.text === '法');
    assert.equal(magic.ruby.bold, true);
    assert.equal(spell.ruby.bold, false);
    assert.equal(magic.rt.text, 'まほうほうほう');
    for (const item of [magic, spell]) {
      assert.equal(item.rt.rtLeaf.y, item.ruby.rubyLeaf.y + instance.rtTop);
      assert.ok(Number.isFinite(item.rt.rtLeaf.x));
    }
    assert.equal(instance.needCompressTwice, true);
    assertFitsWidth(instance);
  } finally {
    instance.destroy();
  }
});

test('explicit newlines after compressed spans do not add a second line break', () => {
  const instance = createText({ text: '开头\n前`这段文字不可拆开`\n结尾', width: 150 });
  try {
    assert.deepEqual(lineText(instance), ['开头', '前这段文字不可拆开', '结尾']);
    assertFitsWidth(instance);
  } finally {
    instance.destroy();
  }
});

test('width and text updates recompute span compression', () => {
  const text = '前文前文`这段文字不可拆开`后续文字';
  const instance = createText({ text });
  try {
    instance.set({ width: 1600 });
    assert.deepEqual(lineText(instance), ['前文前文这段文字不可拆开后续文字']);
    assert.ok(instance.rubyList.every(ruby => ruby.rubyLeaf.scaleX === 1));
    instance.set({ width: 320 });
    assert.deepEqual(lineText(instance), ['前文前文这段文字不可拆开', '后续文字']);
    instance.set({ text: '普通效果文字' });
    assert.deepEqual(lineText(instance), ['普通效果文字']);
    assert.ok(instance.rubyList.every(ruby => ruby.rubyLeaf.scaleX === 1));
  } finally {
    instance.destroy();
  }
});

test('unmatched backticks remain literal text', () => {
  for (const text of ['前`未闭合文本', '`前行\n后行`']) {
    const instance = createText({ text, width: 640 });
    try {
      assert.deepEqual(lineText(instance), text.split('\n'));
    } finally {
      instance.destroy();
    }
  }
});

test('backtick spans work without a width constraint and with first-line compression', () => {
  for (const config of [{ width: 0 }, { width: 120, firstLineCompress: true }]) {
    const instance = createText({ text: '前文`这段文字不可拆开`后续文字', ...config });
    try {
      assert.deepEqual(lineText(instance), ['前文这段文字不可拆开后续文字']);
      if (config.width) assertFitsWidth(instance);
    } finally {
      instance.destroy();
    }
  }
});

test('backtick spans remain intact when height compression enables small text', () => {
  const span = '这段文字不可拆开';
  const instance = createText({
    text: '前面的效果文字'.repeat(6) + '`' + span + '`' + '后面的效果文字'.repeat(8),
    width: 320,
    height: 100,
    autoSmallSize: true,
    smallFontSize: 18,
  });
  try {
    const protectedText = instance.rubyList.filter(ruby => ruby.noBreak);
    assert.equal(protectedText.map(ruby => ruby.text).join(''), span);
    assert.equal(new Set(protectedText.map(ruby => ruby.line)).size, 1);
    assert.equal(instance.isSmallSize, true);
    assert.ok(instance.bounds.height <= instance.height);
    assertFitsWidth(instance);
  } finally {
    instance.destroy();
  }
});
