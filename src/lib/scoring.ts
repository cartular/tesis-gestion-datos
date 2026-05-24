import prisma from './db';
import { runFrameworkMatching } from './framework-matcher';
import { DeterministicRecommendationEngine, GapInput } from './deterministic-recommendations';

export interface AnalysisResult {
  globalScore: number;
  results: any[];
  gaps: any[];
  recommendations: any[];
  roadmapItems: any[];
  matchedFrameworks: any[];
}

function getMaturityLevel(score: number): string {
  if (score < 1.0) return 'INEXISTENTE';
  if (score < 2.0) return 'INICIAL';
  if (score < 3.0) return 'REPETIBLE';
  if (score < 4.0) return 'DEFINIDO';
  if (score < 4.5) return 'GESTIONADO';
  return 'OPTIMIZADO';
}

function calculateDimensionWeight(dimName: string): number {
  const weights: Record<string, number> = {
    'Gobierno': 1.2,
    'Gobernanza': 1.2,
    'Seguridad': 1.3,
    'Seguridad y Cumplimiento': 1.3,
    'Calidad de Datos': 1.1,
    'Calidad del Dato': 1.1,
    'Cumplimiento': 1.2,
    'Procesos': 1.0,
    'Procesos y Operaciones': 1.0,
    'Operación': 0.9,
    'Arquitectura': 1.0,
    'Arquitectura y Plataforma': 1.0,
    'Estrategia': 1.1,
    'Gestión de Datos': 1.1,
    'Gobernanza de Datos': 1.2,
  };
  if (weights[dimName]) return weights[dimName];
  for (const [key, val] of Object.entries(weights)) {
    if (dimName.toLowerCase().includes(key.toLowerCase()) || key.toLowerCase().includes(dimName.toLowerCase())) {
      return val;
    }
  }
  return 1.0;
}

// ─── PASO 1: Calcular scores por dimensión ───
export async function processAssessmentScore(caseId: string) {
  const responses = await prisma.assessmentResponse.findMany({
    where: { caseId },
    include: { question: { include: { dimension: true } } }
  });

  if (!responses.length) throw new Error('No hay respuestas para calcular');

  const objectives = await prisma.strategicObjective.findMany({
    where: { caseId },
    include: { dimension: true }
  });

  const targetByDimension: Record<string, number> = {};
  for (const obj of objectives) {
    if (obj.dimensionId) {
      const current = targetByDimension[obj.dimensionId] || 0;
      targetByDimension[obj.dimensionId] = Math.max(current, obj.targetLevel);
    }
  }

  const dimensionScores: Record<string, { totalScore: number; count: number; dimensionId: string; targetScore: number }> = {};

  for (const resp of responses) {
    const dimId = resp.question.dimensionId;
    if (!dimensionScores[dimId]) {
      dimensionScores[dimId] = {
        totalScore: 0,
        count: 0,
        dimensionId: dimId,
        targetScore: targetByDimension[dimId] || 4.0
      };
    }
    dimensionScores[dimId].totalScore += resp.score;
    dimensionScores[dimId].count += 1;
  }

  const resultsProcessed = [];
  let totalWeightedScore = 0;
  let totalWeight = 0;

  await prisma.assessmentResult.deleteMany({ where: { caseId } });

  for (const dim of Object.values(dimensionScores)) {
    const averageScore = dim.totalScore / dim.count;
    const gap = Math.max(0, dim.targetScore - averageScore);
    const maturityLevel = getMaturityLevel(averageScore);

    const result = await prisma.assessmentResult.create({
      data: { score: averageScore, targetScore: dim.targetScore, gap, maturityLevel, dimensionId: dim.dimensionId, caseId }
    });

    const dimension = await prisma.dimension.findUnique({ where: { id: dim.dimensionId } });
    const weight = dimension ? calculateDimensionWeight(dimension.name) : 1.0;
    totalWeightedScore += averageScore * weight;
    totalWeight += weight;
    resultsProcessed.push(result);
  }

  const globalScore = totalWeight > 0 ? totalWeightedScore / totalWeight : 0;
  await prisma.case.update({
    where: { id: caseId },
    data: { status: 'COMPLETED', globalScore: Math.round(globalScore * 10) / 10 }
  });

  return resultsProcessed;
}

// ─── PASO 2: Detectar Brechas ───
export async function detectGaps(caseId: string) {
  const results = await prisma.assessmentResult.findMany({
    where: { caseId },
    include: { dimension: true }
  });

  const objectives = await prisma.strategicObjective.findMany({ where: { caseId } });
  const objByDimension: Record<string, string> = {};
  for (const obj of objectives) {
    if (obj.dimensionId) objByDimension[obj.dimensionId] = obj.id;
  }

  await prisma.gap.deleteMany({ where: { caseId } });
  const gapsCreated = [];

  for (const res of results) {
    const dim = res.dimension.name;
    const score = res.score;
    const target = res.targetScore;
    const magnitude = Math.max(0, target - score);

    if (magnitude < 0.5) continue;

    let severity = 'LOW';
    if (magnitude >= 3.0) severity = 'CRITICAL';
    else if (magnitude >= 2.0) severity = 'HIGH';
    else if (magnitude >= 1.0) severity = 'MEDIUM';

    let criterionType: string | undefined;
    const dimLower = dim.toLowerCase();
    if (dimLower.includes('gobernanza') || dimLower.includes('gobierno')) criterionType = 'POLICY';
    else if (dimLower.includes('seguridad')) criterionType = 'CONTROL';
    else if (dimLower.includes('calidad') || dimLower.includes('dato')) criterionType = 'METRIC';
    else if (dimLower.includes('proceso') || dimLower.includes('operac')) criterionType = 'PROCESS';
    else if (dimLower.includes('arquitectura')) criterionType = 'PROCESS';

    const gap = await prisma.gap.create({
      data: {
        title: `Brecha en ${dim}`,
        description: `Nivel actual: ${score.toFixed(1)} / Nivel objetivo: ${target.toFixed(1)}. Se requiere avanzar ${magnitude.toFixed(1)} niveles de madurez.`,
        severity,
        currentLevel: score,
        targetLevel: target,
        magnitude,
        criterionType,
        dimensionId: res.dimensionId,
        caseId,
        objectiveId: objByDimension[res.dimensionId] || undefined,
      }
    });
    gapsCreated.push(gap);
  }

  return gapsCreated;
}

