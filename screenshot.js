import puppeteer from 'puppeteer';
import fs from 'fs';

export const captureScreenshot = async (url, outputPath, options = {}) => {
  const { viewport = { width: 1920, height: 1080 }, wait = 0 } = options;

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox'],
  });

  let screenshotBuffer;
  try {
    const page = await browser.newPage();
    await page.setViewport(viewport);
    const response = await page.goto(url, { waitUntil: ['domcontentloaded', 'networkidle2'] });

    // Never save an error page as the widget.
    if (!response || !response.ok()) {
      throw new Error(`${url} returned ${response ? response.status() : 'no response'}`);
    }

    if (wait) {
      await new Promise((resolve) => setTimeout(resolve, wait));
    }

    screenshotBuffer = await page.screenshot({ encoding: 'base64' });
  } finally {
    await browser.close();
  }

  let content = null;
  let image = null;
  const metadata = { height: null, width: null };

  const svgContent = `
        <svg xmlns="http://www.w3.org/2000/svg" width="${viewport.width}" height="${viewport.height}">
            <image href="data:image/png;base64,${screenshotBuffer}" width="${viewport.width}" height="${viewport.height}"/>
        </svg>
    `;
  fs.writeFileSync(outputPath, svgContent.trim());
  console.log(`Screenshot saved to ${outputPath}`);

  return {
    image,
    content,
    height: metadata.height,
    width: metadata.width,
    url,
  };
};
