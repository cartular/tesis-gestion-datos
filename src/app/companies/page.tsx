import prisma from '@/lib/db';
import Link from 'next/link';
import { Building2, Plus, MoreVertical, Mail, Users } from 'lucide-react';
import DeleteCompanyButton from './DeleteCompanyButton';

export default async function CompaniesPage() {
  const companies = await prisma.company.findMany({
    include: {
      cases: true
    },
    orderBy: { createdAt: 'desc' }
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-[#1E3A5F] to-[#2563EB] rounded-2xl p-6 text-white shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-blue-200 text-sm font-medium mb-1">Directorio de Clientes</p>
            <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
              <Building2 className="w-8 h-8" />
              Empresas
            </h1>
            <p className="text-blue-100 text-sm">Administra los clientes vinculados a la Consultora.</p>
          </div>
          <Link href="/companies/new" className="flex items-center gap-2 px-4 py-3 bg-white text-blue-600 rounded-xl font-semibold hover:bg-blue-50 transition-colors shadow-lg">
            <Plus className="w-5 h-5" />
            Nueva Empresa
          </Link>
        </div>

        {/* Stats */}
        <div className="mt-6 grid grid-cols-3 gap-4">
          {[
            { icon: Building2, label: 'Total Empresas', value: companies.length, color: 'text-blue-200' },
            { icon: Users, label: 'Clientes Activos', value: companies.filter(c => c.cases.length > 0).length, color: 'text-green-300' },
            { icon: Users, label: 'Total Casos', value: companies.reduce((sum, c) => sum + c.cases.length, 0), color: 'text-yellow-300' },
          ].map(({ icon: Icon, label, value, color }) => (
            <div key={label} className="bg-white/10 backdrop-blur-sm rounded-xl p-4 text-center">
              <Icon className={`w-5 h-5 ${color} mx-auto mb-1`} />
              <div className="text-2xl font-bold text-white">{value}</div>
              <div className="text-xs text-blue-200 font-medium">{label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Companies Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gradient-to-r from-[#1E3A5F] to-[#2563EB] text-white border-b border-slate-200">
                <th className="px-6 py-4 text-left font-semibold">Empresa</th>
                <th className="px-6 py-4 text-left font-semibold">Industria</th>
                <th className="px-6 py-4 text-left font-semibold">Contacto Principal</th>
                <th className="px-6 py-4 text-center font-semibold">Casos Activos</th>
                <th className="px-6 py-4 text-right font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((company, idx) => (
                <tr key={company.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                  <td className="px-6 py-4 font-semibold text-slate-800">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white font-bold text-sm">
                        {company.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-bold text-slate-800">{company.name}</div>
                        {company.industry && <div className="text-xs text-slate-500">{company.industry}</div>}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-600">
                    {company.industry || '-'}
                  </td>
                  <td className="px-6 py-4 text-slate-600">
                    <div className="space-y-1">
                      {company.contactName && <div className="text-sm font-medium text-slate-800">{company.contactName}</div>}
                      {company.email && (
                        <div className="flex items-center gap-1 text-xs text-slate-500">
                          <Mail className="w-3 h-3" />
                          {company.email}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${
                      company.cases.length > 0
                        ? 'bg-blue-100 text-blue-700 border border-blue-200'
                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                    }`}>
                      {company.cases.length}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Link href={`/companies/${company.id}/edit`} className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 transition-colors" title="Editar Empresa">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
                      </Link>
                      <DeleteCompanyButton companyId={company.id} companyName={company.name} />
                      <Link href={`/companies/${company.id}`} className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors ml-2">
                        Ir al Panel
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
              {companies.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <Building2 className="w-16 h-16 text-slate-200 mx-auto mb-4" />
                    <p className="text-slate-500 font-semibold mb-2">No hay empresas registradas</p>
                    <p className="text-slate-400 text-sm">Comienza creando tu primer cliente.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
