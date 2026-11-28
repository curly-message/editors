// The grammars a test tokenises with: those an editor ships, as
// `tests/grammars/` holds them, and those an extension registers.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { syntaxes } from '../build.mjs';

/** The unpacked extension a run is held to, where it is held to one. */
export const DIST = process.env.CURLY_MESSAGE_DIST;

/** A grammar an editor ships. */
export const shipped = (path) => JSON.parse(readFileSync(new URL(`./grammars/${path}`, import.meta.url), 'utf8'));

/** The grammars the manifest in `dir` registers, each as its file there builds it, with what it is injected into. */
export const contributed = (dir) =>
  JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).contributes.grammars.map(({ path, injectTo }) => ({
    built: JSON.parse(readFileSync(join(dir, path), 'utf8')),
    injectTo,
  }));

/** Where the manifest is read: the unpacked extension, or the package it is packed from. */
export const HELD = DIST ?? fileURLToPath(new URL('..', import.meta.url));

/** The manifest there. */
export const manifest = JSON.parse(readFileSync(join(HELD, 'package.json'), 'utf8'));

/** The grammars the extension registers: the files it ships, or what the build writes them from. */
export const registered = () =>
  DIST
    ? contributed(DIST)
    : manifest.contributes.grammars.map(({ path, injectTo }) => ({ built: syntaxes().find((written) => written.path === path).built, injectTo }));
