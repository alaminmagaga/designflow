# Consumer CI
Add a trusted check after setting up Node and installing the reviewed DesignFlow version. Example:
```yaml
name: Design review
on: [pull_request]
jobs:
  gate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
      - run: npx --no-install designflow gate implementation
```
This verifies recorded hashes, not human identity. Require a human PR review, dismiss stale reviews, protect configuration and CI from self-authored weakening, and use a trusted check definition where possible. Limit required checks to UI-changing PRs or use an independently enforced scoped policy. Never use pull_request_target to execute untrusted fork code with secrets. Commit generated evidence and approval state only if safe to share. Do not commit private user data, credentials or screenshots containing sensitive information.
