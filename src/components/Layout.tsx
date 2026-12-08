import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Building2,
  Factory,
  Briefcase,
  Calculator,
  ChevronDown,
  ChevronRight,
  Github,
  Globe,
  Home,
  Library,
  Linkedin,
  ListChecks,
  Menu,
  Notebook,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, matchPath, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { resolveCanonicalPath } from '@/data/navigationTree';
import { getPlainDisplayName } from '@/data/simpleGuides';
import { DEVELOPERS } from '@/lib/siteConfig';
import { BookmarksDrawer } from './BookmarksDrawer';
import { GoogleSignIn } from './GoogleSignIn';
import { UserCountButton } from './UserCountButton';
import { LiveNowButton, LivePresencePing } from './LiveNow';
import { PlantBackdrop } from './PlantBackdrop';
import { CursorDotField } from './CursorDotField';
import { SEMESTER_NOTES, semesterNote } from '@/data/semesterNotes';
import { SiteFeedbackForm } from './SiteFeedbackForm';
import { SearchModal } from './SearchModal';
import { SuggestInstrumentModal } from './SuggestInstrumentModal';

const SIDEBAR_WIDTH_KEY = 'instrument-ai:sidebar-width';
const DEFAULT_SIDEBAR_WIDTH = 230;
const MIN_SIDEBAR_WIDTH = 200;
const MAX_SIDEBAR_WIDTH = 360;

function clampSidebarWidth(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SIDEBAR_WIDTH;
  return Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, Math.round(value)));
}

function readStoredSidebarWidth(): number {
  try {
    const raw = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    if (!raw) return DEFAULT_SIDEBAR_WIDTH;
    return clampSidebarWidth(Number(raw));
  } catch {
    return DEFAULT_SIDEBAR_WIDTH;
  }
}

function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <img
      src="/brand.png"
      width={size}
      height={size}
      alt=""
      className="size-8 shrink-0 rounded-md object-cover"
    />
  );
}

const MAIN_LINKS = [
  { id: 'home', label: 'Home', path: '/', icon: Home },
  { id: 'learn', label: 'Learn', path: '/learn', icon: BookOpen },
  { id: 'companies', label: 'Companies', path: '/companies', icon: Building2 },
  { id: 'interview', label: 'Interview Prep', path: '/interview', icon: Briefcase },
  { id: 'toolbox', label: 'Toolbox', path: '/toolbox', icon: Calculator },
];

const MORE_LINKS = [
  { label: 'Automation & PLC', to: '/automation' },
  { label: 'Plant diagrams', to: '/applications' },
  { label: 'Signal chain', to: '/electronics' },
  { label: 'Full syllabus notes', to: '/roadmap' },
  { label: 'Knowledge graph', to: '/roadmap?view=graph' },
  { label: 'Subject simulator', to: '/roadmap?view=simulator' },
];

