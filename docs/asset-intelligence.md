# Visual asset intelligence (v1.9)

Visual assets should communicate meaningful product information, not decorate a generic layout. DesignFlow adds project-specific asset planning, a curated source registry, optional local optimization, provenance records, and integrity checks from design through production. It does not automatically search, download, generate, or license images.

## Plan assets deliberately

```sh
designflow asset-catalog
designflow asset-plan --subject "Rural community service directory"
```

The offline plan adapts to the product profile and actual creative brief. It returns suggested search questions, an original generation prompt and sources. Select authentic photographs when real context matters, meaningful diagrams when explanation matters, and consistent icons where they improve comprehension. For dense data, productivity and form workflows, an imagery-free treatment can be the best choice.

The curated 11-entry registry contains project-owned/user-provided visuals, original generated visuals, [Unsplash](https://unsplash.com/license), [Pexels](https://www.pexels.com/license/), [Pixabay](https://pixabay.com/service/license-summary/), [Openverse](https://docs.openverse.org/), [Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia), [Lucide](https://lucide.dev/license), [Heroicons](https://github.com/tailwindlabs/heroicons), [Tabler Icons](https://github.com/tabler/tabler-icons), and [Phosphor](https://github.com/phosphor-icons/core). These are discovery recommendations, not independent permission grants. Verify the actual asset page, author, license, release, restrictions, attribution, releases/consent, applicable API terms, and rights of identifiable people and brands. Openverse is a discovery index, not the license authority. Review icon library notices per release. Do not copy protected branded interfaces or represent generated people/images as real participants or events.

Use an authorized image-generation tool with the plan prompt and approved art direction (e.g. local generator or an agent's image tool). Explicitly approve sensitive uploads, follow the tool terms, preserve actual generation details, and independently inspect every image. DesignFlow does not invoke generators.

## Enable and fill boards

New full-pipeline projects enable asset evidence by default. Existing projects use `designflow asset-enable` before direction approval (configuration changes require reapproval). At initialization `--asset-mode optional` explicitly disables this new gate; optional component mode defaults asset mode to optional.

Create the actual responsive direction folders, then:

```sh
designflow asset-init direction
designflow asset-inspect .designflow/directions/a/assets/service.jpg
```

The board .designflow/asset-direction.json contains one visual strategy per direction. Complete visualAnchor, rationale, iconFamily (none, owned, lucide, heroicons, tabler or phosphor), and status reviewed. An imagery-free direction may have no assets; explain the actual content-led design. If using multiple or different icon families, document iconMixReason. Do not force decorative images into the design.

Register actual local assets, not invented URLs or mock approvals. Example below is illustrative; obtain real values with asset-inspect:

```json
{
  "id": "service-photo",
  "target": "a",
  "kind": "photo",
  "source": "owned",
  "status": "reviewed",
  "creator": "Actual photographer",
  "license": "Project-owned",
  "originUrl": null,
  "licenseUrl": null,
  "permission": "Document actual permission for the intended use.",
  "rightsNotes": "Record model consent, usage restrictions and third-party rights.",
  "usage": "Explain where and why the image is used.",
  "visualFit": "Explain how the crop, subject and style support the approved hierarchy and audience.",
  "attribution": "",
  "attributionReason": "Document why visible attribution is not required.",
  "decorative": false,
  "alt": "A person receiving assistance at a community service desk",
  "files": [
    {"path": ".designflow/directions/a/assets/service.jpg", "sha256": "ACTUAL_64_HEX_DIGEST"}
  ]
}
```

Supported kinds: photo, illustration, diagram, icon, logo. For third-party sources provide actual HTTPS originUrl and licenseUrl. For generated assets include generator, prompt, and disclosure describing synthetic origin and appropriate user-facing labeling. Use exact descriptive alt text or explicitly decorative empty alt. Add registered responsive variants to files (each path/checksum; at most eight). Each asset must be used in a reviewed local preview. Remove unused candidates from preview folders or store research-only references separately.

Use the stable marker and actual relative asset URL:

```html
<img data-designflow-asset="service-photo" src="assets/service.jpg"
     srcset="assets/service-small.webp 480w, assets/service.jpg 1200w"
     sizes="(max-width: 600px) 100vw, 600px"
     alt="A person receiving assistance at a community service desk"
     width="1200" height="800">
```

Register every variant. Use a local relative URL without query/fragment; no remote hotlinks or data URI images. Decoratively marked CSS background images are supported by the rendered audit; local files must be registered. The initial static check is limited to markup/files; it is not a CSS parser. Inline SVG/icon components, fonts, videos, CSS drawings, canvas and dynamically composed maps/data visualizations are outside file-based verification; document their provenance and interaction/accessibility in the component/design specification. SVG files are limited to small static vectors without common active/external constructs; still inspect and sanitize actual source. GIF, AVIF and other formats must be converted to supported static PNG/JPEG/WebP/SVG for this version.

```sh
designflow asset-check direction
designflow critic-capture direction
designflow studio
```

Human direction approval remains independent. After selection, create the separate specification board with asset-init specification, re-register selected/refined local files under .designflow/prototype, and set target to prototype. This avoids editing an approved direction board. A changed selected direction requires asset-rebase specification and another review. Complete the approved specification asset board before critic capture because the board changes its fingerprint. Use asset-check specification, validate and Studio before human specification approval.

## Optional non-destructive optimization

```sh
# Explicitly install after reviewing dependency and obtaining authorization:
npm install -D sharp
designflow asset-optimize .designflow/prototype/assets/service.jpg --out .designflow/prototype/assets/service-small.webp --width 480 --quality 82
```

The optional Sharp adapter uses a local project installation; it rotates according to source orientation, downsizes without enlargement, converts to WebP and strips default metadata. It does not overwrite input/output, download dependencies, auto-edit asset records or approve anything. Review visual crop/quality, rights and metadata needs manually, then register the output checksum. See [Sharp resize](https://sharp.pixelplumbing.com/api-resize/) and [output](https://sharp.pixelplumbing.com/api-output/). Without Sharp, use any authorized local optimizer. asset-inspect reports file bytes/dimensions, warns about oversized images and enforces bounded input. JPEG/WebP header dimensions are not a full decode; real browser loading is checked later.

## Production verification

Copy reviewed files into scoped sourcePaths and use the same stable marker/alt. Add intentional optimized variants to the specification and reapprove before implementation. Run browser-audit on all representative routes, then asset-check implementation, audit, validate and human approval. The browser audit checks sampled visible img and CSS URL backgrounds; matches observed same-origin HTTP image response bytes against the reviewed hashes, verifies that rendered bytes are in scoped production source, checks markers and alt, and reports potential upscaling/payload issues. It does not refetch images or retain source URLs in the asset metrics. Use static local image responses with Content-Length (for bounded hashing); missing/unverified response bodies fail the asset gate. Test lazy content and hidden states separately; all registered assets must appear in representative captures. The browser evidence has bounded sample and payload limits; choose representative routes or reduce excess assets. The check assumes trustworthy project source/CI; it cannot prove origin authenticity, consent, subjective visual relevance or every runtime state.

The asset board and bytes are hash-bound, and changed files invalidate previous approvals. New cycles archive boards. The three MCP tools asset_catalog, asset_plan and asset_check are read-only. Studio shows asset review details and raster thumbnails. No API key is required for core asset intelligence.
