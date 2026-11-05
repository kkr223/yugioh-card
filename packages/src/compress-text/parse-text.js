import { splitBreakWordWithBracket } from './split-break-word.js';

const rubyTokenPattern = /(\[[^\[\]()]*\([^\[\]()]*\)])/g;
const rubyRtPattern = /^\[([^\[\]()]+)\(([^\[\]()]*)\)]$/;
const noBreakSpanPattern = /(`[^`\r\n]*`)/g;
export const noCompressText = '●①②③④⑤⑥⑦⑧⑨⑩';

/** Parse inline formatting while keeping each backtick span in one itemList. */
export const parseTextItems = (text, createTextItem) => {
  let bold = false;
  const parsePart = text => {
    const list = [];
    text.split(new RegExp(`(<b>|</b>|\n|[${noCompressText}])`)).filter(Boolean).forEach(value => {
      if (value === '<b>') {
        bold = true;
        return;
      }
      if (value === '</b>') {
        bold = false;
        return;
      }
      splitBreakWordWithBracket(value).forEach(word => {
        const items = word.split(rubyTokenPattern).filter(Boolean).map(value => {
          const match = value.match(rubyRtPattern);
          return createTextItem(match ? match[1] : value, match ? match[2] : '', bold);
        });
        list.push(items);
      });
    });
    return list;
  };

  return String(text).trimEnd().split(noBreakSpanPattern).filter(Boolean).flatMap(part => {
    if (!/^`[^`\r\n]*`$/.test(part)) {
      return parsePart(part);
    }
    const items = parsePart(part.slice(1, -1)).flat();
    items.forEach(item => {
      item.ruby.noBreak = true;
    });
    return items.length ? [items] : [];
  });
};
