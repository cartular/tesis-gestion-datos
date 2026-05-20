import { createCompany } from '@/app/actions/companies';
import { ArrowLeft, Building2, Save } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

export default function NewCompanyPage() {
  async function handleSubmit(formData: FormData) {
    'use server';
    const company = await createCompany(formData);
    redirect(`/companies/${company.id}`);
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-4">
        <Link href="/companies" className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors bg-white">
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Building2 className="w-6 h-6 text-blue-600" />
            Crear Nueva Empresa
          </h1>
        </div>
      </div>

      <form action={handleSubmit} className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-5">
        <div className="grid grid-cols-2 gap-5">
          <div className="col-span-2">
            <label className="text-sm font-semibold text-slate-700 block mb-1">Nombre de la Empresa</label>
            <input name="name" required className="w-full border border-slate-300 rounded-lg p-2.5" placeholder="Ej. TechCorp SA" />
          </div>
          <div>
            <label className="text-sm font-semibold text-slate-700 block mb-1">Industria</label>
            <input name="industry" className="w-full border border-slate-300 rounded-lg p-2.5" placeholder="Ej. Finanzas, Salud" />
          </div>
          <div>
            <label className="text-sm font-semibold text-slate-700 block mb-1">Contacto Principal</label>
            <input name="contactName" className="w-full border border-slate-300 rounded-lg p-2.5" placeholder="Nombre completo" />
          </div>
        </div>

        <div className="flex justify-end pt-4">
          <button type="submit" className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700">
            <Save className="w-4 h-4" />
            Guardar Empresa
          </button>
        </div>
      </form>
    </div>
  );
}
