#!/usr/bin/env node

import fs from 'fs-extra';
import path from 'path';
import chalk from 'chalk';
import fg from 'fast-glob';
import { minify as minifyHtml } from 'html-minifier-terser';
import CleanCSS from 'clean-css';
import { minify as minifyJs } from 'terser';

const currentDir = process.cwd();

// DEFAULTS
const defaultConfig = {
    outDir: 'public',
    verbose: true,
    dropConsole: false, // Default: Keep logs ("Recruiter Safe Mode")
    exclude: []         // Default: No extra exclusions
};

async function run() {
    console.log(chalk.hex('#FF4D4D').bold('\n🔨 WEB-CRUSH '));
    console.log(chalk.gray('   v1.2.0 • Lite Edition • Anson Jaison\n'));

    // 1. LOAD CONFIG
    let config = { ...defaultConfig };
    const configPath = path.join(currentDir, 'web-crush.config.json');
    
    if (await fs.pathExists(configPath)) {
        try {
            const userConfig = await fs.readJson(configPath);
            config = { ...config, ...userConfig };
            console.log(chalk.blue('⚙️  Config loaded.'));
        } catch (e) {
            console.log(chalk.yellow('⚠️  Config file corrupted. Using defaults.'));
        }
    }

    const destDir = path.join(currentDir, config.outDir);

    // 2. CLEANUP
    try {
        await fs.emptyDir(destDir);
        if (config.verbose) console.log(chalk.gray(`🗑  Cleaned /${config.outDir}`));
    } catch (e) {
        console.error(chalk.red(`❌ Error cleaning output: ${e.message}`));
        process.exit(1);
    }

    // 3. SCAN EVERYTHING (Universal Passthrough)
    console.log(chalk.gray(`\n🔍 Scanning project...`));

    let entries = [];
    try {
        // We scan for EVERYTHING
        entries = await fg(['**/*'], {
            cwd: currentDir,
            ignore: [
                'node_modules/**', 
                `${config.outDir}/**`,
                '.git/**',
                '.env*',               // 🔒 SAFETY: Never copy env files
                '.DS_Store',
                'web-crush.config.json',
                'package.json',
                'package-lock.json',
                'README.md',
                'LICENSE',
                ...config.exclude      // User defined exclusions
            ],
            absolute: false,
            dot: true // Includes .htaccess, .well-known, etc.
        });
    } catch (e) {
        console.error(chalk.red(`❌ Scan Error: ${e.message}`));
    }

    if (config.verbose) console.log(chalk.gray(`   Found ${entries.length} files.`));

    // 4. PROCESS LOOP
    // We loop once. If it's code, we crush. If not, we copy.
    for (const file of entries) {
        const ext = path.extname(file).toLowerCase();
        const srcPath = path.join(currentDir, file);
        const destPath = path.join(destDir, file);

        try {
            // HTML
            if (ext === '.html') {
                const content = await fs.readFile(srcPath, 'utf8');
                const result = await minifyHtml(content, {
                    collapseWhitespace: true, removeComments: true, minifyCSS: true, minifyJS: true
                });
                await fs.outputFile(destPath, result);
                console.log(chalk.green(`   ⚡ HTML: ${file}`));
            
            // CSS
            } else if (ext === '.css') {
                const content = await fs.readFile(srcPath, 'utf8');
                const output = new CleanCSS({ level: 2 }).minify(content);
                await fs.outputFile(destPath, output.styles);
                console.log(chalk.blue(`   🎨 CSS:  ${file}`));

            // JS
            } else if (ext === '.js') {
                const content = await fs.readFile(srcPath, 'utf8');
                const result = await minifyJs(content, {
                    // 👈 INTEGRATED: Uses config to decide on console.logs
                    compress: { drop_console: config.dropConsole }, 
                    mangle: { toplevel: true }
                });
                await fs.outputFile(destPath, result.code);
                console.log(chalk.yellow(`   🤖 JS:   ${file}`));

            // EVERYTHING ELSE (Passthrough)
            } else {
                await fs.copy(srcPath, destPath);
                if (config.verbose) console.log(chalk.gray(`   📦 Copy: ${file}`));
            }

        } catch (e) {
            console.log(chalk.red(`   ❌ Error on ${file}: ${e.message}`));
        }
    }

    console.log(chalk.hex('#FF4D4D').bold(`\n🚀 DONE. Deployed to /${config.outDir}\n`));
}

run();