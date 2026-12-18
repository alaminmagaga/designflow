// DesignFlow original source, MIT. Use actual counts, explicit denominator and units.
export function LabeledCounts({title, rows, maximum}: {title: string; rows: {label: string; value: number}[]; maximum: number}) {
  if (!Number.isFinite(maximum) || maximum <= 0 || rows.some(r => !Number.isFinite(r.value) || r.value < 0 || r.value > maximum)) throw new Error("Invalid count range")
  return <section className="space-y-4">
    <h2 className="text-xl font-semibold">{title}</h2>
    {rows.map(({label,value},i)=><div className="grid grid-cols-[minmax(5rem,1fr)_2fr_3rem] items-center gap-3" key={i}>
      <span>{label}</span><meter className="w-full" min={0} max={maximum} value={value} aria-label={label}/><span className="text-right tabular-nums">{value}/{maximum}</span>
    </div>)}
  </section>
}
