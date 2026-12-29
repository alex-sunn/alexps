import { ChevronDown } from 'lucide-react';
import type { ExperienceItem, ProjectItem } from '../types/portfolio';

interface BrowseIndexRailProps {
  open: boolean;
  onToggle: () => void;
  mode: 'projects' | 'experience';
  projects: readonly ProjectItem[];
  selectedProjectSlug: string;
  onSelectProject: (slug: string) => void;
  experience: readonly ExperienceItem[];
  selectedExperienceId: string;
  onSelectExperience: (id: string) => void;
}

export function BrowseIndexRail({
  mode,
  open,
  onToggle,
  projects,
  selectedProjectSlug,
  onSelectProject,
  experience,
  selectedExperienceId,
  onSelectExperience,
}: BrowseIndexRailProps) {
  const isProject = mode === 'projects';
  const title = isProject ? 'Projects' : 'Experience';
  const items = isProject ? projects : experience;
  const selected = isProject
    ? projects.find((p) => p.slug === selectedProjectSlug)?.shortTitle
    : experience.find((e) => e.id === selectedExperienceId)?.company;

  return (
    <aside className="index-pane" aria-label={`Browse ${mode}`}>
      <button
        type="button"
        className="mobile-browse-bar"
        aria-controls="directory"
        aria-expanded={open}
        onClick={onToggle}
      >
        <span>Browse {mode}</span>
        <span className="browse-selection">{selected}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>

      <div id="directory" className={open ? 'index-drawer open' : 'index-drawer'}>
        <div className="index-head">
          <h2 className="index-title">{title}</h2>
          <span className="mono-cap">{String(items.length).padStart(2, '0')}</span>
        </div>
        <ol className={isProject ? 'index-list projects-list' : 'index-list timeline'}>
          {items.map((item, index) => {
            const project = 'slug' in item;
            const current = project ? item.slug === selectedProjectSlug : item.id === selectedExperienceId;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className="index-item-btn"
                  aria-current={current ? 'true' : undefined}
                  onClick={() => project ? onSelectProject(item.slug) : onSelectExperience(item.id)}
                >
                  {project && (
                    <span className="index-number">{String(index + 1).padStart(2, '0')}</span>
                  )}
                  <span className="index-item-name">{project ? item.shortTitle : item.company}</span>
                  <span className="index-item-meta">{project ? item.category : item.role}</span>
                  {!project && <span className="index-item-meta">{item.period}</span>}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </aside>
  );
}
