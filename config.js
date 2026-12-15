// Cross-platform configuration and state storage.
//
// tcopy used to keep .env files next to the scripts. That breaks once the CLI
// is installed globally from npm, because the package directory lives inside
// node_modules and is replaced on every update. Config and runtime state now
// live in a per-user directory instead.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeEnvFiles } from './utils/mergeEnvFiles.cjs';

export const packageRoot = path.dirname(fileURLToPath(import.meta.url));

function defaultConfigDir() {
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return path.join(appData, 'tcopy');
  }
  const xdg = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(xdg, 'tcopy');
}

export const configDir = process.env.TCOPY_CONFIG_DIR
  ? path.resolve(process.env.TCOPY_CONFIG_DIR)
  : defaultConfigDir();

// Runtime artifacts: pid files, logs, peer ids, the server-side clipboard file.
export const stateDir = path.join(configDir, 'state');

export const envFile = path.join(configDir, '.env');

const DEFAULTS = {
  MODE: '',
  // Server mode
  ENVIRONMENT: '',
  SERVER_BASE_URL: '',
  PORT: '5460',
  PM2_NAME: 'tcopy',
  DEBUG: 'false',
  // Storage mode
  STORAGE_PATH: '',
  CLIPBOARD_FILE: '.clipboard',
  LINE_ENDING_SAVING: 'CRLF',
};

export function ensureDirs() {
  fs.mkdirSync(configDir, { recursive: true });
  fs.mkdirSync(stateDir, { recursive: true });
}

/**
 * Absolute path for a runtime artifact (pid, log, id, clipboard).
 * Server-mode modules used to write these relative to the process CWD or to
 * their own directory; neither survives a global npm install.
 */
export function stateFile(name) {
  ensureDirs();
  return path.join(stateDir, name);
}

// --- .env parsing -----------------------------------------------------------
// Deliberately minimal: `KEY=value`, `#` comments, optional surrounding quotes.
// Values are never interpolated, so a Windows path like C:\Users\me stays intact.

export function parseEnv(text) {
  const result = new Map();
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    if (!key) continue;
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }
    result.set(key, value);
  }
  return result;
}

export function readEnvFile() {
  if (!fs.existsSync(envFile)) return new Map();
  return parseEnv(fs.readFileSync(envFile, 'utf8'));
}

export function readEnvValue(key) {
  return readEnvFile().get(key) ?? DEFAULTS[key] ?? '';
}

// Rewrites the given keys while preserving comments, ordering and unknown keys —
// this is what the old awk/sed block in tcopy.sh was doing.
export function writeEnvValues(updates) {
  ensureDirs();
  const existing = fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '';
  const lines = existing === '' ? [] : existing.split(/\r?\n/);
  const pending = new Map(Object.entries(updates));

  const rewritten = lines.map(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return line;
    const eq = line.indexOf('=');
    if (eq === -1) return line;
    const key = line.slice(0, eq).trim();
    if (!pending.has(key)) return line;
    const value = pending.get(key);
    pending.delete(key);
    return `${key}=${value}`;
  });

  for (const [key, value] of pending) {
    rewritten.push(`${key}=${value}`);
  }

  // Keep exactly one trailing newline.
  while (rewritten.length > 0 && rewritten[rewritten.length - 1] === '') {
    rewritten.pop();
  }
  fs.writeFileSync(envFile, `${rewritten.join('\n')}\n`, 'utf8');
}

// Seeds the config file with defaults on first use.
export function ensureEnvFile() {
  ensureDirs();
  if (fs.existsSync(envFile)) return;
  const body = Object.entries(DEFAULTS)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');
  fs.writeFileSync(envFile, `${body}\n`, 'utf8');
}

export function resetEnvFile() {
  fs.rmSync(envFile, { force: true });
  ensureEnvFile();
}

// --- migration --------------------------------------------------------------
// Carry settings over from the pre-0.1 layout (.env files inside the checkout)
// so upgrading users do not silently lose their configuration.
const LEGACY_FILES = [
  path.join(packageRoot, '.env'),
  path.join(packageRoot, 'server_mode', '.env'),
  path.join(packageRoot, 'storage_mode', '.env'),
];

/** Returns whether settings were carried over from the checkout. */
export function migrateLegacyConfig() {
  // First, so that per-user settings win over the 0.0.x ones.
  mergeEnvFiles(configDir);
  if (fs.existsSync(envFile)) return false;

  const values = new Map();
  for (const file of LEGACY_FILES) {
    if (!fs.existsSync(file)) continue;
    const legacy = parseEnv(fs.readFileSync(file, 'utf8'));
    // Server mode never used this; only the storage value means anything.
    if (path.basename(path.dirname(file)) === 'server_mode') legacy.delete('LINE_ENDING_SAVING');
    for (const [key, value] of legacy) values.set(key, value);
  }

  // The old STORAGE_PATH was relative to storage_mode/, a directory that no
  // longer exists. Drop it so the default applies rather than silently
  // resolving against whatever directory tcopy is invoked from.
  const storagePath = values.get('STORAGE_PATH');
  if (storagePath !== undefined && (storagePath === '' || !path.isAbsolute(resolveHome(storagePath)))) {
    values.delete('STORAGE_PATH');
  }

  if (values.size === 0) return false;
  ensureEnvFile();
  writeEnvValues(Object.fromEntries(values));
  return true;
}

// --- resolved views ---------------------------------------------------------

export function resolveHome(inputPath) {
  if (!inputPath) return inputPath;
  if (inputPath === '~') return os.homedir();
  if (inputPath.startsWith('~/') || inputPath.startsWith('~\\')) {
    return path.join(os.homedir(), inputPath.slice(2));
  }
  return inputPath;
}

export function getMode() {
  return readEnvValue('MODE');
}

export function setMode(mode) {
  ensureEnvFile();
  writeEnvValues({ MODE: mode });
}

// Storage mode defaults to a directory inside the config dir so a fresh install
// works without the user picking a path first.
export function getStoragePaths() {
  const configured = resolveHome(readEnvValue('STORAGE_PATH'));
  // A relative value is resolved against the state directory, never the CWD,
  // so the storage location does not depend on where tcopy was invoked.
  const storagePath = configured
    ? path.resolve(stateDir, configured)
    : path.join(stateDir, 'storage');
  const clipboardFile = readEnvValue('CLIPBOARD_FILE') || '.clipboard';
  return {
    storagePath,
    clipboardFile,
    clipboardFilePath: path.join(storagePath, clipboardFile),
    lineEnding: readEnvValue('LINE_ENDING_SAVING') || 'CRLF',
  };
}

// Loads the configuration into process.env for the server-mode modules, which
// read their settings via process.env.
export function loadIntoProcessEnv() {
  mergeEnvFiles(configDir);
  for (const [key, value] of readEnvFile()) {
    if (value !== '') process.env[key] = value;
  }
  for (const [key, value] of Object.entries(DEFAULTS)) {
    if (process.env[key] === undefined && value !== '') process.env[key] = value;
  }
  process.env.TCOPY_STATE_DIR = stateDir;
}
