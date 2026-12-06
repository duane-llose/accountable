import { Briefcase, Building2, Kanban, LayoutGrid, Users } from 'lucide-react';
import { NavLink } from 'react-router';
import { useMeta } from '../api/hooks';
import './Sidebar.css';

const sections = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid, end: true },
  { to: '/organizations', label: 'Organizations', icon: Building2, end: false },
  { to: '/contacts', label: 'Contacts', icon: Users, end: false },
  { to: '/deals', label: 'Deals', icon: Briefcase, end: false },
  { to: '/pipeline', label: 'Pipeline', icon: Kanban, end: false },
];

export function Sidebar() {
  const meta = useMeta();
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <span className="sidebar-wordmark">Accountable</span>
        <span className="sidebar-caption">Sales CRM</span>
      </div>
      <nav aria-label="Sections">
        <ul className="sidebar-nav">
          {sections.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink to={to} end={end} className="sidebar-link">
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="sidebar-foot mono">
        Local data{meta.data ? ` · v${meta.data.version}` : ''}
      </div>
    </aside>
  );
}
