import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { captureScreenshot } from './screenshot.js';
import { generateLanguagesWidget } from './languages.js';
import { generateWritingWidget } from './writing.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const settingsPath = path.join(__dirname, 'settings.json');
const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'));

const ensureFolder = (folderName) => {
  fs.mkdirSync(path.join(__dirname, folderName), { recursive: true });
  return folderName;
};

const main = async () => {
  if (settings.widgets.screenshots) {
    const folderName = ensureFolder(path.join('widgets', 'screenshots'));

    for (const url of settings.widgets.screenshots.urls) {
      const fileName = `${url
        .replace(/https?:\/\//, '')
        .replace(/\//g, '_')}.svg`;
      const outputPath = path.join(__dirname, folderName, fileName);

      const options = {
        viewport: { width: 1920, height: 1080 },
        wait: 1000,
      };

      await captureScreenshot(url, outputPath, options);
    }
  }

  if (settings.widgets.languages) {
    const folderName = ensureFolder(path.join('widgets', 'languages'));
    const outputPath = path.join(__dirname, folderName, 'top-languages.svg');
    await generateLanguagesWidget(settings.widgets.languages, outputPath);
  }

  if (settings.widgets.writing) {
    const folderName = ensureFolder(path.join('widgets', 'writing'));
    const outputPath = path.join(__dirname, folderName, 'latest-posts.svg');
    await generateWritingWidget(settings.widgets.writing, outputPath);
  }
};

main().catch((error) => {
  console.error('Error:', error);
  process.exitCode = 1;
});
