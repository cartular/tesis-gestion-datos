import { NextResponse } from 'next/server';
import prisma from '@/lib/db';

const DIMENSIONS = [
  { name: 'GOBERNANZA Y ESTRATEGIA', weight: 1.0 },
  { name: 'CALIDAD DEL DATO', weight: 1.0 },
  { name: 'SEGURIDAD Y GESTIÓN DEL RIESGO', weight: 1.0 },
  { name: 'PROCESOS Y OPERACIONES DE DATOS', weight: 1.0 },
  { name: 'ARQUITECTURA E INTEGRACIÓN', weight: 1.0 },
  { name: 'MADUREZ ORGANIZACIONAL Y CULTURA', weight: 1.0 },
];

const QUESTIONS = [
  // DIMENSIÓN 1: GOBERNANZA Y ESTRATEGIA
  { dimIndex: 0, order: 1, domainName: 'I1.1 Estrategia', criterionType: 'POLICY', text: '¿Existe un documento formal, aprobado por la alta dirección, que describa la Estrategia de Datos?', description: 'Escala 0-5. Evidencia: Documento firmado.' },
  { dimIndex: 0, order: 2, domainName: 'I1.1 Estrategia', criterionType: 'METRIC', text: '¿El documento de estrategia incluye KPIs específicos vinculados a objetivos comerciales?', description: 'Sí (5) / No (0). Evidencia: Matriz de KPIs.' },
  { dimIndex: 0, order: 3, domainName: 'I1.1 Estrategia', criterionType: 'PROCESS', text: '¿Se registran formalmente revisiones de la estrategia al menos una vez al año?', description: 'Sí (5) / No (0). Evidencia: Control de versiones.' },
  { dimIndex: 0, order: 4, domainName: 'I1.1 Estrategia', criterionType: 'CONTROL', text: '¿Se realiza seguimiento del avance de iniciativas estratégicas mediante tableros?', description: 'Escala 0-5. Evidencia: Dashboards.' },
  
  { dimIndex: 0, order: 5, domainName: 'I1.2 Estructura', criterionType: 'ROLE', text: '¿Existe un Comité de Gobierno de Datos con representación de negocio e IT?', description: 'Escala 0-5. Evidencia: Organigrama.' },
  { dimIndex: 0, order: 6, domainName: 'I1.2 Estructura', criterionType: 'PROCESS', text: '¿Se documentan las decisiones tomadas por el Comité en actas oficiales?', description: 'Sí (5) / No (0). Evidencia: Actas.' },
  { dimIndex: 0, order: 7, domainName: 'I1.2 Estructura', criterionType: 'CONTROL', text: '¿Existe un cronograma anual establecido para las reuniones y se cumple?', description: 'Sí (5) / No (0). Evidencia: Calendario y asistencia.' },
  { dimIndex: 0, order: 8, domainName: 'I1.2 Estructura', criterionType: 'METRIC', text: '¿Se evalúa la eficacia de las decisiones del Comité mediante métricas?', description: 'Escala 0-5. Evidencia: Reportes de efectividad.' },
  
  { dimIndex: 0, order: 9, domainName: 'I1.3 Roles', criterionType: 'ROLE', text: '¿Están documentados y publicados los roles específicos (Data Owner, Data Steward)?', description: 'Escala 0-5. Evidencia: RRHH o Intranet.' },
  { dimIndex: 0, order: 10, domainName: 'I1.3 Roles', criterionType: 'PROCESS', text: '¿Existe una matriz RACI para los procesos de datos?', description: 'Escala 0-5. Evidencia: Documento RACI.' },
  { dimIndex: 0, order: 11, domainName: 'I1.3 Roles', criterionType: 'CONTROL', text: '¿Las personas firman o aceptan formalmente sus responsabilidades de datos?', description: 'Sí (5) / No (0). Evidencia: Firmas o RRHH.' },
  { dimIndex: 0, order: 12, domainName: 'I1.3 Roles', criterionType: 'METRIC', text: '¿Se incluyen métricas de datos en las evaluaciones de desempeño del personal?', description: 'Escala 0-5. Evidencia: Plantillas RRHH.' },

  { dimIndex: 0, order: 13, domainName: 'I1.4 Políticas', criterionType: 'POLICY', text: '¿Existe un repositorio centralizado con las políticas y estándares de datos?', description: 'Escala 0-5. Evidencia: Repositorio.' },
  { dimIndex: 0, order: 14, domainName: 'I1.4 Políticas', criterionType: 'PROCESS', text: '¿Las políticas de datos cuentan con un ciclo de revisión programado?', description: 'Sí (5) / No (0). Evidencia: Historial de versiones.' },
  { dimIndex: 0, order: 15, domainName: 'I1.4 Políticas', criterionType: 'CONTROL', text: '¿Se audita periódicamente el nivel de cumplimiento de las políticas?', description: 'Escala 0-5. Evidencia: Informes auditoría.' },
  { dimIndex: 0, order: 16, domainName: 'I1.4 Políticas', criterionType: 'POLICY', text: '¿Existen consecuencias documentadas para los incumplimientos de política?', description: 'Sí (5) / No (0). Evidencia: Régimen disciplinario.' },

  // DIMENSIÓN 2: CALIDAD DEL DATO
  { dimIndex: 1, order: 17, domainName: 'I2.1 Métricas', criterionType: 'METRIC', text: '¿Están documentadas las reglas de calidad (exactitud, completitud) para datos críticos?', description: 'Escala 0-5. Evidencia: Catálogo de reglas.' },
  { dimIndex: 1, order: 18, domainName: 'I2.1 Métricas', criterionType: 'CONTROL', text: '¿Existen tableros automáticos de calidad de datos?', description: 'Escala 0-5. Evidencia: Dashboards calidad.' },
  { dimIndex: 1, order: 19, domainName: 'I2.1 Métricas', criterionType: 'PROCESS', text: '¿Se guarda un registro histórico (log) de mediciones para analizar tendencias?', description: 'Sí (5) / No (0). Evidencia: Histórico BD.' },
  { dimIndex: 1, order: 20, domainName: 'I2.1 Métricas', criterionType: 'CONTROL', text: '¿Se disparan alertas automáticas cuando una métrica cae bajo el umbral?', description: 'Sí (5) / No (0). Evidencia: Alertas de sistema.' },

  { dimIndex: 1, order: 21, domainName: 'I2.2 Perfilado', criterionType: 'PROCESS', text: '¿Se ejecutan rutinas de perfilado (Data Profiling) antes de incorporar nuevas fuentes?', description: 'Escala 0-5. Evidencia: Informes perfilado.' },
  { dimIndex: 1, order: 22, domainName: 'I2.2 Perfilado', criterionType: 'PROCESS', text: '¿Existe procedimiento documentado de limpieza (Data Cleansing) en origen?', description: 'Escala 0-5. Evidencia: Manual SOP.' },
  { dimIndex: 1, order: 23, domainName: 'I2.2 Perfilado', criterionType: 'METRIC', text: '¿Se miden los defectos prevenidos en origen en lugar de solo los limpiados a posteriori?', description: 'Sí (5) / No (0). Evidencia: Rechazos de interfaz.' },
  { dimIndex: 1, order: 24, domainName: 'I2.2 Perfilado', criterionType: 'CONTROL', text: '¿Las correcciones masivas requieren aprobación del Data Owner?', description: 'Sí (5) / No (0). Evidencia: Tickets aprobados.' },

  { dimIndex: 1, order: 25, domainName: 'I2.3 Incidentes', criterionType: 'PROCESS', text: '¿Existe sistema centralizado para reportar problemas exclusivos de datos?', description: 'Escala 0-5. Evidencia: ITSM/Jira.' },
  { dimIndex: 1, order: 26, domainName: 'I2.3 Incidentes', criterionType: 'POLICY', text: '¿Se clasifica la severidad de incidentes según impacto en negocio?', description: 'Sí (5) / No (0). Evidencia: Matriz clasificación.' },
  { dimIndex: 1, order: 27, domainName: 'I2.3 Incidentes', criterionType: 'METRIC', text: '¿Se mide el tiempo medio de resolución (MTTR) de incidentes de calidad?', description: 'Escala 0-5. Evidencia: Reportes MTTR.' },
  { dimIndex: 1, order: 28, domainName: 'I2.3 Incidentes', criterionType: 'PROCESS', text: '¿Se realiza análisis causa raíz (RCA) para problemas recurrentes?', description: 'Sí (5) / No (0). Evidencia: Reportes RCA.' },

  { dimIndex: 1, order: 29, domainName: 'I2.4 MDM', criterionType: 'ARCHITECTURE', text: '¿Existe un registro oficial (Golden Record) centralizado de maestros (ej. Cliente)?', description: 'Escala 0-5. Evidencia: Sistema MDM.' },
  { dimIndex: 1, order: 30, domainName: 'I2.4 MDM', criterionType: 'ARCHITECTURE', text: '¿Los sistemas periféricos consumen datos maestros del repositorio central?', description: 'Escala 0-5. Evidencia: Diagramas integración.' },
  { dimIndex: 1, order: 31, domainName: 'I2.4 MDM', criterionType: 'PROCESS', text: '¿Existen procedimientos CRUD documentados para el sistema de datos maestros?', description: 'Sí (5) / No (0). Evidencia: Manual CRUD.' },
  { dimIndex: 1, order: 32, domainName: 'I2.4 MDM', criterionType: 'METRIC', text: '¿Se miden los registros duplicados en el repositorio maestro automáticamente?', description: 'Sí (5) / No (0). Evidencia: Métricas duplicidad.' },

  // DIMENSIÓN 3: SEGURIDAD
  { dimIndex: 2, order: 33, domainName: 'I3.1 Política Seg', criterionType: 'POLICY', text: '¿Existe política documentada de clasificación de información (Público, Confidencial...)?', description: 'Escala 0-5. Evidencia: Política.' },
  { dimIndex: 2, order: 34, domainName: 'I3.1 Política Seg', criterionType: 'CONTROL', text: '¿Las bases de datos están etiquetadas según niveles de confidencialidad?', description: 'Escala 0-5. Evidencia: Metadatos/DLP.' },
  { dimIndex: 2, order: 35, domainName: 'I3.1 Política Seg', criterionType: 'POLICY', text: '¿La política estipula requisitos de cifrado para datos confidenciales?', description: 'Sí (5) / No (0). Evidencia: Párrafo criptografía.' },
  { dimIndex: 2, order: 36, domainName: 'I3.1 Política Seg', criterionType: 'CONTROL', text: '¿El personal firma acuerdo NDA antes de acceder a datos restringidos?', description: 'Sí (5) / No (0). Evidencia: Contratos NDA.' },

  { dimIndex: 2, order: 37, domainName: 'I3.2 Riesgos', criterionType: 'PROCESS', text: '¿Existe matriz de riesgos documentada con amenazas a los activos de datos?', description: 'Escala 0-5. Evidencia: Matriz de riesgos.' },
  { dimIndex: 2, order: 38, domainName: 'I3.2 Riesgos', criterionType: 'CONTROL', text: '¿Se ejecutan pruebas de penetración (Penetration Testing) anuales sobre BDs?', description: 'Sí (5) / No (0). Evidencia: Informes Pentesting.' },
  { dimIndex: 2, order: 39, domainName: 'I3.2 Riesgos', criterionType: 'PROCESS', text: '¿Los riesgos cuentan con plan de tratamiento documentado con responsables?', description: 'Escala 0-5. Evidencia: Risk Treatment Plan.' },
  { dimIndex: 2, order: 40, domainName: 'I3.2 Riesgos', criterionType: 'CONTROL', text: '¿El comité de riesgos revisa niveles de riesgo residual de datos en un tablero?', description: 'Sí (5) / No (0). Evidencia: Tablero GRC.' },

  { dimIndex: 2, order: 41, domainName: 'I3.3 Accesos', criterionType: 'CONTROL', text: '¿Las solicitudes de acceso a BBDD requieren aprobación del Data Owner?', description: 'Escala 0-5. Evidencia: IAM o tickets.' },
  { dimIndex: 2, order: 42, domainName: 'I3.3 Accesos', criterionType: 'PROCESS', text: '¿Se realiza recertificación periódica para revocar accesos innecesarios?', description: 'Escala 0-5. Evidencia: Reportes recertificación.' },
  { dimIndex: 2, order: 43, domainName: 'I3.3 Accesos', criterionType: 'CONTROL', text: '¿Se exige MFA para acceso a repositorios críticos o VPN?', description: 'Sí (5) / No (0). Evidencia: Políticas Directorio Activo.' },
  { dimIndex: 2, order: 44, domainName: 'I3.3 Accesos', criterionType: 'CONTROL', text: '¿Accesos genéricos y de DBA son monitoreados por bóvedas (PAM)?', description: 'Sí (5) / No (0). Evidencia: Plataforma PAM.' },

  { dimIndex: 2, order: 45, domainName: 'I3.4 Incidentes', criterionType: 'PROCESS', text: '¿Existe un plan documentado de respuesta a incidentes de seguridad (IRP)?', description: 'Escala 0-5. Evidencia: Plan IRP.' },
  { dimIndex: 2, order: 46, domainName: 'I3.4 Incidentes', criterionType: 'CONTROL', text: '¿Se simula o prueba el plan de respuesta a incidentes anualmente?', description: 'Sí (5) / No (0). Evidencia: Reporte simulacro.' },
  { dimIndex: 2, order: 47, domainName: 'I3.4 Incidentes', criterionType: 'CONTROL', text: '¿Se monitorean logs de BBDD mediante SIEM u homólogo?', description: 'Escala 0-5. Evidencia: SIEM.' },
  { dimIndex: 2, order: 48, domainName: 'I3.4 Incidentes', criterionType: 'METRIC', text: '¿Se generan métricas de incidentes como MTTD y MTTR?', description: 'Sí (5) / No (0). Evidencia: Reportes SOC.' },

  { dimIndex: 2, order: 49, domainName: 'I3.5 Terceros', criterionType: 'POLICY', text: '¿Se exige DPA o cláusulas formales de ciberseguridad a proveedores de datos?', description: 'Escala 0-5. Evidencia: Plantilla contratos.' },
  { dimIndex: 2, order: 50, domainName: 'I3.5 Terceros', criterionType: 'PROCESS', text: '¿Se evalúa documentadamente la seguridad de terceros antes de compartir datos?', description: 'Escala 0-5. Evidencia: Due diligence vendor.' },
  { dimIndex: 2, order: 51, domainName: 'I3.5 Terceros', criterionType: 'CONTROL', text: '¿Se exige que proveedores críticos presenten certificaciones anuales (SOC2, ISO)?', description: 'Sí (5) / No (0). Evidencia: Repositorio certificaciones.' },
  { dimIndex: 2, order: 52, domainName: 'I3.5 Terceros', criterionType: 'PROCESS', text: '¿Existe un inventario actualizado de terceros con acceso a sistemas de datos?', description: 'Sí (5) / No (0). Evidencia: CMDB o GRC.' },

  // DIMENSIÓN 4: PROCESOS Y OPERACIONES
  { dimIndex: 3, order: 53, domainName: 'I4.1 Retención', criterionType: 'POLICY', text: '¿Existe política de retención que defina tiempos de almacenamiento por categoría?', description: 'Escala 0-5. Evidencia: Política retención.' },
  { dimIndex: 3, order: 54, domainName: 'I4.1 Retención', criterionType: 'PROCESS', text: '¿Los procesos de archivado/borrado antiguo se ejecutan automatizadamente?', description: 'Escala 0-5. Evidencia: Logs archivado.' },
  { dimIndex: 3, order: 55, domainName: 'I4.1 Retención', criterionType: 'CONTROL', text: '¿Se emiten certificados de destrucción segura al dar de baja hardware?', description: 'Sí (5) / No (0). Evidencia: Certificados destrucción.' },
  { dimIndex: 3, order: 56, domainName: 'I4.1 Retención', criterionType: 'CONTROL', text: '¿Las BDs productivas cuentan con backups diarios programados y automáticos?', description: 'Escala 0-5. Evidencia: Logs de Backup.' },

  { dimIndex: 3, order: 57, domainName: 'I4.2 SLAs', criterionType: 'POLICY', text: '¿Están documentados y firmados SLAs de disponibilidad para plataformas críticas?', description: 'Escala 0-5. Evidencia: SLAs firmados.' },
  { dimIndex: 3, order: 58, domainName: 'I4.2 SLAs', criterionType: 'METRIC', text: '¿Se mide automáticamente el cumplimiento de ventanas de carga de datos (ETL)?', description: 'Escala 0-5. Evidencia: Tableros orquestador.' },
  { dimIndex: 3, order: 59, domainName: 'I4.2 SLAs', criterionType: 'CONTROL', text: '¿Existen alertas cuando un SLA de carga de datos está en riesgo de incumplirse?', description: 'Sí (5) / No (0). Evidencia: Notificaciones de sistema.' },
  { dimIndex: 3, order: 60, domainName: 'I4.2 SLAs', criterionType: 'PROCESS', text: '¿Se presentan reportes mensuales de SLAs al Comité o Gerencia?', description: 'Sí (5) / No (0). Evidencia: Reportes ejecutivos.' },

  { dimIndex: 3, order: 61, domainName: 'I4.3 Cambios', criterionType: 'PROCESS', text: '¿Existe comité (ej. CAB) que apruebe cambios estructurales en BBDD productivas?', description: 'Escala 0-5. Evidencia: Actas CAB.' },
  { dimIndex: 3, order: 62, domainName: 'I4.3 Cambios', criterionType: 'PROCESS', text: '¿Se documenta análisis de impacto sobre datos previo al pase a producción?', description: 'Escala 0-5. Evidencia: Tickets análisis impacto.' },
  { dimIndex: 3, order: 63, domainName: 'I4.3 Cambios', criterionType: 'CONTROL', text: '¿Se exige plan de reversión (Rollback) por cada cambio en los esquemas?', description: 'Sí (5) / No (0). Evidencia: Documentos RFC.' },
  { dimIndex: 3, order: 64, domainName: 'I4.3 Cambios', criterionType: 'PROCESS', text: '¿Los despliegues en BD se hacen vía CI/CD en vez de manualmente?', description: 'Sí (5) / No (0). Evidencia: Pipelines GitLab/Azure.' },

  { dimIndex: 3, order: 65, domainName: 'I4.4 Auditoría', criterionType: 'CONTROL', text: '¿Se auditan los procesos de datos al menos anualmente (interna/externa)?', description: 'Escala 0-5. Evidencia: Reportes auditoría.' },
  { dimIndex: 3, order: 66, domainName: 'I4.4 Auditoría', criterionType: 'PROCESS', text: '¿Hallazgos de auditoría se convierten en remediación con responsables y fechas?', description: 'Escala 0-5. Evidencia: Issue Tracker.' },
  { dimIndex: 3, order: 67, domainName: 'I4.4 Auditoría', criterionType: 'PROCESS', text: '¿Existen mecanismos formales para recopilar feedback de usuarios de datos?', description: 'Sí (5) / No (0). Evidencia: Encuestas satisfacción.' },
  { dimIndex: 3, order: 68, domainName: 'I4.4 Auditoría', criterionType: 'METRIC', text: '¿Se usan métricas de desempeño para identificar ineficiencias y automatizar?', description: 'Sí (5) / No (0). Evidencia: Casos de negocio automatización.' },

  // DIMENSIÓN 5: ARQUITECTURA
  { dimIndex: 4, order: 69, domainName: 'I5.1 Catálogo', criterionType: 'ARCHITECTURE', text: '¿Existe catálogo centralizado de los principales activos de datos y sistemas?', description: 'Escala 0-5. Evidencia: Data Catalog.' },
  { dimIndex: 4, order: 70, domainName: 'I5.1 Catálogo', criterionType: 'CONTROL', text: '¿El catálogo se actualiza leyendo metadatos automáticamente (scanners)?', description: 'Escala 0-5. Evidencia: Configuraciones escáneres.' },
  { dimIndex: 4, order: 71, domainName: 'I5.1 Catálogo', criterionType: 'ROLE', text: '¿Los datasets en catálogo tienen asignado explícitamente a su Data Owner?', description: 'Sí (5) / No (0). Evidencia: Vistas catálogo.' },
  { dimIndex: 4, order: 72, domainName: 'I5.1 Catálogo', criterionType: 'METRIC', text: '¿Se audita métricamente la completitud del catálogo de datos?', description: 'Sí (5) / No (0). Evidencia: Dashboards adopción.' },

  { dimIndex: 4, order: 73, domainName: 'I5.2 Linaje', criterionType: 'ARCHITECTURE', text: '¿Se documenta el linaje de datos desde el origen hasta los reportes de KPIs?', description: 'Escala 0-5. Evidencia: Diagramas linaje.' },
  { dimIndex: 4, order: 74, domainName: 'I5.2 Linaje', criterionType: 'ARCHITECTURE', text: '¿El linaje se genera dinámicamente mediante escaneo automatizado (parsers)?', description: 'Escala 0-5. Evidencia: Herramientas linaje activo.' },
  { dimIndex: 4, order: 75, domainName: 'I5.2 Linaje', criterionType: 'PROCESS', text: '¿El linaje documenta también lógicas de transformación (Source-to-Target)?', description: 'Sí (5) / No (0). Evidencia: Metadatos mapeo.' },
  { dimIndex: 4, order: 76, domainName: 'I5.2 Linaje', criterionType: 'CONTROL', text: '¿Se obliga el uso de linaje documentado al analizar incidentes de datos?', description: 'Sí (5) / No (0). Evidencia: Tickets RCA con linaje.' },

  { dimIndex: 4, order: 77, domainName: 'I5.3 Glosario', criterionType: 'ARCHITECTURE', text: '¿Existe Glosario de Negocio centralizado con términos y métricas definidos?', description: 'Escala 0-5. Evidencia: Plataforma Glosario.' },
  { dimIndex: 4, order: 78, domainName: 'I5.3 Glosario', criterionType: 'PROCESS', text: '¿Las definiciones de Glosario requieren aprobación formal de Data Steward/Owner?', description: 'Sí (5) / No (0). Evidencia: Flujos de aprobación.' },
  { dimIndex: 4, order: 79, domainName: 'I5.3 Glosario', criterionType: 'ARCHITECTURE', text: '¿Existen Diccionarios de Datos técnicos de BBDDs críticas?', description: 'Escala 0-5. Evidencia: Diccionarios técnicos.' },
  { dimIndex: 4, order: 80, domainName: 'I5.3 Glosario', criterionType: 'ARCHITECTURE', text: '¿Se mapean lógicamente los términos de negocio con diccionarios técnicos?', description: 'Sí (5) / No (0). Evidencia: Vínculos en catálogo.' },

  { dimIndex: 4, order: 81, domainName: 'I5.4 Integración', criterionType: 'ARCHITECTURE', text: '¿Existe diagrama de Arquitectura de Integración actualizado (Lakes, DWH, APIs)?', description: 'Escala 0-5. Evidencia: Diagramas arquitectura.' },
  { dimIndex: 4, order: 82, domainName: 'I5.4 Integración', criterionType: 'ARCHITECTURE', text: '¿Las transferencias de datos críticas son automáticas (APIs/ETL) y no manuales?', description: 'Escala 0-5. Evidencia: Catálogo APIs.' },
  { dimIndex: 4, order: 83, domainName: 'I5.4 Integración', criterionType: 'POLICY', text: '¿Existen estándares documentados de diseño para crear nuevas integraciones?', description: 'Sí (5) / No (0). Evidencia: Lineamientos arquitectura.' },
  { dimIndex: 4, order: 84, domainName: 'I5.4 Integración', criterionType: 'METRIC', text: '¿Se monitorea latencia y volumen en plataformas de integración en tableros?', description: 'Sí (5) / No (0). Evidencia: Dashboards APM.' },

  // DIMENSIÓN 6: CULTURA
  { dimIndex: 5, order: 85, domainName: 'I6.1 Capacitación', criterionType: 'PROCESS', text: '¿Existe plan formal de alfabetización en datos (Data Literacy) en RRHH?', description: 'Escala 0-5. Evidencia: Malla curricular.' },
  { dimIndex: 5, order: 86, domainName: 'I6.1 Capacitación', criterionType: 'PROCESS', text: '¿El programa cuenta con módulos ajustados por nivel o rol organizativo?', description: 'Sí (5) / No (0). Evidencia: Rutas LMS.' },
  { dimIndex: 5, order: 87, domainName: 'I6.1 Capacitación', criterionType: 'METRIC', text: '¿Se mide porcentaje de empleados que completan la capacitación de datos?', description: 'Escala 0-5. Evidencia: Reportes LMS.' },
  { dimIndex: 5, order: 88, domainName: 'I6.1 Capacitación', criterionType: 'PROCESS', text: '¿El material formativo es actualizado al menos de manera anual?', description: 'Sí (5) / No (0). Evidencia: Fechas actualización.' },

  { dimIndex: 5, order: 89, domainName: 'I6.2 Adopción BI', criterionType: 'ARCHITECTURE', text: '¿Existen plataformas de BI o analítica centralizadas para el negocio?', description: 'Escala 0-5. Evidencia: Licencias BI.' },
  { dimIndex: 5, order: 90, domainName: 'I6.2 Adopción BI', criterionType: 'METRIC', text: '¿Se mide la adopción analizando logs de acceso a los tableros?', description: 'Escala 0-5. Evidencia: Dashboards de uso BI.' },
  { dimIndex: 5, order: 91, domainName: 'I6.2 Adopción BI', criterionType: 'POLICY', text: '¿Existe catálogo de reportes certificados para distinguirlos de los no oficiales?', description: 'Sí (5) / No (0). Evidencia: Marcas de certificación.' },
  { dimIndex: 5, order: 92, domainName: 'I6.2 Adopción BI', criterionType: 'PROCESS', text: '¿Existen foros, comunidades de práctica o canales activos sobre datos?', description: 'Sí (5) / No (0). Evidencia: Canales Teams/Slack.' },

  { dimIndex: 5, order: 93, domainName: 'I6.3 Presupuesto', criterionType: 'PROCESS', text: '¿Existe un centro de costos o partida formal destinada a iniciativas de datos?', description: 'Escala 0-5. Evidencia: Presupuesto anual.' },
  { dimIndex: 5, order: 94, domainName: 'I6.3 Presupuesto', criterionType: 'PROCESS', text: '¿El presupuesto cubre licenciamiento, capacitación y roles sin requerir fondos extra?', description: 'Sí (5) / No (0). Evidencia: Desglose presupuesto.' },
  { dimIndex: 5, order: 95, domainName: 'I6.3 Presupuesto', criterionType: 'METRIC', text: '¿Se mide y justifica el ROI de los proyectos de gobierno/calidad de datos?', description: 'Escala 0-5. Evidencia: Casos negocio post-mortem.' },
  { dimIndex: 5, order: 96, domainName: 'I6.3 Presupuesto', criterionType: 'PROCESS', text: '¿Se evalúa el presupuesto anual de datos en base al desempeño previo?', description: 'Sí (5) / No (0). Evidencia: Actas revisión financiera.' },

  { dimIndex: 5, order: 97, domainName: 'I6.4 Evaluación', criterionType: 'PROCESS', text: '¿Se ejecutó un assessment formal de madurez de datos en los últimos 2 años?', description: 'Escala 0-5. Evidencia: Informe Assessment.' },
  { dimIndex: 5, order: 98, domainName: 'I6.4 Evaluación', criterionType: 'CONTROL', text: '¿Los resultados del assessment fueron presentados al comité ejecutivo?', description: 'Sí (5) / No (0). Evidencia: Presentación directorio.' },
  { dimIndex: 5, order: 99, domainName: 'I6.4 Evaluación', criterionType: 'PROCESS', text: '¿La brecha detectada se tradujo en un Roadmap estructurado de mejora?', description: 'Escala 0-5. Evidencia: Documento Roadmap.' },
  { dimIndex: 5, order: 100, domainName: 'I6.4 Evaluación', criterionType: 'PROCESS', text: '¿El Roadmap cuenta con presupuesto asignado y responsables de ejecución?', description: 'Sí (5) / No (0). Evidencia: Charters de proyecto.' }
];

