/**
 * Shared classification of FlyEnv references that a community build must not
 * rewrite. Both the English audit (scripts/community-branding-test.ts) and the
 * all-locale audit (scripts/community-locale-branding-test.ts) read this map, so
 * the policy has exactly one definition.
 *
 * B = upstream attribution, official licensing terms, or upstream documentation.
 * C = technical identifiers: helper binary names, certificate names, shell
 *     integration scripts, internal compatibility keys.
 *
 * A message may also brand its own product-identity occurrence in place while the
 * technical occurrence stays FlyEnv; see BRANDED_WITHIN_TECHNICAL_MESSAGE.
 */
export type RetainedClassification = 'B' | 'C'

export const RETAINED_FLYENV_REFERENCES: Record<string, RetainedClassification> = {
  'ai.brewNotInstall': 'B',
  'appLog.processListFail': 'C',
  'base.helperBinaryMissing': 'C',
  'base.needInstallHelperTips': 'C',
  'host.sslTips': 'C',
  'licenses.communityNoLicenseNotice': 'B',
  'licenses.description': 'B',
  'licenses.howToObtain.description': 'B',
  'licenses.howToObtain.methods.0.description': 'B',
  'licenses.howToObtain.methods.1.description': 'B',
  'licenses.howToObtain.methods.2.description': 'B',
  'licenses.oauthSuccessMessage': 'B',
  'licenses.restrictions.title': 'B',
  'licenses.trialExpiredTips': 'B',
  'menu.helperInstallTitle': 'C',
  'setup.flyenvHelper': 'C',
  'setup.flyenvHelperFixSuccess': 'C',
  'setup.flyenvHelperInstallFailTips': 'C',
  'setup.windowsPrivilege.operations.shellRuntime': 'C',
  'versionmanager.noBrewFound': 'B'
}

export const BRANDED_WITHIN_TECHNICAL_MESSAGE: Record<string, string> = {
  'base.helperBinaryMissing':
    'FlyEnv Helper is missing. Please reinstall EnvHarbor Community or repair the Helper.'
}
