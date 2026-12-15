// Renames config files from their old names (tcopy.env, server.env,
// storage.env) so machines configured before the change keep their settings.
//
// CommonJS and standalone because three kinds of caller need it before reading
// the config: config.js, ecosystem.config.cjs and the start/stop/restart
// scripts, which run it as `node utils/renameEnvFiles.cjs <config dir>`.
const fs = require('fs');
const path = require('path');

const RENAMES = [
  ['tcopy.env', '.env'],
  ['server.env', '.env.server'],
  ['storage.env', '.env.storage'],
];

function renameEnvFiles(configDir) {
  for (const [oldName, newName] of RENAMES) {
    const from = path.join(configDir, oldName);
    const to = path.join(configDir, newName);
    // A file already under the new name wins; the old one is left untouched.
    if (fs.existsSync(from) && !fs.existsSync(to)) fs.renameSync(from, to);
  }
}

module.exports = { renameEnvFiles };

if (require.main === module) renameEnvFiles(process.argv[2]);