export async function GET() {
  try {
    // Verificar si ya hay preguntas
    const countQ = await prisma.question.count();
    if (countQ >= 100) {
      return NextResponse.json({ success: true, message: 'La base de datos ya contiene las preguntas, no se requiere seeding.' });
    }

    // Insertar/Obtener Dimensiones
    const createdDimensions = [];
    for (const d of DIMENSIONS) {
      // Buscar por nombre o crear
      let dim = await prisma.dimension.findFirst({ where: { name: d.name } });
      if (!dim) {
        dim = await prisma.dimension.create({ data: d });
      }
      createdDimensions.push(dim);
    }

    // Insertar Preguntas asociadas
    let count = 0;
    for (const q of QUESTIONS) {
      const dimId = createdDimensions[q.dimIndex].id;
      
      // Chequear si existe para no duplicar en caso de corrida parcial
      const exists = await prisma.question.findFirst({
        where: { text: q.text, dimensionId: dimId }
      });

      if (!exists) {
        await prisma.question.create({
          data: {
            text: q.text,
            description: q.description,
            order: q.order,
            domainName: q.domainName,
            criterionType: q.criterionType,
            dimensionId: dimId,
            weight: 1.0,
          }
        });
        count++;
      }
    }

    return NextResponse.json({ success: true, message: `Seeded ${count} Questions successfully.` });
  } catch (error) {
    console.error('Seed error:', error);
    return NextResponse.json({ success: false, error: String(error) }, { status: 500 });
  }
}
