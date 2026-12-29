import { Check, Copy, ExternalLink, FileDown, Moon, Sun } from 'lucide-react';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { NavItem, NavSectionId, ProfileIdentity, ThemeMode } from '../types/portfolio';

interface LeftIdentityRailProps {
  identity: ProfileIdentity;
  navItems: readonly NavItem[];
  activeSection: NavSectionId;
  theme: ThemeMode;
  onSelectSection: (section: NavSectionId) => void;
  onToggleTheme: () => void;
}

export function LeftIdentityRail({
  identity,
  navItems,
  activeSection,
  theme,
  onSelectSection,
  onToggleTheme,
}: LeftIdentityRailProps) {
  const [emailCopied, setEmailCopied] = useState(false);

  const [contactOpen, setContactOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const contactButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!contactOpen) return;
    const closeOutside = (event: Event) => {
      if (!header.current?.contains(event.target as Node)) setContactOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setContactOpen(false);
        contactButton.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
      document.removeEventListener('keydown', escape);
    };
  }, [contactOpen]);

  useEffect(() => setContactOpen(false), [activeSection]);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(identity.email);
    } catch {
      return;
    }
    setEmailCopied(true);
    window.setTimeout(() => {
      setEmailCopied(false);
    }, 1800);
  };

  return (
    <header ref={header} className="identity" role="banner" data-contact={contactOpen}>
      <div className="identity-top">
        <button
          type="button"
          className="site-title-btn"
          onClick={() => { setContactOpen(false); onSelectSection('overview'); }}
          aria-label="Alex Sun, return to overview"
        >
          {identity.name}
        </button>

        <button
          type="button"
          className="theme-toggle"
          onClick={onToggleTheme}
          aria-pressed={theme === 'dark'}
          aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          title="Toggle Light / Dark theme (Shortcut: T)"
        >
          {theme === 'light' ? (
            <>
              <Moon size={12} aria-hidden="true" />
              <span>Dark</span>
            </>
          ) : (
            <>
              <Sun size={12} aria-hidden="true" />
              <span>Light</span>
            </>
          )}
        </button>
      </div>

      <div className="identity-tagline">{identity.roleTagline}</div>

      <div className="resume-action">
        <a
          href={identity.resumePdfUrl}
          target="_blank"
          rel="noreferrer"
          download="Alex_Sun_Resume.pdf"
          className="print-link-btn"
        >
          <FileDown size={12} aria-hidden="true" />
          <span>Resume<span className="pdf-label"> PDF</span></span>
        </a>
      </div>

      <button
        type="button"
        ref={contactButton}
        className="contact-toggle"
        aria-expanded={contactOpen}
        aria-controls="contact-email contact-links"
        onClick={() => setContactOpen(!contactOpen)}
      >
        Contact
      </button>
      <div className="email-row" id="contact-email">
        <a href={`mailto:${identity.email}`} className="email-link">
          {identity.email}
        </a>
        <button
          type="button"
          className="icon-copy-btn"
          onClick={() => void copyEmail()}
          aria-label={`Copy email ${identity.email}`}
        >
          {emailCopied ? (
            <>
              <Check size={12} aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <Copy size={13} aria-hidden="true" />
          )}
        </button>
      </div>

      <nav
        className="main-nav"
        aria-label="Primary navigation"
        style={{ '--active-index': navItems.findIndex((item) => item.id === activeSection) } as CSSProperties}
      >
        {navItems.map((item) => {
          const isCurrent = item.id === activeSection;
          return (
            <button
              key={item.id}
              type="button"
              className="main-nav-btn"
              aria-current={isCurrent ? 'page' : undefined}
              onClick={() => {
                setContactOpen(false);
                onSelectSection(item.id);
              }}
            >
              <span className="main-nav-num">{item.code}</span>
              <span className="main-nav-label">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="identity-links" id="contact-links">
        <div className="identity-link-item">
          <span className="identity-link-label">
            <span>GitHub</span>
            <ExternalLink size={12} aria-hidden="true" />
          </span>
          <a
            href={identity.githubUrl}
            target="_blank"
            rel="noreferrer"
            className="identity-link-sub"
          >
            {identity.githubLabel}
          </a>
        </div>

        <div className="identity-link-item">
          <span className="identity-link-label">
            <span>LinkedIn</span>
            <ExternalLink size={12} aria-hidden="true" />
          </span>
          <a
            href={identity.linkedinUrl}
            target="_blank"
            rel="noreferrer"
            className="identity-link-sub"
          >
            {identity.linkedinLabel}
          </a>
        </div>
      </div>
    </header>
  );
}
