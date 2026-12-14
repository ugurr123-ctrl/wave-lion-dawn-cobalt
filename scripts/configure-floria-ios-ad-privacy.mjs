import { readFile, writeFile } from 'node:fs/promises';

// The plugin owns SDK startup; apply these settings before it starts the SDK.
const file = new URL('../node_modules/@capacitor-community/admob/ios/Sources/AdMobPlugin/AdMobPlugin.swift', import.meta.url);
const hook = '        MobileAds.shared.start { _ in';
const settings = '        MobileAds.shared.requestConfiguration.setPublisherFirstPartyIDEnabled(false)\n'
  + '        MobileAds.shared.requestConfiguration.coarseLocationCollectionEnabled = false\n';
const source = await readFile(file, 'utf8');
if (source.split(hook).length !== 2) throw new Error('Unexpected AdMob SDK startup. Review Floria’s privacy configuration.');
if (!source.includes(settings + hook)) await writeFile(file, source.replace(hook, settings + hook));
