import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { runCompleteAnalysis } from '@/lib/scoring';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get('companyId') || '37b7ffd0-d627-4517-91a6-ce93abe814fd';

    // 1. Validar que la empresa exista
    const company = await prisma.company.findUnique({
      where: { id: companyId }
    });

    if (!company) {
      return NextResponse.json({ success: false, error: 'Empresa no encontrada' }, { status: 404 });
    }

    // 2. Crear un Caso de Prueba
    const newCase = await prisma.case.create({
      data: {
        companyId: company.id,
        title: 'Evaluación de Prueba Integral',
        description: 'Caso generado automáticamente con respuestas ficticias para demostrar las capacidades del sistema.',
        status: 'IN_PROGRESS',
        evaluatedArea: 'Toda la Organización',
        responsibleName: 'Consultor Demo',
        dataCriticality: 'HIGH',
      }
    });

    // 3. Obtener todas las preguntas
    const questions = await prisma.question.findMany();

    if (questions.length === 0) {
      return NextResponse.json({ success: false, error: 'No hay preguntas en la BD. Ejecuta el seed de preguntas primero.' }, { status: 400 });
    }

    // 4. Generar respuestas ficticias
    const responses = questions.map((q) => {
      // Puntaje aleatorio entre 1 y 5, sesgado hacia 2-4 para realismo
      const randomScore = Math.floor(Math.random() * 4) + 1; // 1 to 4
      
      let evidence = 'Documento validado en la intranet corporativa.';
      if (q.criterionType === 'METRIC') evidence = 'Dashboard de PowerBI revisado por auditoría.';
      if (q.criterionType === 'POLICY') evidence = 'PDF firmado por el CEO en 2025.';
      if (q.criterionType === 'ROLE') evidence = 'Organigrama provisto por RRHH.';

      return {
        caseId: newCase.id,
        questionId: q.id,
        score: randomScore,
        evidence: evidence,
      };
    });

    await prisma.assessmentResponse.createMany({
      data: responses
    });

    // 5. Ejecutar el análisis completo para que genere Gaps y Recomendaciones
    await runCompleteAnalysis(newCase.id);

    return NextResponse.json({ 
      success: true, 
      message: 'Caso de ejemplo creado y evaluado con éxito.', 
      caseId: newCase.id 
    });

  } catch (error) {
    console.error('Error generando ejemplo:', error);
    return NextResponse.json({ success: false, error: String(error) }, { status: 500 });
  }
}
