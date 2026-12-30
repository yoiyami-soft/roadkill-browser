import { describe, expect, it } from 'vitest';
import style from '../../src/style.css?raw';

// PCの画面では、細字の線だけを少し太らせている（src/style.css の --fat）。太字にも足すと、漢字がつぶれる
describe('字の太さ', () => {
  const css = style.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*font-weight:\s*([^;]+);[^{}]*)\}/g)];

  it('font-weight を書いた所には、線の太さも書いてある', () => {
    expect(rules.length).toBeGreaterThan(40);
    const wrong = rules
      .filter(([, , body, weight]) => {
        const bold = weight === 'bold' || Number(weight) >= 600;
        return !body?.includes(`-webkit-text-stroke-width: ${bold ? '0' : 'var(--fat)'};`);
      })
      .map(([, selector]) => selector?.trim());
    expect(wrong).toEqual([]);
  });
});
