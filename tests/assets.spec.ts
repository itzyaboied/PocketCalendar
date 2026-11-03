import { expect, test } from '@playwright/test';

test('serves packaged PDF support files and runtime licenses at their public paths', async ({
  request,
}) => {
  for (const asset of [
    'vendor/pdf/cmaps/UniJIS-UTF16-H.bcmap',
    'vendor/pdf/standard_fonts/LiberationSans-Regular.ttf',
    'vendor/pdf/LICENSE',
    'licenses/react.txt',
    'licenses/react-dom.txt',
    'licenses/scheduler.txt',
  ]) {
    const response = await request.get(`/${asset}`);
    expect(response.status(), asset).toBe(200);
    expect(response.headers()['content-type'], asset).not.toContain(
      'text/html',
    );
    expect((await response.body()).byteLength, asset).toBeGreaterThan(0);
  }
});
