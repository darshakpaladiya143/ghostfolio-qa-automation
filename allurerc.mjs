import { defineConfig } from 'allure';

// Single-file report: one HTML that opens by double-click and can be emailed
// or published to GitHub Pages as is.
export default defineConfig({
  name: 'Ghostfolio QA Automation',
  output: './allure-report',
  plugins: {
    awesome: {
      options: {
        singleFile: true,
        reportName: 'Ghostfolio QA Automation',
        groupBy: ['parentSuite', 'suite', 'subSuite']
      }
    }
  }
});
