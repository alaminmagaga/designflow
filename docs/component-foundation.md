# Component-first foundation
New CLI projects with required component intelligence now require a draft and review of the component foundation before direction approval. Existing projects opt in via foundation-enable; existing approvals become stale. No framework migration or package installation is automatic.

```sh
designflow foundation-catalog
designflow foundation-plan --stack react --style tailwind
designflow foundation-init --stack react --style tailwind
designflow foundation-check
designflow registry-inspect --file .designflow/registry-evidence/button.json
```

React/Tailwind defaults to shadcn + one primitive family (Base UI, or existing Radix/React Aria). HTML/Django/Bootstrap and Vue/Svelte remain supported without forced React migration. Catalog access classifications distinguish open source, mixed, item-specific and commercial sources. Do not redistribute paid assets. The foundation is a direction-level decision; the existing specification/implementation component contract remains mandatory and verifies actual approved token mappings, state coverage and package resolution.

Review exact versions/commits, upstream terms, transitive dependencies, and original visual adaptation. Record local registry JSON snapshots under .designflow/registry-evidence and inspect them. Inspection is inert, not an installer or security certification. Keep reviewed registry snapshots, source and build output inside isolated design artifacts; do not touch production source before specification approval. Each direction records digest, real component composition, interaction evidence and originality. For non-native foundations include actual source files and build evidence. The gate hashes its reviewed board/snapshots and direction artifacts; stale source blocks approval. It cannot independently prove runtime imports, source authenticity, legal rights or aesthetics. Inspect screenshots, package locks and interaction tests.

The native read-only MCP exposes catalog, plan, check and snapshot inspection; shadcn MCP is an optional external provider. Review source and permissions before configuring or executing it; it can write/install, so use only on an isolated preview until production approval. Original MIT registry items in registry/ can be built using an explicitly reviewed shadcn CLI and hosted by the user; no live registry is provisioned.
