// Builds release-community/RELEASE-NOTES.md from the version and source identity.
// Plain Node, no dependencies: it runs after packaging, in CI and locally.
import { writeFileSync } from 'node:fs'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const version = process.env.RELEASE_VERSION || pkg.version
const commit = process.env.SOURCE_COMMIT || 'unknown'
const tagState = process.env.TAG_STATE || 'unknown'

const body = [
  `EnvHarbor Community ${version}`,
  '',
  'A free, independent, Docker-optional Windows development environment with native',
  'Redis, PHP, Nginx, Apache, Caddy, FrankenPHP, MySQL, PostgreSQL, MongoDB and Node tooling.',
  '',
  '## Download',
  '',
  '- `EnvHarbor-Community-Setup-*.exe` - NSIS installer',
  '- `EnvHarbor-Community-Portable-*.exe` - portable build, data kept beside the executable',
  '',
  '## Verify before running',
  '',
  'Both executables are unsigned. Compare them against `SHA256SUMS.txt`:',
  '',
  '```',
  'Get-FileHash -Algorithm SHA256 EnvHarbor-Community-Setup-*.exe',
  '```',
  '',
  'A matching checksum confirms the file arrived intact. It does not prove who built it:',
  'checksums are not publisher authentication. Expect Windows SmartScreen to warn about',
  'an unsigned executable from a low-reputation publisher. That warning is expected for',
  'an unsigned build; do not disable Windows security to get past it.',
  '',
  '## What is attached',
  '',
  '- `SHA256SUMS.txt` - checksums of the two executables',
  '- `LICENSE` - the project licence',
  '- `THIRD_PARTY_NOTICES.md` - third-party notices',
  '- `license-inventory.md` - dependency licence inventory',
  '- `sbom.spdx.json` - SPDX SBOM generated from the release dependency tree',
  '- `release-evidence.txt` - source commit, toolchain versions and artifact checksums',
  '- `known-issues.md` - known limitations of this build',
  '',
  'The same notices ship inside the application under `resources/legal/`.',
  '',
  '## Notes',
  '',
  `- Source commit: ${commit}`,
  `- Tag state: ${tagState}`,
  '- Signing: none. This build is unsigned; no publisher identity is claimed.',
  '- Updates: this build has no update service and never polls an upstream feed.',
  '- Feedback: reports are exported to a local file; nothing is submitted to a remote service.',
  ''
].join('\n')

writeFileSync('release-community/RELEASE-NOTES.md', body)
console.log('wrote release-community/RELEASE-NOTES.md')
