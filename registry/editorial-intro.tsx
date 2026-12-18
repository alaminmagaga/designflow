// DesignFlow original source, MIT. Uses React and project semantic tokens.
import type { ReactNode } from "react"
export function EditorialIntro({title, description, image, action}: {title: string; description: string; image?: ReactNode; action: ReactNode}) {
  return <section className="grid overflow-hidden rounded-lg bg-muted text-foreground md:grid-cols-[1.2fr_0.8fr]">
    <div className="flex min-w-0 flex-col items-start justify-center gap-4 p-6 md:p-12">
      <h1 className="text-4xl font-semibold tracking-tight md:text-6xl">{title}</h1>
      <p className="max-w-prose text-muted-foreground">{description}</p>{action}
    </div>
    {image && <div className="min-w-0 [&_img]:h-full [&_img]:w-full [&_img]:object-cover">{image}</div>}
  </section>
}
