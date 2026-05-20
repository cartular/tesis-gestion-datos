import { createCase } from '@/app/actions/cases';
import prisma from '@/lib/db';
import { ArrowLeft, FolderKanban, Save } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';

export default async function NewCasePage({ searchParams }: { searchParams: { companyId?: string } }) {
  const companies = await prisma.company.findMany({ orderBy: { name: 'asc' } });
  
  async function handleSubmit(formData: FormData) {
    'use server';
    const newCase = await createCase(formData);
    redirect(`/cases/${newCase.id}/evaluate`);
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-4">
        <Link href={`/companies/${searchParams.companyId || ''}`} className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors bg-white">
          <ArrowLeft className="w-5 h-5 text-slate-600" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-blue-600" />
            Crear Evaluación de Caso
          </h1>
        </div>
      </div>

      <form action={handleSubmit} className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-5">
        <div className="grid grid-cols-2 gap-5">
          <div className="col-span-2">
            <label className="text-sm font-semibold text-slate-700 block mb-1">Empresa</label>
            <select name="companyId" required defaultValue={searchParams.companyId || ''} className="w-full border border-slate-300 rounded-lg p-2.5 bg-white">
              <option value="">-- Seleccionar Empresa --</option>
              {companies.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <label className="text-sm font-semibold text-slate-700 block mb-1">Título de la Evaluación</label>
            <input name="title" required className="w-full border border-slate-300 rounded-lg p-2.5" placeholder="Ej. Evaluación de Madurez Q3 2026" />
          </div>
          <div className="col-span-2">
            <label className="text-sm font-semibold text-slate-700 block mb-1">Descripción</label>
            <textarea name="description" className="w-full border border-slate-300 rounded-lg p-2.5 h-24 resize-none" placeholder="Motivo o enfoque de esta evaluación" />
          </div>
        </div>

        <div className="flex justify-end pt-4">
          <button type="submit" className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700">
            <Save className="w-4 h-4" />
            Comenzar Evaluación
          </button>
        </div>
      </form>
    </div>
  );
}
