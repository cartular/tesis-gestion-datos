import { NextResponse } from 'next/server';
import prisma from '@/lib/db';

export async function GET() {
  try {
    // Check if we already seeded the new framework
    const count = await prisma.framework.count({
      where: { name: 'Modelo de Evaluación de Madurez' }
    });

    if (count > 0) {
      return NextResponse.json({ message: 'Database already seeded with the new framework' });
    }

    // 1. Create the Framework
    const framework = await prisma.framework.create({
      data: {
        name: 'Modelo de Evaluación de Madurez',
        description: 'Modelo basado en DAMA, DCAM, COBIT, ISO 27001, DMM y NIST.',
        version: '1.0',
        category: 'Integral',
      }
    });

    // 2. Create Dimensions
    const dimensionsData = [
      { name: 'Gobernanza de Datos', description: 'Estructura de decisión, roles, políticas y alineación', weight: 1.2 },
      { name: 'Gestión de Datos', description: 'Calidad, metadatos, datos maestros y ciclo de vida', weight: 1.1 },
      { name: 'Procesos y Operaciones', description: 'Procesos operativos, incidentes y mejora continua', weight: 1.0 },
      { name: 'Arquitectura y Plataforma', description: 'Estándares tecnológicos y arquitectura', weight: 1.0 },
      { name: 'Seguridad y Cumplimiento', description: 'Gestión de riesgos, accesos y privacidad', weight: 1.3 },
    ];

    const dimensions = [];
    for (const d of dimensionsData) {
      const dim = await prisma.dimension.create({
        data: d
      });
      dimensions.push(dim);
    }

    // Map names to IDs
    const dimIds: Record<string, string> = {};
    dimensions.forEach(d => { dimIds[d.name] = d.id; });

    // 3. Create Questions (Indicators)
    const questions = [
      // D1: Gobernanza
      { text: 'Existencia de política de gobernanza de datos (G1)', description: '¿Existe una política formal aprobada que establezca principios y responsabilidades?', dimensionId: dimIds['Gobernanza de Datos'], order: 1 },
      { text: 'Definición de roles de datos (G2)', description: '¿Están formalmente definidos los roles de data owner, data steward y data custodian?', dimensionId: dimIds['Gobernanza de Datos'], order: 2 },
      { text: 'Estructura de gobierno de datos (G3)', description: '¿Existe un comité o council de datos con autoridad formal para tomar decisiones?', dimensionId: dimIds['Gobernanza de Datos'], order: 3 },
      { text: 'Alineación estratégica de datos (G4)', description: '¿La estrategia de datos está documentada y alineada con los objetivos del negocio?', dimensionId: dimIds['Gobernanza de Datos'], order: 4 },
      { text: 'Mecanismos de rendición de cuentas (G5)', description: '¿Existen reportes periódicos al nivel directivo sobre el estado de la gestión de datos?', dimensionId: dimIds['Gobernanza de Datos'], order: 5 },
      { text: 'Gestión de estándares de datos (G6)', description: '¿La organización mantiene estándares documentados para definición, formato e intercambio?', dimensionId: dimIds['Gobernanza de Datos'], order: 6 },
      
      // D2: Gestión
      { text: 'Gestión de calidad de datos (GD1)', description: '¿Existen procesos formales de medición, monitoreo y remediación de calidad?', dimensionId: dimIds['Gestión de Datos'], order: 1 },
      { text: 'Catálogo y glosario de datos (GD2)', description: '¿La organización mantiene un catálogo de activos y un glosario de términos?', dimensionId: dimIds['Gestión de Datos'], order: 2 },
      { text: 'Gestión de datos maestros (GD3)', description: '¿Existe un proceso para gestionar datos maestros con fuente autoritativa definida?', dimensionId: dimIds['Gestión de Datos'], order: 3 },
      { text: 'Linaje de datos (GD4)', description: '¿Es posible rastrear el origen, transformaciones y destino de los datos críticos?', dimensionId: dimIds['Gestión de Datos'], order: 4 },
      { text: 'Ciclo de vida de datos (GD5)', description: '¿Existe una política de retención, archivo y eliminación de datos?', dimensionId: dimIds['Gestión de Datos'], order: 5 },
      { text: 'Integración e interoperabilidad (GD6)', description: '¿Existen estándares formales para el intercambio de datos entre sistemas?', dimensionId: dimIds['Gestión de Datos'], order: 6 },
      
      // D3: Procesos
      { text: 'Procesos de datos documentados (P1)', description: '¿Los procesos están documentados con roles, entradas, salidas y métricas?', dimensionId: dimIds['Procesos y Operaciones'], order: 1 },
      { text: 'Gestión de cambios en datos (P2)', description: '¿Existe un proceso formal para gestionar cambios en esquemas o fuentes?', dimensionId: dimIds['Procesos y Operaciones'], order: 2 },
      { text: 'Gestión de incidentes de datos (P3)', description: '¿Existe un proceso para detectar, registrar e investigar incidentes de datos?', dimensionId: dimIds['Procesos y Operaciones'], order: 3 },
      { text: 'Monitoreo y mejora continua (P4)', description: '¿Se realizan revisiones periódicas del desempeño con acciones de mejora?', dimensionId: dimIds['Procesos y Operaciones'], order: 4 },
      { text: 'Disponibilidad y continuidad (P5)', description: '¿Existen mecanismos para garantizar la recuperación ante fallas?', dimensionId: dimIds['Procesos y Operaciones'], order: 5 },
      
      // D4: Arquitectura
      { text: 'Arquitectura de datos documentada (A1)', description: '¿Existe un modelo de arquitectura actualizado que refleje los activos y flujos?', dimensionId: dimIds['Arquitectura y Plataforma'], order: 1 },
      { text: 'Estándares tecnológicos de datos (A2)', description: '¿Se definen estándares tecnológicos para almacenamiento y procesamiento?', dimensionId: dimIds['Arquitectura y Plataforma'], order: 2 },
      { text: 'Gestión de la deuda técnica (A3)', description: '¿Se identifican y gestionan los sistemas legacy y sus impactos?', dimensionId: dimIds['Arquitectura y Plataforma'], order: 3 },
      { text: 'Capacidades analíticas de datos (A4)', description: '¿Se cuenta con plataformas analíticas alineadas a objetivos de negocio?', dimensionId: dimIds['Arquitectura y Plataforma'], order: 4 },
      
      // D5: Seguridad
      { text: 'Gestión de riesgos de información (S1)', description: '¿Existe un proceso formal de evaluación y tratamiento de riesgos?', dimensionId: dimIds['Seguridad y Cumplimiento'], order: 1 },
      { text: 'Control de accesos a datos (S2)', description: '¿Se gestionan los accesos con base en roles y el principio de mínimo privilegio?', dimensionId: dimIds['Seguridad y Cumplimiento'], order: 2 },
      { text: 'Clasificación de datos (S3)', description: '¿Los datos están clasificados según su sensibilidad e impacto?', dimensionId: dimIds['Seguridad y Cumplimiento'], order: 3 },
      { text: 'Privacidad y protección (S4)', description: '¿Existen políticas específicas para datos personales alineadas a regulaciones?', dimensionId: dimIds['Seguridad y Cumplimiento'], order: 4 },
      { text: 'Auditoría y trazabilidad de accesos (S5)', description: '¿Se registran y monitorean los accesos a datos críticos?', dimensionId: dimIds['Seguridad y Cumplimiento'], order: 5 },
    ];

    await prisma.question.createMany({
      data: questions
    });

    return NextResponse.json({ message: 'Framework, Dimensions and Questions seeded successfully based on Chapter 5!' });
  } catch (error) {
    console.error('Seed Error:', error);
    return NextResponse.json({ error: 'Failed to seed database' }, { status: 500 });
  }
}
