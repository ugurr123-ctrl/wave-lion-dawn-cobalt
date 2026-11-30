# Floria monetization rollout — 30 November 2026

Implemented: native RevenueCat subscription flow, store-localized prices, restore, management link, entitlement expiry, no local demo unlock. AdMob banner plugins registered on Android and iOS; UMP consent checked before requesting ads; nonpersonalized ads only. Ads remain OFF unless VITE_FLORIA_ADS_ENABLED=true. Unknown age and under-18 profiles receive no ad requests. Health records are not provided to either SDK.

AdMob ugurr123@gmail.com:
- Android app: ca-app-pub-1265611390628500~1248085094
- Android banner: ca-app-pub-1265611390628500/8198518122
- iOS app: ca-app-pub-1265611390628500~6648139448
- iOS banner: ca-app-pub-1265611390628500/4896074078
- Existing Android unit 3004923855 is APP OPEN, not banner; do not use it as banner.
- Payment profile incomplete; dashboard explicitly says app reviews wait for payment details.
- iOS store ID 6834480034 not yet found by AdMob search; iOS app created unlinked. Link after storefront becomes searchable.

Before enabling sales:
1. Sign in/create RevenueCat account. No account or credentials have been created by Codex.
2. Create Floria project, iOS/Android apps com.floria.cycle, premium entitlement and default offering.
3. Store auto-renewable subscriptions (suggested IDs): floria.premium.weekly, floria.premium.monthly, floria.premium.yearly. Attach to premium entitlement and weekly/monthly/annual offering packages. Only package types supported by UI are displayed. Existing proposed TRY prices were 50/99/499; final store tiers must be confirmed before publishing.
4. Complete Apple paid apps agreement, tax/banking, Google merchant setup. User must approve binding terms and supply private financial details in the actual service.
5. Configure store credentials in RevenueCat; set PUBLIC SDK keys (not server keys) in Codemagic VITE_REVENUECAT_IOS_API_KEY / VITE_REVENUECAT_ANDROID_API_KEY. No keys are committed.
6. In-App Purchase capability is enabled in Xcode project. Native IPA/AAB not compiled or uploaded for this change yet.

Before enabling ads:
1. Complete AdMob payment profile, store linking and app-ads.txt publisher authorization on floria.business.
2. Configure/publish UMP messages (including required regional privacy choices), verify consent UI on physical devices.
3. Update hosted privacy policy, App Store privacy and Play data safety/ads declarations for actual Google Mobile Ads and RevenueCat SDK collection. Current old Data Not Collected declaration must not be retained for monetized build.
4. Set VITE_FLORIA_ADS_ENABLED=true only after those steps.

Verification required before release: sandbox purchase/cancel/pending/restore/refund/expiry on both stores; background/resume state; premium removes banner; consent accepted/rejected/reopened; real layout/banner on iPhone/iPad/Android. Browser tests cannot verify StoreKit or actual ad delivery.

Until products exist, guide/PDF stay accessible and the premium screen reports that sales are coming soon. No existing local records are locked, uploaded or deleted.

RevenueCat project created 30 November: 493ab3b6 (Floria). Entitlement floria_premium (entl4b5767b107), default offering ofrngbca4e7407c. Three Test Store products weekly/monthly/yearly created and attached. These are test products, not Apple/Google sales. Email unconfirmed. iOS real-store configuration blocked by required In-App Purchase p8 key/Key ID/Issuer ID; no existing Apple IAP keys (Active 0). Apple key page prepared at /access/integrations/api/subs. No server credential created or transmitted. No live SDK keys configured.

Apple IAP key upload explicitly approved and completed 30 November 2026. RevenueCat app app7738d96241, com.floria.cycle, credentials visibly VALID. Secret p8 kept out of repository and logs; source remains Downloads only, uploaded to RevenueCat with user approval. SDK public key: appl_MpzmHqYaTXmspLrDXyMEwvliFoH (public client key, not a server key). No live environment key enabled yet.
Apple subscription group 22645263 (Floria Premium), Turkish group localization saved. All subscriptions are at SAME level 1, with Turkish names and descriptions:
- monthly floria.premium.monthly, Apple 6841013912, RevenueCat prodfe413073eb
- yearly floria.premium.yearly, Apple 6841014557, RevenueCat prodc762371aec
- weekly floria.premium.weekly, Apple 6841015087, RevenueCat prodff068e6017
All three attached to floria_premium entitlement and mapped to corresponding monthly/annual/weekly packages in default offering. Apple statuses Prepare for Submission. No price/availability/review screenshot configured; no subscription submitted for review or published. First subscriptions require a NEW app version.
Remaining concrete blocker checked: Apple Business says legal entity must be updated BEFORE Paid Apps Agreement; Paid Apps Agreement NEW. Edit Legal Entity shows Address 1 INVALID, State/Province empty. Form left open unmodified for user. Do not invent address or submit legal/financial information without user supplying/authorizing it. RevenueCat email still unconfirmed. Optional App Store Connect product import API credentials have NOT been uploaded; manual product mapping completed without broadening API access.
