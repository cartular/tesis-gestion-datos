import { Settings } from 'lucide-react';

export default function SettingsPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center">
          <Settings className="w-5 h-5 text-slate-600" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Ajustes del Sistema</h1>
          <p className="text-slate-500 text-sm">Configuraciones generales y perfil de usuario.</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center">
        <h2 className="text-lg font-bold text-slate-700 mb-2">Próximamente</h2>
        <p className="text-slate-500">Esta sección está en construcción. Aquí podrás gestionar tu perfil, notificaciones y preferencias del sistema.</p>
      </div>
    </div>
  );
}
