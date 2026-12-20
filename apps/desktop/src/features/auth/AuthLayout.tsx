import type { ReactNode } from 'react';
import { es } from '../../i18n/es';
import { Logo } from '../../ui/watercolor/Logo';
import { SignInIllustration } from '../../ui/watercolor/Details';

/** The cream panel keeps its own colors in both themes: it is the illustration's paper. */
const PAPER = 'bg-[#F4EEE3] text-[#2B2620]';
const BODY_TEXT = 'text-[#4A4238]';

/** Sign-in family of screens: the terraces illustration on the left, the form on the right. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex h-screen bg-bg text-fg">
      <section
        className={`relative hidden min-w-0 flex-1 flex-col justify-between overflow-hidden p-12 min-[1000px]:flex ${PAPER}`}
      >
        <SignInIllustration />
        <div className="relative flex items-center gap-2.5">
          <Logo size={30} />
          <span className="text-xl font-bold tracking-wide">{es.app.name}</span>
        </div>
        <div className="relative max-w-sm">
          <h1 className="mb-2.5 text-[34px] font-bold leading-10">{es.auth.tagline}</h1>
          <p className={`text-[15px] leading-6 ${BODY_TEXT}`}>{es.auth.taglineBody}</p>
        </div>
      </section>
      <section className="flex min-w-0 flex-1 items-center justify-center overflow-y-auto p-12">
        {children}
      </section>
    </main>
  );
}
