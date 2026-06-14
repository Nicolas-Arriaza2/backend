import Anthropic from '@anthropic-ai/sdk';

const MODELO = 'claude-opus-4-5';

export async function generarResumen({ emprendimiento, ejes, tareas, sesiones }) {
  const client = new Anthropic({ apiKey: process.env.CLAUDE_API_KEY });

  const prompt = armarPrompt({ emprendimiento, ejes, tareas, sesiones });

  const message = await client.messages.create({
    model: MODELO,
    max_tokens: 1024,
    messages: [{ role: 'user', content: prompt }],
  });

  return {
    contenido: message.content[0].text,
    modelo: MODELO,
  };
}

function armarPrompt({ emprendimiento, ejes, tareas, sesiones }) {
  const ejesTexto = ejes.length
    ? ejes.map(e => `  - ${e.eje}: ${e.estado} (${e.progreso}%)`).join('\n')
    : '  Sin datos de ejes';

  const tareasTexto = tareas.length
    ? tareas.map(t => `  - [${t.estado}] ${t.titulo}${t.fecha_limite ? ` (límite: ${t.fecha_limite})` : ''}`).join('\n')
    : '  Sin tareas registradas';

  const sesionesTexto = sesiones.length
    ? sesiones.map(s => `  - ${new Date(s.fecha).toLocaleDateString('es-CL')}: ${s.notas || 'sin notas'}`).join('\n')
    : '  Sin sesiones registradas';

  return `Eres un asistente de mentoría para emprendedores latinoamericanos. Genera un resumen claro y motivador del avance del siguiente emprendimiento.

## Emprendimiento
Nombre: ${emprendimiento.nombre}
Descripción: ${emprendimiento.descripcion || 'Sin descripción'}
Estado: ${emprendimiento.estado}

## Avance por ejes
${ejesTexto}

## Tareas
${tareasTexto}

## Últimas sesiones
${sesionesTexto}

Redacta un resumen de 3-4 párrafos: logros destacados, áreas que necesitan atención, y próximos pasos sugeridos. Tono constructivo y directo. Sin usar markdown.`;
}
