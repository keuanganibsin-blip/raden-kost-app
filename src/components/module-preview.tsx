import type * as React from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowRight, type LucideIcon } from 'lucide-react'

import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'

/** Preview page for modules that are scheduled in the roadmap (PLAN.md). */
export function ModulePreview({
  title,
  subtitle,
  icon: Icon,
  stage,
  features,
  children,
}: {
  title: string
  subtitle: string
  icon: LucideIcon
  stage: string
  features: string[]
  children?: React.ReactNode
}) {
  return (
    <div className="mx-auto max-w-content">
      <PageHeader title={title} subtitle={subtitle} />
      {children}
      <section className="mt-5 overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="flex items-center gap-4 bg-[#0f1b3d] p-5 text-white">
          <span className="grid size-12 place-items-center rounded-xl bg-[#e0b34a] text-[#0f1b3d]">
            <Icon className="size-6" />
          </span>
          <div>
            <div className="text-xs font-semibold tracking-wider text-[#e0b34a] uppercase">{stage}</div>
            <div className="text-lg font-bold">Modul {title} sedang disiapkan</div>
          </div>
        </div>
        <ul className="grid gap-x-6 gap-y-2 p-5 text-sm sm:grid-cols-2">
          {features.map((f) => (
            <li key={f} className="flex gap-2">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#e0b34a]" aria-hidden="true" />
              {f}
            </li>
          ))}
        </ul>
        <div className="border-t p-4">
          <Button variant="outline" asChild>
            <Link to="/front-desk">
              Kembali ke Front Desk <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
