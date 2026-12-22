// Shiki transformer: wraps every highlighted block in <div class="code"> with an optional
// title bar (from title="..." on the fence) and a copy button that src/scripts/ui.ts wires up.
const el = (tagName, properties = {}, children = []) => ({ type: 'element', tagName, properties, children });
const text = (value) => ({ type: 'text', value });

export const codeBlocks = {
  name: 'buntubase-code-blocks',
  root(root) {
    const pre = root.children.find((n) => n.type === 'element' && n.tagName === 'pre');
    if (!pre) return;
    const raw = this.options.meta?.__raw ?? '';
    const title = raw.match(/title="([^"]+)"/)?.[1];
    const lang = this.options.lang;
    pre.properties['data-lang'] = lang;

    const copy = el('button', { type: 'button', class: 'copy', 'data-copy': '', 'aria-label': 'Copy code' }, [text('Copy')]);
    const children = [];
    if (title) children.push(el('div', { class: 'code-head' }, [el('span', { class: 'title' }, [text(title)]), copy]));
    else children.push(copy);
    children.push(pre);
    root.children = [el('div', { class: title ? 'code has-head' : 'code' }, children)];
  },
};
