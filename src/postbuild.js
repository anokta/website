const fs = require('fs').promises;
const path = require('path');
const {execSync} = require('child_process');

const ROOT_DIR = path.join(__dirname, '..');
const BUILD_DIR = path.join(ROOT_DIR, 'build');

/**
 * Replaces text in a file, and fails if the text is not found.
 * @param {string} filePath
 * @param {Array<[string, string]>} replacements
 */
async function replaceInFile(filePath, replacements) {
  let content = await fs.readFile(filePath, 'utf8');
  for (const [from, to] of replacements) {
    if (!content.includes(from)) throw new Error(`failed to find "${from}" in ${filePath}`);
    content = content.replaceAll(from, to);
  }
  await fs.writeFile(filePath, content, 'utf8');
}

function getBuildInfo() {
  const timestamp = new Date().toISOString();
  try {
    const sha = execSync('git rev-parse --short HEAD', {cwd: ROOT_DIR}).toString().trim();
    return `${sha} • ${timestamp}`;
  } catch (err) {
    console.error('failed to fetch sha:', err.message);
    return timestamp;
  }
}

async function main() {
  for (const name of ['data', 'index.html', 'style.css']) {
    await fs.cp(path.join(ROOT_DIR, name), path.join(BUILD_DIR, name), {recursive: true});
  }

  // Version the file URLs, so that browsers do not mix cached files from an earlier build.
  const version = Date.now();
  await replaceInFile(path.join(BUILD_DIR, 'bundle.js'), [
    ['../external/barelymusician/src/processor.js', `./processor.js?v=${version}`],
  ]);

  const buildInfo = getBuildInfo();
  await replaceInFile(path.join(BUILD_DIR, 'index.html'), [
    ['src/main.js', `bundle.js?v=${version}`],
    ['style.css', `style.css?v=${version}`],
    ['</head>', `  <meta name="build" content="${buildInfo}">\n</head>`],
    ['</small>', ` • ${buildInfo}</small>`],
  ]);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
