import { splitBreakWordWithBracket as e } from "./split-break-word.js";
//#region packages/src/compress-text/parse-text.js
var t = /(\[[^\[\]()]*\([^\[\]()]*\)])/g, n = /^\[([^\[\]()]+)\(([^\[\]()]*)\)]$/, r = /(`[^`\r\n]*`)/g, i = "●①②③④⑤⑥⑦⑧⑨⑩", a = (a, o) => {
	let s = !1, c = (r) => {
		let a = [];
		return r.split(RegExp(`(<b>|</b>|\n|[${i}])`)).filter(Boolean).forEach((r) => {
			if (r === "<b>") {
				s = !0;
				return;
			}
			if (r === "</b>") {
				s = !1;
				return;
			}
			e(r).forEach((e) => {
				let r = e.split(t).filter(Boolean).map((e) => {
					let t = e.match(n);
					return o(t ? t[1] : e, t ? t[2] : "", s);
				});
				a.push(r);
			});
		}), a;
	};
	return String(a).trimEnd().split(r).filter(Boolean).flatMap((e) => {
		if (!/^`[^`\r\n]*`$/.test(e)) return c(e);
		let t = c(e.slice(1, -1)).flat();
		return t.forEach((e) => {
			e.ruby.noBreak = !0;
		}), t.length ? [t] : [];
	});
};
//#endregion
export { i as noCompressText, a as parseTextItems };
