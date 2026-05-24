'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Building2, FolderKanban, Map } from 'lucide-react';

export default function CompanyTabs({ companyId }: { companyId: string }) {
  const pathname = usePathname();

  const tabs = [
    {
      name: 'Perfil',
      href: `/companies/${companyId}`,
      icon: Building2,
      exact: true
    },
    {
      name: 'Evaluaciones',
      href: `/companies/${companyId}/cases`,
      icon: FolderKanban,
      exact: false
    },
    {
      name: 'Roadmap General',
      href: `/companies/${companyId}/roadmap`,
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
