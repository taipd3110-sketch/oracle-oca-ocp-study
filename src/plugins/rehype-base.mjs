// Prefix root-relative links in Markdown/MDX with the site base (needed on GitHub Pages project sites).
import { visit } from 'unist-util-visit';

export default function rehypeBase(base = '/') {
  const b = base.replace(/\/$/, '');
  return (tree) => {
    if (!b) return;
    visit(tree, 'element', (node) => {
      for (const attr of ['href', 'src']) {
        const v = node.properties?.[attr];
        if (typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') && !v.startsWith(b + '/')) {
          node.properties[attr] = b + v;
        }
      }
    });
  };
}
