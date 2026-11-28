// A `.vsix` read as it is packed, without the tool that packed it.

import { buffer } from 'node:stream/consumers';
import yauzl from 'yauzl';

/** Every file a `.vsix` holds: its path, its permissions, when it was written and its bytes. */
export const unpack = async (file) => {
  const archive = await yauzl.openPromise(file, { lazyEntries: true });
  const files = [];

  for await (const entry of archive.eachEntry())
    files.push({
      path: entry.fileName,
      mode: entry.externalFileAttributes >>> 16,
      written: entry.getLastModDate({ timezone: 'UTC' }).getTime() / 1000,
      data: await buffer(await archive.openReadStreamPromise(entry)),
    });

  return files;
};
