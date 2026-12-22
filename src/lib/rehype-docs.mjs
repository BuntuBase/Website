// Small rehype plugin for the docs:
//  - a "#" link on h2/h3,
//  - a scroll wrapper around tables,
//  - blockquotes that start with **Note**, **Tip** or **Careful** become callouts,
//  - site-absolute links (/docs/...) get the base path when the site is served from a sub-path.
import { basePath } from './base.mjs';

const el = (tagName, properties = {}, children = []) => ({ type: 'element', tagName, properties, children });
const textOf = (n) => (n.type === 'text' ? n.value : (n.children ?? []).map(textOf).join(''));

function callout(quote) {
  const p = quote.children.find((n) => n.type === 'element' && n.tagName === 'p');
  const strong = p?.children?.[0];
  if (!strong || strong.type !== 'element' || strong.tagName !== 'strong') return null;
  const label = textOf(strong).replace(/[.:]$/, '').trim();
  const kind = /^(careful|warning)$/i.test(label) ? 'warning' : /^tip$/i.test(label) ? 'tip' : /^note$/i.test(label) ? 'note' : null;
  if (!kind) return null;
  const rest = quote.children.filter((n) => n !== p && !(n.type === 'text' && !n.value.trim()));
  if (p.children.length > 1) {
    p.children.shift();
    const first = p.children[0];
    if (first?.type === 'text') first.value = first.value.replace(/^[\s.:]+/, '');
    rest.unshift(p);
  }
  return el('aside', { class: `callout callout-${kind}` }, [
    el('p', { class: 'callout-title' }, [{ type: 'text', value: label }]),
    el('div', { class: 'callout-body' }, rest),
  ]);
}

function walk(node) {
  if (!node.children) return;
  node.children = node.children.map((child) => {
    if (child.type !== 'element') return child;
    if ((child.tagName === 'h2' || child.tagName === 'h3') && child.properties?.id) {
      child.children.push(
        el('a', { class: 'anchor', href: `#${child.properties.id}`, 'aria-label': 'Link to this section' }, [{ type: 'text', value: '#' }]),
      );
    }
    if (basePath && child.tagName === 'a') {
      const href = child.properties?.href;
      if (typeof href === 'string' && href.startsWith('/') && !href.startsWith('//')) child.properties.href = basePath + href;
    }
    walk(child);
    if (child.tagName === 'table') return el('div', { class: 'table-wrap', tabindex: 0 }, [child]);
    if (child.tagName === 'blockquote') return callout(child) ?? child;
    return child;
  });
}

export default function rehypeDocs() {
  return (tree) => walk(tree);
}