function buildPlainBreadcrumb(pathname: string): { label: string; to?: string }[] {
  if (pathname === '/') return [{ label: 'Home' }];
  if (pathname.startsWith('/learn')) return [{ label: 'Learn' }];
  if (pathname.startsWith('/companies')) return [{ label: 'Companies' }];
  if (pathname.startsWith('/browse') || pathname.startsWith('/instrumentation')) {
    return [{ label: 'Browse' }];
  }
  if (pathname.startsWith('/interview')) return [{ label: 'Interview Prep' }];
  if (pathname.startsWith('/toolbox')) return [{ label: 'Toolbox' }];
  if (pathname.startsWith('/automation/ladder')) {
    return [{ label: 'Automation', to: '/automation' }, { label: 'Ladder simulator' }];
  }
  if (pathname.startsWith('/automation')) return [{ label: 'Automation' }];
  if (pathname.startsWith('/applications')) return [{ label: 'Plant diagrams' }];
  if (pathname.startsWith('/electronics')) return [{ label: 'Signal chain' }];
  if (pathname.startsWith('/roadmap')) return [{ label: 'Full syllabus notes' }];
  if (pathname.startsWith('/resources')) return [{ label: 'Resources' }];
  if (pathname.startsWith('/quizzy')) return [{ label: 'Quizzy' }];
  if (pathname.startsWith('/notes')) {
    const note = semesterNote(pathname.split('/')[2]);
    return note ? [{ label: 'Notes' }, { label: note.label }] : [{ label: 'Notes' }];
  }
  return [{ label: 'Instruplexity' }];
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { feedbackDone } = useAuth();
  const { theme, toggleTheme, setSearchOpen, bookmarks, setBookmarksOpen } = useApp();
  const [moreOpen, setMoreOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);

  const [sidebarWidth, setSidebarWidth] = useState<number>(readStoredSidebarWidth);
  const [isResizing, setIsResizing] = useState(false);

  const desktopSuggestBtnRef = useRef<HTMLButtonElement | null>(null);
  const mobileMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const activeSuggestTriggerRef = useRef<HTMLElement | null>(null);

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.pathname.startsWith('/notes')) setNotesOpen(true);
  }, [location.pathname]);

  const instMatch = matchPath('/instrument/:instrumentId', location.pathname);
  const activeInstrumentId = instMatch?.params.instrumentId;
  const canonicalPath = activeInstrumentId ? resolveCanonicalPath(activeInstrumentId) : undefined;

  const updateSidebarWidth = useCallback((nextWidth: number) => {
    const clamped = clampSidebarWidth(nextWidth);
    setSidebarWidth(clamped);
    try {
      localStorage.setItem(SIDEBAR_WIDTH_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    setIsResizing(true);

    const prevSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';

    const onMove = (moveEvt: PointerEvent) => {
      updateSidebarWidth(startWidth + (moveEvt.clientX - startX));
    };

    const onUp = () => {
      setIsResizing(false);
      document.body.style.userSelect = prevSelect;
      document.body.style.cursor = prevCursor;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileMenuOpen) setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  const isNavActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const fallbackCrumbs = canonicalPath ? null : buildPlainBreadcrumb(location.pathname);

  const openSuggestFromSidebar = (isMobileDrawer: boolean) => {
    activeSuggestTriggerRef.current = isMobileDrawer
      ? mobileMenuBtnRef.current
      : desktopSuggestBtnRef.current;
    if (isMobileDrawer) setMobileMenuOpen(false);
    setSuggestOpen(true);
  };

  const renderSidebarContents = (onNavigate?: () => void) => {
    const isMobileDrawer = Boolean(onNavigate);
    return (
      <div className="flex h-full flex-col justify-between overflow-y-auto px-2 py-4">
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-2 px-1.5">
            <Link
              to="/"
              onClick={onNavigate}
              className="flex min-w-0 items-center gap-2.5 font-[family-name:var(--font-display)] text-[20px] font-semibold tracking-[-0.03em] text-[var(--st-on)]"
            >
              <BrandMark size={32} />
              <span className="truncate">Instruplexity</span>
            </Link>
            {onNavigate && (
              <button
                type="button"
                onClick={onNavigate}
                aria-label="Close navigation menu"
                className="icon-btn"
              >
                <X className="size-5" />
              </button>
            )}
          </div>

          <nav aria-label="Main navigation" className="space-y-1">
            {MAIN_LINKS.map((item) => {
              const Icon = item.icon;
              const active = isNavActive(item.path);
              return (
                <Link
                  key={item.id}
                  to={item.path}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2.5 text-[16px] transition ${active
                    ? 'border-[var(--st-accent)]/60 bg-[var(--st-3)] font-semibold text-[var(--st-on)]'
                    : 'border-transparent font-normal text-[var(--st-on-var)] hover:bg-[var(--st-2)] hover:text-[var(--st-on)]'
                    }`}
                >
                  <Icon
                    className={`size-[18px] shrink-0 ${active ? 'text-[var(--st-accent-text)]' : ''}`}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}

            <button
              ref={!isMobileDrawer ? desktopSuggestBtnRef : undefined}
              type="button"
              onClick={() => openSuggestFromSidebar(isMobileDrawer)}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-transparent px-2.5 py-2.5 text-left text-[16px] font-normal leading-snug text-[var(--st-on-var)] transition hover:bg-[var(--st-2)] hover:text-[var(--st-on)]"
            >
              <Plus className="size-[18px] shrink-0" />
              <span>Make a suggestion</span>
            </button>

            <div className="pt-2">
              <button
                type="button"
                aria-expanded={notesOpen}
                onClick={() => setNotesOpen((v) => !v)}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-[16px] font-normal text-[var(--st-on-var)] transition hover:bg-[var(--st-2)] hover:text-[var(--st-on)]"
              >
                <span className="flex items-center gap-2.5">
                  <Notebook className="size-4" />
                  Notes
                </span>
                {notesOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
              </button>
              {notesOpen && (
                <div className="mt-1 space-y-1 border-l border-[var(--st-line)] pl-3">
                  {SEMESTER_NOTES.map((note) => {
                    const active = location.pathname === `/notes/${note.key}`;
                    return (
                      <Link
                        key={note.key}
                        to={`/notes/${note.key}`}
                        onClick={onNavigate}
                        aria-current={active ? 'page' : undefined}
                        className={`block rounded-lg px-3 py-2 text-[14px] font-normal transition hover:bg-[var(--st-2)] hover:text-[var(--st-on)] ${
                          active ? 'bg-[var(--st-2)] font-semibold text-[var(--st-on)]' : 'text-[var(--st-on-var)]'
                        }`}
                      >
                        {note.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            <Link
              to="/resources"
              onClick={onNavigate}
              aria-current={isNavActive('/resources') ? 'page' : undefined}
              className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2.5 text-[16px] transition ${
                isNavActive('/resources')
                  ? 'border-[var(--st-accent)]/60 bg-[var(--st-3)] font-semibold text-[var(--st-on)]'
                  : 'border-transparent font-normal text-[var(--st-on-var)] hover:bg-[var(--st-2)] hover:text-[var(--st-on)]'
              }`}
            >
              <Library className="size-[18px] shrink-0" />
              <span>Resources</span>
            </Link>

            <div className="pt-2">
              <button
                type="button"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((v) => !v)}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-[16px] font-normal text-[var(--st-on-var)] transition hover:bg-[var(--st-2)] hover:text-[var(--st-on)]"
              >
                <span>More</span>
                {moreOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
              </button>

              {moreOpen && (
                <div className="mt-1 space-y-1 border-l border-[var(--st-line)] pl-3">
                  {MORE_LINKS.map((link) => (
                    <Link
                      key={link.to}
                      to={link.to}
                      onClick={onNavigate}
                      className="block rounded-lg px-3 py-2 text-[14px] font-normal text-[var(--st-on-var)] transition hover:bg-[var(--st-2)] hover:text-[var(--st-on)]"
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </nav>
        </div>

        <div className="space-y-2 pt-4">
          <GoogleSignIn />
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              setBookmarksOpen(true);
            }}
            className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-[14px] font-normal text-[var(--st-on-var)] transition hover:bg-[var(--st-2)] hover:text-[var(--st-on)]"
          >
            <span className="flex items-center gap-2.5">
              <Bookmark className="size-4" />
              Saved
            </span>
            {bookmarks.length > 0 && (
              <span className="rounded-full bg-[var(--st-3)] px-2 py-0.5 text-[14px] font-semibold text-[var(--st-on)]">
                {bookmarks.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to NITJ mode' : 'Switch to Factory mode'}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-[14px] font-normal text-[var(--st-on-var)] transition hover:bg-[var(--st-2)] hover:text-[var(--st-on)]"
          >
            {theme === 'dark' ? <Building2 className="size-4" /> : <Factory className="size-4" />}
            <span>{theme === 'dark' ? 'NITJ' : 'Factory'}</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className={`studio ${theme === 'light' ? 'light' : ''}`}
      style={{ '--sidebar-width': `${sidebarWidth}px` } as React.CSSProperties}
    >
      <CursorDotField theme={theme} />
      {theme === 'light' ? (
        <div className="pointer-events-none fixed inset-0 z-0 bg-[#f3efe6]">
          <img
            src="/nitj-campus.jpg"
            alt=""
            className="h-full w-full object-cover object-[center_42%]"
          />
          <div className="absolute inset-0 bg-white/30" />
        </div>
      ) : (
        <PlantBackdrop />
      )}
      {/* ONE Sidebar (Desktop lg+) */}
      <aside
        aria-label="Sidebar navigation"
        className="rail rail-clear fixed inset-y-0 left-0 z-20 hidden w-[var(--sidebar-width)] lg:block"
      >
        {renderSidebarContents()}

        {/* Vertical divider drag handle (desktop only >= 1024px) */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize sidebar"
          aria-valuemin={MIN_SIDEBAR_WIDTH}
          aria-valuemax={MAX_SIDEBAR_WIDTH}
          aria-valuenow={sidebarWidth}
          tabIndex={0}
          onPointerDown={handleResizePointerDown}
          onDoubleClick={() => updateSidebarWidth(DEFAULT_SIDEBAR_WIDTH)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              updateSidebarWidth(sidebarWidth - 8);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              updateSidebarWidth(sidebarWidth + 8);
            } else if (e.key === 'Home') {
              e.preventDefault();
              updateSidebarWidth(MIN_SIDEBAR_WIDTH);
            } else if (e.key === 'End') {
              e.preventDefault();
              updateSidebarWidth(MAX_SIDEBAR_WIDTH);
            }
          }}
          title="Drag to resize sidebar (double-click to reset)"
          className="group absolute inset-y-0 -right-1 z-30 flex w-2.5 cursor-col-resize items-center justify-center focus-visible:outline-none"
        >
          <span
            className={`h-full w-[2px] transition-colors ${isResizing
              ? 'bg-[var(--st-accent)]'
              : 'bg-transparent group-hover:bg-[var(--st-accent)] group-focus-visible:bg-[var(--st-accent)]'
              }`}
          />
        </div>
      </aside>

      {/* Main Column */}
      <div className={`relative z-10 flex min-h-screen min-w-0 flex-col overflow-x-hidden lg:pl-[var(--sidebar-width)] ${location.pathname === '/' ? 'pointer-events-none' : ''}`}>
        <header className={`topbar sticky top-0 z-10 flex min-h-16 items-center gap-2 px-4 py-3 sm:gap-3 sm:px-6 ${location.pathname === '/' ? 'pointer-events-auto' : ''}`}>
          {/* Mobile Menu Button */}
          <button
            ref={mobileMenuBtnRef}
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={mobileMenuOpen}
            className="btn shrink-0 lg:hidden!"
          >
            <Menu className="size-4" />
            <span className="hidden sm:inline">Menu</span>
          </button>

          {/* Back + Plain Breadcrumb */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {location.pathname !== '/' && (
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="icon-btn size-9! hidden sm:grid"
                aria-label="Go back"
              >
                <ArrowLeft className="size-4" />
              </button>
            )}

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 overflow-hidden text-[14px]">
              {canonicalPath ? (
                <>
                  <Link
                    to={`/learn?sem=${canonicalPath.subject.semesterKey}&subject=${encodeURIComponent(canonicalPath.subject.id)}`}
                    className="hidden shrink-0 text-[var(--st-on-var)] hover:text-[var(--st-on)] md:inline"
                  >
                    {canonicalPath.subject.shortName}
                  </Link>
                  <span className="hidden shrink-0 text-[var(--st-outline)] md:inline">›</span>
                  <Link
                    to={`/learn?sem=${canonicalPath.subject.semesterKey}&subject=${encodeURIComponent(canonicalPath.subject.id)}&family=${encodeURIComponent(canonicalPath.family.key)}`}
                    className="shrink-0 text-[var(--st-on-var)] hover:text-[var(--st-on)]"
                  >
                    {canonicalPath.family.label}
                  </Link>
                  <span className="shrink-0 text-[var(--st-outline)]">›</span>
                  <span className="truncate font-semibold text-[var(--st-on)]">
                    {getPlainDisplayName(canonicalPath.entry)}
                  </span>
                </>
              ) : (
                fallbackCrumbs?.map((c, idx) => (
                  <span key={`${c.label}-${idx}`} className="flex min-w-0 items-center gap-2">
                    {idx > 0 && <span className="text-[var(--st-outline)]">›</span>}
                    {c.to ? (
                      <Link to={c.to} className="truncate text-[var(--st-on-var)] hover:text-[var(--st-on)]">
                        {c.label}
                      </Link>
                    ) : (
                      <span className="truncate font-semibold text-[var(--st-on)]">{c.label}</span>
                    )}
                  </span>
                ))
              )}
            </nav>
          </div>

          <LiveNowButton />

          <button
            type="button"
            onClick={() => navigate('/quizzy')}
            aria-label="Quizzy"
            aria-current={location.pathname.startsWith('/quizzy') ? 'page' : undefined}
            className={`btn shrink-0 ${
              location.pathname.startsWith('/quizzy')
                ? 'border-[var(--st-accent)] text-[var(--st-accent-text)]'
                : ''
            }`}
          >
            <ListChecks className="size-4" />
            <span className="hidden sm:inline">Quizzy</span>
          </button>

          {/* Search Button */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search instruments"
            className="btn shrink-0"
          >
            <Search className="size-4" />
            <span className="hidden sm:inline">Search</span>
          </button>
        </header>
        <LivePresencePing />

        <main
          className={
            location.pathname.startsWith('/notes')
              ? 'flex h-[calc(100dvh-8rem)] min-h-0 flex-col overflow-hidden p-3'
              : `min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8 ${location.pathname === '/' ? 'pointer-events-none' : ''}`
          }
        >
          {children}
        </main>

        <footer className={`flex min-h-[48px] flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-[var(--st-line)] px-4 py-2.5 text-[13px] text-[var(--st-on-var)] sm:px-8 ${location.pathname === '/' ? 'pointer-events-auto' : ''}`}>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            <UserCountButton />
            <span className="font-medium text-[var(--st-on)]">&copy; {new Date().getFullYear()} Instruplexity</span>
            <span className="text-[var(--st-edge)]" aria-hidden="true">·</span>
            <span>Meet the Developers</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {DEVELOPERS.map((dev, idx) => (
              <div key={dev.name} className="flex items-center gap-2">
                {idx > 0 && (
                  <span className="mr-1.5 hidden h-3.5 w-px bg-[var(--st-edge)] sm:inline-block" aria-hidden="true" />
                )}
                <span className="whitespace-nowrap font-medium text-[var(--st-on-var)]">{dev.name}</span>
                <div className="flex shrink-0 items-center gap-1">
                  {[
                    { label: `${dev.name} — GitHub`, href: dev.githubUrl, Icon: Github },
                    { label: `${dev.name} — LinkedIn`, href: dev.linkedinUrl, Icon: Linkedin },
                    { label: `${dev.name} — Portfolio`, href: dev.websiteUrl, Icon: Globe },
                  ].map(({ label, href, Icon }) => (
                    <a
                      key={label}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={label}
                      title={label}
                      className="inline-flex items-center justify-center rounded-md p-1.5 text-[var(--st-on-var)] transition hover:bg-[var(--st-1)] hover:text-[var(--st-accent)]"
                    >
                      <Icon size={16} aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </footer>
      </div>

      {/* Mobile Full-Screen Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-[var(--st-0)] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          {renderSidebarContents(() => setMobileMenuOpen(false))}
        </div>
      )}

      <SearchModal />
      <BookmarksDrawer />
      <SuggestInstrumentModal
        open={suggestOpen}
        onClose={() => setSuggestOpen(false)}
        returnFocusRef={activeSuggestTriggerRef}
      />
      {feedbackDone === false && location.pathname !== '/' && <Navigate to="/" replace />}
      {feedbackDone === false && <SiteFeedbackForm />}
    </div>
  );
}
