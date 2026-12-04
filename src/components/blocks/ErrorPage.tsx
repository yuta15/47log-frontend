import type { ReactNode } from 'react'
import { Link } from 'react-router'
import Container from '@/components/elements/Container'

type ErrorPageProps = {
  title: string
  description?: string
  actions?: ReactNode
  homeNavigation?: 'document' | 'router'
}

const homeLinkClassName =
  'rounded-sm text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring'

export default function ErrorPage({
  title,
  description,
  actions,
  homeNavigation = 'document',
}: ErrorPageProps) {
  return (
    <main className="flex flex-1 items-center py-8">
      <Container className="flex flex-col items-center gap-4 text-center">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {description && (
          <p className="max-w-form text-muted-foreground">{description}</p>
        )}
        {actions ??
          (homeNavigation === 'router' ? (
            <Link to="/" className={homeLinkClassName}>
              トップページへ戻る
            </Link>
          ) : (
            <a href="/" className={homeLinkClassName}>
              トップページへ戻る
            </a>
          ))}
      </Container>
    </main>
  )
}
