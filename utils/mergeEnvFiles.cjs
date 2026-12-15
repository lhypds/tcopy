// Folds the config files tcopy used to have, one per mode, into the single
// .env, so machines configured before the change keep their settings.
//
// CommonJS and standalone because three kinds of caller need it before reading
// the config: config.js, ecosystem.config.cjs and the start/stop/restart
// scripts, which run it as `node utils/mergeEnvFiles.cjs <config dir>`.
const fs = require('fs');
const path = require('path');

// Newest naming first: when a key is in several files, the first value wins.
const OLD_FILES = ['.env.server', '.env.storage', 'tcopy.env', 'server.env', 'storage.env'];

function mergeEnvFiles(configDir) {
  const oldFiles = OLD_FILES.filter(name => fs.existsSync(path.join(configDir, name)));
  if (oldFiles.length === 0) return;

  const seen = new Set();
  const merged = [];
  for (const name of ['.env', ...oldFiles]) {
    const file = path.join(configDir, name);
    if (!fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([^#=\s][^=]*?)\s*=(.*)$/);
      if (match) {
        const [, key, value] = match;
        // Blank means unset, and must not hide a value from a later file.
        if (value.trim() === '' || seen.has(key)) continue;
        // Server mode never used this; only the storage value means anything.
        if (key === 'LINE_ENDING_SAVING' && name.includes('server')) continue;
        seen.add(key);
      } else if (line.trim() === '') {
        continue;
      }
      merged.push(line);
    }
  }

  // Written in full before the old files go, so an interruption loses nothing.
  const target = path.join(configDir, '.env');
  const temporary = `${target}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${merged.join('\n')}\n`, 'utf8');
  fs.renameSync(temporary, target);
  for (const name of oldFiles) fs.rmSync(path.join(configDir, name), { force: true });
}

module.exports = { mergeEnvFiles };

if (require.main === module) mergeEnvFiles(process.argv[2]);
