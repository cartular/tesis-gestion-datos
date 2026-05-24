'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Target, Lightbulb, Map, FileSearch, BookOpen } from 'lucide-react';

export default function CaseTabs({ companyId, caseId }: { companyId: string, caseId: string }) {
  const pathname = usePathname();
  const base = `/companies/${companyId}/cases/${caseId}`;

  const tabs = [
    {
      name: 'Dashboard',
      href: base,
      icon: LayoutDashboard,
      exact: true
    },
    {
      name: 'Brechas',
      href: `${base}/gaps`,
      icon: FileSearch,
      exact: false
    },
    {
      name: 'Marcos',
      href: `${base}/frameworks`,
      icon: BookOpen,
      exact: false
    },
    {
      name: 'Objetivos',
      href: `${base}/objectives`,
      icon: Target,
      exact: false
    },
    {
      name: 'Recomendaciones',
      href: `${base}/recommendations`,
      icon: Lightbulb,
      exact: false
    },
    {
      name: 'Roadmap',
      href: `/companies/${companyId}/cases/${caseId}/roadmap`,
      icon: Map,
      exact: false
    }
  ];

  return (
    <div className="border-b border-slate-200">
      <nav className="-mb-px flex space-x-6 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = tab.exact 
            ? pathname === tab.href 
            : pathname.startsWith(tab.href);

          return (
            <Link
              key={tab.name}
              href={tab.href}
              className={`
                flex items-center gap-2 whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors
                ${isActive
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                }
              `}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
              {tab.name}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
