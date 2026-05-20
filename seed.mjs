import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting seed...');

  // Create DAMA-DMBOK with multidimensional structure
  const dmbok = await prisma.framework.create({
    data: {
      name: 'DAMA-DMBOK',
      version: '2.0',
      description: 'Data Management Body of Knowledge - comprehensive framework for data management',
      complexity: 'MEDIUM',
      applicability: JSON.stringify(['Empresas medianas a grandes', 'Cualquier industria']),
      strategicFocus: 'Gobernanza integral y gestión de datos',
      strengths: JSON.stringify(['Cobertura completa de disciplinas de datos', 'Flexible y adaptable', 'Ampliamente adoptado']),
      weaknesses: JSON.stringify(['Curva de aprendizaje pronunciada', 'Requiere cambio cultural significativo']),
      useCases: JSON.stringify(['Estructuración de función de datos', 'Mejora de calidad de datos', 'Gobernanza']),
      prerequisites: JSON.stringify(['Patrocinio ejecutivo', 'Recursos dedicados']),
      domains: {
        create: [
          {
            name: 'Gobernanza de Datos',
            description: 'Ejercicio de autoridad y control sobre la gestión de datos',
            criteria: {
              create: [
                { type: 'POLICY', name: 'Política de Gobierno de Datos', description: 'Mandato oficial de gobernanza' },
                { type: 'ROLE', name: 'Data Stewardship Council', description: 'Comité de decisión táctica' },
                { type: 'ROLE', name: 'Chief Data Officer (CDO)', description: 'Líder ejecutivo de datos' },
                { type: 'METRIC', name: 'Índice de Madurez de Datos', description: 'Puntuación trimestral' },
              ]
            }
          },
          {
            name: 'Calidad de Datos',
            description: 'Planificación y aseguramiento de la aptitud de los datos',
            criteria: {
              create: [
                { type: 'PROCESS', name: 'Perfilado de Datos (Data Profiling)', description: 'Análisis de metadatos técnicos' },
                { type: 'CONTROL', name: 'Validación en origen', description: 'Reglas de entrada en sistemas' },
                { type: 'METRIC', name: 'Completitud de Datos', description: 'Porcentaje de campos obligatorios llenos' },
              ]
            }
          },
          {
            name: 'Arquitectura de Datos',
            description: 'Diseño general y modelo de sistemas',
            criteria: {
              create: [
                { type: 'POLICY', name: 'Estándares de Modelado', description: 'Reglas para crear modelos ER' },
                { type: 'ROLE', name: 'Arquitecto de Datos', description: 'Responsable del diseño' },
                { type: 'PROCESS', name: 'Modelado Conceptual', description: 'Definición de negocio de datos' },
              ]
            }
          }
        ]
      }
    }
  });

  console.log(`Created multidimensional framework: ${dmbok.name}`);

  // Create Dimensions
  const dimensions = [
    { name: 'Gobierno', description: 'Estructura de gobernanza de datos y toma de decisiones' },
    { name: 'Operación', description: 'Procesos operacionales y gestión del ciclo de vida' },
    { name: 'Calidad de Datos', description: 'Calidad, integridad y precisión de datos' },
    { name: 'Seguridad', description: 'Controles de seguridad e información' },
    { name: 'Arquitectura', description: 'Diseño de arquitectura de datos' },
    { name: 'Cumplimiento', description: 'Cumplimiento normativo y legal' },
    { name: 'Procesos', description: 'Procesos del ciclo de vida de datos' },
    { name: 'Estrategia', description: 'Alineación estratégica de datos' },
  ];

  const createdDimensions = [];
  for (const dim of dimensions) {
    const created = await prisma.dimension.create({ data: dim });
    createdDimensions.push(created);
    console.log(`Created dimension: ${dim.name}`);
  }

  // Create FrameworkAffinity records for DMBOK only
  const dmbokAffinities = { Gobierno: 0.9, Operación: 0.7, 'Calidad de Datos': 0.95, Seguridad: 0.6, Arquitectura: 0.8, Cumplimiento: 0.7, Procesos: 0.85, Estrategia: 0.85 };
  
  for (const dimension of createdDimensions) {
    const affinity = dmbokAffinities[dimension.name] || 0.5;
    await prisma.frameworkAffinity.create({
      data: {
        frameworkId: dmbok.id,
        dimensionId: dimension.id,
        affinity,
      },
    });
  }
  
  console.log('Created FrameworkAffinity records');

  console.log('Seed completed successfully! Un marco multidimensional fue cargado.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
