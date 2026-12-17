# Security

Report vulnerabilities privately via the repository owner's contact route or GitHub private vulnerability reporting if enabled. Do not post private keys, credentials, private screenshots or exploit data from real projects. Include a minimal synthetic reproduction.

Standard approval is a workflow record, not reviewer authentication. Enforced approval verifies detached Ed25519 signatures against an independently controlled policy. See [Trust and evidence](docs/trust-and-evidence.md). A local process with the same privileges as the reviewer or trusted CI can bypass a local tool; never allow an agent access to signing keys or authority configuration. Use a reviewed, pinned verifier in separate protected CI and require independent human PR review. Studio is localhost-only, not an authenticated service; do not expose it through a tunnel.

No automated design or accessibility heuristic is a compliance certification.