// ─── PASO 3: Recomendaciones determinísticas ───
export async function generateRecommendations(caseId: string) {
  const gaps = await prisma.gap.findMany({
    where: { caseId },
    include: { dimension: true }
  });

  await prisma.recommendation.deleteMany({ where: { caseId } });

  const aiGaps: GapInput[] = gaps.map(gap => ({
    dimension: gap.dimension.name,
    indicator: gap.title,
    currentLevel: gap.currentLevel,
    targetLevel: gap.targetLevel,
    gapValue: gap.magnitude
  }));

  const detEngine = new DeterministicRecommendationEngine();
  const detRecs = aiGaps.filter(g => g.gapValue >= 0.5).map(gap => detEngine.analyzeGap(gap));

  for (const rec of detRecs) {
    const matchedGap = gaps.find(g => rec.title.includes(g.title.split(' ').pop()!)) || gaps[0];
    await prisma.recommendation.create({
      data: {
        title: rec.title,
        description: 'Pasos accionables:\n- ' + rec.actionableSteps.join('\n- '),
        priority: rec.priority,
        effort: rec.estimatedEffort,
        impact: rec.expectedImpact,
        term: rec.isQuickWin ? 'QUICK_WINS' : (rec.priority === 'CRITICAL' ? 'FORMALIZATION' : 'CONSOLIDATION'),
        dimensionId: matchedGap?.dimensionId,
        caseId,
      },
    });
  }
}

// ─── PASO 4: Roadmap ───
export async function generateRoadmap(caseId: string) {
  const recommendations = await prisma.recommendation.findMany({
    where: { caseId },
    include: { framework: true, dimension: true }
  });

  const topFrameworks = await prisma.matchedFramework.findMany({
    where: { caseId },
    include: { framework: true },
    orderBy: { priorityRank: 'asc' },
    take: 2
  });

  await prisma.roadmapItem.deleteMany({ where: { caseId } });

  const phaseDescriptions: Record<string, string> = {
    'QUICK_WINS': '1-2 semanas',
    'FORMALIZATION': '1-3 meses',
    'CONSOLIDATION': '2-6 meses',
    'OPTIMIZATION': '6-12 meses',
  };

  let itemOrder = 0;

  if (topFrameworks.length > 0) {
    itemOrder++;
    await prisma.roadmapItem.create({
      data: {
        phase: 'FORMALIZATION',
        title: `Adoptar ${topFrameworks[0].framework.name} como marco de referencia principal`,
        description: topFrameworks[0].matchReason,
        ownerRole: 'Responsable de Datos / CIO',
        timeframe: '1-3 meses',
        dependency: 'N/A',
        expectedResult: `Alineación con ${topFrameworks[0].framework.name}`,
        order: itemOrder,
        caseId,
      }
    });
  }

  for (const phase of ['QUICK_WINS', 'FORMALIZATION', 'CONSOLIDATION', 'OPTIMIZATION']) {
    for (const rec of recommendations.filter(r => r.term === phase)) {
      itemOrder++;
      await prisma.roadmapItem.create({
        data: {
          phase,
          title: rec.title,
          description: rec.description,
          ownerRole: rec.framework?.name ? `${rec.framework.name} Lead` : 'Project Lead',
          timeframe: phaseDescriptions[phase],
          dependency: itemOrder > 1 ? `Fase anterior completada` : 'N/A',
          expectedResult: `${rec.dimension?.name || 'Dimensión'} mejorado a nivel objetivo`,
          order: itemOrder,
          caseId,
        },
      });
    }
  }

  return itemOrder;
}

// ─── PIPELINE COMPLETO ───
export async function runCompleteAnalysis(caseId: string): Promise<AnalysisResult> {
  await processAssessmentScore(caseId);
  await detectGaps(caseId);
  await runFrameworkMatching(caseId);
  await generateRecommendations(caseId);
  await generateRoadmap(caseId);

  const results = await prisma.assessmentResult.findMany({ where: { caseId }, include: { dimension: true } });
  const gaps = await prisma.gap.findMany({ where: { caseId }, include: { dimension: true } });
  const recommendations = await prisma.recommendation.findMany({ where: { caseId }, include: { framework: true, dimension: true } });
  const roadmapItems = await prisma.roadmapItem.findMany({ where: { caseId }, orderBy: { order: 'asc' } });
  const theCase = await prisma.case.findUnique({ where: { id: caseId } });
  const matched = await prisma.matchedFramework.findMany({ where: { caseId }, include: { framework: true }, orderBy: { priorityRank: 'asc' } });

  return {
    globalScore: theCase?.globalScore || 0,
    results,
    gaps,
    recommendations,
    roadmapItems,
    matchedFrameworks: matched,
  };
}
