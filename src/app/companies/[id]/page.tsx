import prisma from '@/lib/db';
import { notFound } from 'next/navigation';
import { Building2, Users, Briefcase, Activity, CheckCircle2 } from 'lucide-react';

export default async function CompanyProfilePage({ params }: { params: { id: string } }) {
  const company = await prisma.company.findUnique({
    where: { id: params.id },
  });

  if (!company) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Detalles Generales */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue-600" />
            Detalles Generales
          </h2>
          <div className="space-y-4">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Industria</p>
              <p className="text-slate-800 font-medium">{company.industry || 'No especificada'}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Tamaño de la Empresa</p>
              <p className="text-slate-800 font-medium">{company.size || 'No especificado'}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Cantidad de Empleados</p>
              <p className="text-slate-800 font-medium">{company.employees || 'No especificado'}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Descripción</p>
              <p className="text-sm text-slate-700 mt-1">{company.description || 'Sin descripción.'}</p>
            </div>
          </div>
        </div>

        {/* Contacto y Madurez */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-600" />
              Contacto Principal
            </h2>
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase">Nombre</p>
                <p className="text-slate-800 font-medium">{company.contactName || 'No especificado'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase">Email</p>
                <p className="text-slate-800 font-medium">{company.email || 'No especificado'}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
            <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
              <Activity className="w-5 h-5 text-blue-600" />
              Contexto Operativo
            </h2>
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase">Madurez Digital Estimada</p>
                <p className="text-slate-800 font-medium">{company.digitalMaturity || 'No especificada'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase">Nivel Regulatorio</p>
                <p className="text-slate-800 font-medium">{company.regulatoryLevel || 'No especificado'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
