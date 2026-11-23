import { Link } from 'react-router-dom';
import atticaLogo from '../../assets/attica2.png';
import { focusRing } from '../ui/classes';

/** The two-pane frame the sign-up and login screens share. */
export default function AuthShell({
  image,
  imageAlt,
  headline,
  summary,
  title,
  switchPrompt,
  switchLabel,
  switchTo,
  footer,
  children,
}) {
  return (
    <div className="design-root flex min-h-screen overflow-hidden bg-surface-page">
      <div className="relative hidden overflow-hidden lg:flex lg:w-[45%]">
        <img src={image} alt={imageAlt} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-surface-inverse/70" />
        <div className="relative z-10 flex w-full flex-col justify-between p-page">
          <Link to="/" className={`w-fit rounded-control ${focusRing}`}>
            <img src={atticaLogo} alt="Attica" className="h-10 w-auto brightness-0 invert" />
          </Link>
          <div className="mb-section">
            <h2 className="text-page-title text-content-inverse">{headline}</h2>
            <p className="mt-inline max-w-md text-body text-content-inverse">{summary}</p>
          </div>
        </div>
      </div>

      <main className="flex w-full items-center justify-center bg-surface-card px-page py-section lg:w-[55%]">
        <div className="w-full max-w-lg">
          <Link to="/" className={`mb-section block w-fit rounded-control lg:hidden ${focusRing}`}>
            <img src={atticaLogo} alt="Attica" className="h-10 w-auto" />
          </Link>

          <div className="mb-section">
            <h1 className="text-page-title text-content-primary">{title}</h1>
            <p className="mt-inline text-body text-content-muted">
              {switchPrompt}{' '}
              <Link to={switchTo} className={`rounded-control text-label text-content-primary underline ${focusRing}`}>
                {switchLabel}
              </Link>
            </p>
          </div>

          {children}

          {footer && <p className="mt-section text-center text-caption text-content-muted">{footer}</p>}
        </div>
      </main>
    </div>
  );
}
