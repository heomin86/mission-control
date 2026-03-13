'use client';

import {
  SquareKanban,
  CalendarDays,
  FolderKanban,
  Brain,
  FileText,
  Users,
  Building2,
  Timer,
  Puzzle,
  Target,
  Wallet,
  Shield,
  Network,
} from 'lucide-react';

export type NavTab =
  | 'tasks'
  | 'calendar'
  | 'crons'
  | 'skills'
  | 'projects'
  | 'memories'
  | 'docs'
  | 'team'
  | 'office'
  | 'goals'
  | 'budget'
  | 'audit'
  | 'orgchart';

const navItems: { id: NavTab; label: string; icon: typeof SquareKanban }[] = [
  { id: 'tasks', label: 'Task Board', icon: SquareKanban },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'crons', label: 'Crons', icon: Timer },
  { id: 'skills', label: 'Skills', icon: Puzzle },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'memories', label: 'Memories', icon: Brain },
  { id: 'docs', label: 'Docs', icon: FileText },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'orgchart', label: 'Org Chart', icon: Network },
  { id: 'budget', label: 'Budget', icon: Wallet },
  { id: 'audit', label: 'Audit', icon: Shield },
  { id: 'office', label: 'Office', icon: Building2 },
];

interface NavSidebarProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
}

export function NavSidebar({ activeTab, onTabChange }: NavSidebarProps) {
  return (
    <nav className="w-20 flex-shrink-0 border-r border-mc-border bg-mc-bg flex flex-col py-2">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;

        return (
          <button
            key={item.id}
            onClick={() => onTabChange(item.id)}
            title={item.label}
            className={`
              relative flex flex-col items-center justify-center gap-0.5 py-2.5 mx-1 rounded-md
              transition-colors text-[10px] leading-tight
              ${
                isActive
                  ? 'bg-mc-accent/20 text-mc-accent'
                  : 'text-mc-text-secondary hover:bg-mc-bg-tertiary hover:text-mc-text'
              }
            `}
          >
            {isActive && (
              <div className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-mc-accent rounded-r" />
            )}
            <Icon className="w-4 h-4" />
            <span className="truncate w-full text-center px-0.5">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
