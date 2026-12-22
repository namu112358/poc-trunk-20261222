import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    reporters: [
      'default',
      // addFileAttribute は Trunk Flaky Tests がテストとファイルを紐付けるために必須
      ['junit', { outputFile: './junit.xml', addFileAttribute: true }],
    ],
  },
});
