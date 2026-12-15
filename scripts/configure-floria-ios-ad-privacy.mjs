import { readFile, writeFile } from 'node:fs/promises';

// Pin the SwiftPM SDK to the first version that supports the coarse-location opt-out.
// Keep the opt-out below; removing it would change production ad privacy.
const manifest = new URL('../node_modules/@capacitor-community/admob/Package.swift', import.meta.url);
const currentSDK = 'swift-package-manager-google-mobile-ads.git", exact: "13.11.0"';
const expectedSDK = 'swift-package-manager-google-mobile-ads.git", exact: "13.12.0"';
const manifestSource = await readFile(manifest, 'utf8');
const oldPins = manifestSource.split(currentSDK).length - 1;
const newPins = manifestSource.split(expectedSDK).length - 1;
if (oldPins === 1 && newPins === 0) {
  await writeFile(manifest, manifestSource.replace(currentSDK, expectedSDK));
} else if (oldPins !== 0 || newPins !== 1) {
  throw new Error('Unexpected AdMob SwiftPM SDK version. Review the Floria iOS privacy pin.');
}

// The plugin owns SDK startup; apply these settings before it starts the SDK.
const file = new URL('../node_modules/@capacitor-community/admob/ios/Sources/AdMobPlugin/AdMobPlugin.swift', import.meta.url);
const hook = '        MobileAds.shared.start { _ in';
const settings = '        MobileAds.shared.requestConfiguration.setPublisherFirstPartyIDEnabled(false)\n'
  + '        MobileAds.shared.requestConfiguration.coarseLocationCollectionEnabled = false\n';
const source = await readFile(file, 'utf8');
if (source.split(hook).length !== 2) throw new Error('Unexpected AdMob SDK startup. Review Floria’s privacy configuration.');
if (!source.includes(settings + hook)) await writeFile(file, source.replace(hook, settings + hook));
