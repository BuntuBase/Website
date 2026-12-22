// Two small Shiki themes, tuned to the site palette. Colors are intentionally few:
// keywords, strings, numbers, functions and types each get one hue; everything else is ink.
const make = (name, type, c) => ({
  name,
  type,
  colors: { 'editor.foreground': c.text, 'editor.background': c.bg },
  tokenColors: [
    { settings: { foreground: c.text } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: c.comment, fontStyle: 'italic' } },
    { scope: ['keyword', 'storage', 'storage.type', 'keyword.control', 'keyword.operator.new', 'keyword.operator.expression', 'support.type.primitive'], settings: { foreground: c.keyword } },
    { scope: ['string', 'string.quoted', 'punctuation.definition.string', 'markup.inline.raw'], settings: { foreground: c.string } },
    { scope: ['constant.numeric', 'constant.language', 'constant.character', 'support.constant', 'keyword.other.unit'], settings: { foreground: c.number } },
    { scope: ['entity.name.function', 'support.function', 'meta.function-call entity.name.function', 'variable.function'], settings: { foreground: c.func } },
    { scope: ['entity.name.type', 'entity.name.class', 'support.class', 'support.type', 'entity.other.inherited-class', 'meta.type'], settings: { foreground: c.type } },
    { scope: ['punctuation', 'meta.brace', 'keyword.operator', 'punctuation.separator', 'punctuation.terminator'], settings: { foreground: c.punct } },
    { scope: ['variable.parameter.option', 'entity.name.tag', 'support.type.property-name', 'meta.object-literal.key', 'string.unquoted.plain.out.yaml'], settings: { foreground: c.prop } },
    { scope: ['variable.other.env', 'variable.other.normal.shell', 'variable.other.readwrite.shell', 'variable.other.bracket.shell'], settings: { foreground: c.number } },
    { scope: ['markup.heading', 'entity.name.section'], settings: { foreground: c.func, fontStyle: 'bold' } },
  ],
});

export const light = make('buntubase-light', 'light', {
  text: '#1e2740', bg: '#f6f7f9', comment: '#7b869c', keyword: '#4338ca', string: '#0f766e',
  number: '#b45309', func: '#1d4ed8', type: '#9a3412', punct: '#6b768c', prop: '#334155',
});
export const dark = make('buntubase-dark', 'dark', {
  text: '#dbe2f2', bg: '#0f1629', comment: '#6f7c98', keyword: '#a5b4fc', string: '#5eead4',
  number: '#fbbf24', func: '#93c5fd', type: '#fdba74', punct: '#8b97b1', prop: '#c7d2e6',
});
