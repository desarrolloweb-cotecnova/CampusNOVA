// Generación del "Acta Entrega de Inventario" de un responsable, según el
// formato controlado de Infraestructura Física (versión 5, 2026-12-15).
//
// Es un documento estandarizado: encabezado, columnas, nota, firmas y control de
// cambios reproducen la plantilla de Word. No alterarlos sin una nueva versión
// aprobada; al cambiar de versión, actualizar FORMATO, CONTROL_CAMBIOS y, si
// aplica, NOTA_LEGAL a la vez.
//
// La plantilla original está en papel oficio; aquí se emite en Carta horizontal,
// como el resto de documentos imprimibles, conservando las proporciones.
import jsPDF from 'jspdf';
import autoTable, { type RowInput, type UserOptions } from 'jspdf-autotable';
import type { ActivoFijo, EspacioFisico, Profile } from '@/types/types';
import { anchosColumnas, cargarLogo, FORMATO_IMPRESION, slug } from '@/lib/acta-comun';
import { LOGO_COTECNOVA_URL } from '@/lib/assets';

/** Datos de control del formato, tal como figuran en la plantilla aprobada. */
const FORMATO = {
  proceso: 'INFRAESTRUCTURA FISICA',
  titulo: 'ACTA ENTREGA DE INVENTARIO',
  version: '5',
  fecha: '2026-12-15',
  revision: 'Fecha de Revisión: Diciembre,15 de 2026',
};

/** Historial de la plantilla: versión anterior, detalle, versión nueva y fecha. */
const CONTROL_CAMBIOS = [
  ['3', 'Ajuste en la nota al final del registro', '4', '2026-10-30'],
  ['4', 'Ajuste en dependencia, se agrega motivo', '5', '2026-12-15'],
];

/** Nota legal de la plantilla (texto literal, no corregir). */
const NOTA_LEGAL =
  'De acuerdo con lo expuesto en el reglamento interno de trabajo capitulo XII, articulo 53, es ' +
  'responsabilidad del colaborador la custodia de los activos y salvo eventos de deterioro normal. ' +
  'En comprobarse alguna perdida o daño en los equipos y elementos de trabajo que sean causados por ' +
  'negligencia o indebida utilización por parte del trabajador, el empleador podrá exigir el pago de ' +
  'los costos de reparación o reposición. Para realizar el descuento de nómina o pago de liquidación ' +
  'se contará con la autorización previa y escrita del trabajador, o se procederá a través de los ' +
  'mecanismos legales correspondientes. Todo activo que esté a su cargo no podrá ser trasladado sin ' +
  'previa aprobación del Director de Inventario.';

const FIRMAS = ['COLABORADOR QUE RECIBE', 'RESPONSABLE MOVIMIENTO ACTIVO', 'DIRECTOR DE INVENTARIO'];

const VERDE_CELDA: [number, number, number] = [215, 225, 215]; // #D7E1D7
const VERDE_BORDE: [number, number, number] = [185, 203, 185]; // #B9CBB9
const NEGRO: [number, number, number] = [0, 0, 0];

/**
 * Activos fijos que están a nombre de un responsable. Un activo tiene un único
 * responsable, aunque el espacio que lo alberga esté compartido entre varios:
 * por eso el acta por espacio se levanta sobre este subconjunto.
 */
export function activosDeResponsable(activos: ActivoFijo[], nombre: string | null): ActivoFijo[] {
  const objetivo = nombre?.trim() || '';
  return activos.filter(a => (a.responsable?.trim() || '') === objetivo);
}

export interface ActaInventarioParams {
  /** Responsable al que se le levanta el acta. */
  responsable: Profile;
  /** Espacios físicos asignados al responsable. */
  espacios: EspacioFisico[];
  /** Activos fijos vigentes de esos espacios. */
  activos: ActivoFijo[];
  /** Motivo de la entrega (p. ej. "Vacaciones"); lo escribe quien genera el acta. */
  motivo: string;
  /**
   * Alcance del acta. `'responsable'` (por defecto) cubre todos los espacios a
   * cargo; `'espacio'`, solo el espacio desde cuya ficha se emite. Cambia el
   * nombre del archivo.
   */
  alcance?: 'responsable' | 'espacio';
}

export async function generarActaInventarioPDF({
  responsable,
  espacios,
  activos,
  motivo,
  alcance = 'responsable',
}: ActaInventarioParams): Promise<void> {
  const porEspacio = alcance === 'espacio' && espacios.length === 1;
  const logo = await cargarLogo(LOGO_COTECNOVA_URL, 1);

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: FORMATO_IMPRESION });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 15;
  const anchoUtil = pageW - margin * 2;
  const headerTop = 10;
  const headerBottom = 33; // y donde puede empezar el contenido bajo el encabezado
  const bottom = 12;

  /** Encabezado de control del formato; se dibuja al final, ya con el total de páginas. */
  const drawHeader = (pagina: number, total: number) => {
    const logoW = anchoUtil / 4;
    const celda = (
      texto: string, x: number, y: number, w: number, h: number,
      { verde = false, size = 10 } = {},
    ) => {
      doc.setFillColor(...VERDE_CELDA);
      doc.rect(x, y, w, h, verde ? 'FD' : 'S');
      doc.setFontSize(size);
      doc.text(texto, x + w / 2, y + h / 2, { align: 'center', baseline: 'middle' });
    };
    doc.setDrawColor(...VERDE_BORDE);
    doc.setLineWidth(0.4);
    doc.setTextColor(...NEGRO);
    doc.setFont('helvetica', 'bold');
    celda('', margin, headerTop, logoW, 12);
    if (logo) {
      const h = 11;
      const w = h * logo.ratio;
      doc.addImage(logo.dataUrl, 'PNG', margin + (logoW - w) / 2, headerTop + 0.5, w, h, 'logo', 'FAST');
    }
    celda(FORMATO.proceso, margin + logoW, headerTop, anchoUtil - logoW, 5, { verde: true });
    celda(FORMATO.titulo, margin + logoW, headerTop + 5, anchoUtil - logoW, 7);
    const w = anchoUtil / 6;
    ['Versión:', FORMATO.version, 'Fecha:', FORMATO.fecha, 'Página', `${pagina} de ${total}`]
      .forEach((t, i) => celda(t, margin + w * i, headerTop + 12, w, 6, { verde: i % 2 === 0 }));
  };

  // ── Fecha, dependencia y motivo ────────────────────────────────────────
  const hoy = new Date();
  const dosCifras = (n: number) => String(n).padStart(2, '0');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(
    `FECHA: ${dosCifras(hoy.getDate())}/${dosCifras(hoy.getMonth() + 1)}/${hoy.getFullYear()}`,
    margin, headerBottom + 4,
  );

  const yCampos = headerBottom + 12;
  const altoRenglon = 5;
  /**
   * Etiqueta con su valor sobre la línea. Si el valor no cabe sigue en otro
   * renglón; si está vacío queda la línea para llenarla a mano. Devuelve los
   * renglones que ocupó.
   */
  const campo = (etiqueta: string, valor: string, desde: number, hasta: number): number => {
    doc.setFont('helvetica', 'bold');
    doc.text(etiqueta, desde, yCampos);
    const x = desde + doc.getTextWidth(etiqueta) + 2;
    doc.setFont('helvetica', 'normal');
    const renglones = doc.splitTextToSize(valor.trim(), hasta - x - 2) as string[];
    const total = Math.max(1, renglones.length);
    doc.setDrawColor(...NEGRO);
    doc.setLineWidth(0.3);
    for (let r = 0; r < total; r++) {
      const yRenglon = yCampos + r * altoRenglon;
      if (renglones[r]) doc.text(renglones[r], x + 1, yRenglon);
      doc.line(x, yRenglon + 1, hasta, yRenglon + 1);
    }
    return total;
  };
  // La dependencia es el lugar donde están los activos, es decir, su espacio. El
  // acta consolidada de un responsable puede abarcar varios: si son muchos no
  // caben en el campo y se remite a la columna que detalla la de cada activo.
  const idsConActivos = new Set(activos.map(a => a.espacio_id));
  const dependencias = [...new Set(
    espacios.filter(e => idsConActivos.has(e.id)).map(e => e.nombre?.trim()).filter(Boolean),
  )];
  const dependencia = dependencias.length > 3
    ? 'Varias (ver columna Ubicación y responsable)'
    : dependencias.join(' / ');
  const renglonesCampos = Math.max(
    campo('DEPENDENCIA:', dependencia, margin, margin + anchoUtil * 0.42),
    campo('MOTIVO:', motivo, margin + anchoUtil * 0.45, margin + anchoUtil),
  );

  // ── Tabla de activos ───────────────────────────────────────────────────
  // Se ordena por espacio y código, para que los bienes de un mismo lugar
  // queden seguidos al verificar físicamente.
  const espacioPorId = new Map(espacios.map(e => [e.id, e]));
  const codigoEspacio = (a: ActivoFijo) => espacioPorId.get(a.espacio_id ?? '')?.codigo || '';
  const ordenados = [...activos].sort((a, b) =>
    codigoEspacio(a).localeCompare(codigoEspacio(b)) || (a.codigo || '').localeCompare(b.codigo || ''),
  );

  const nombreResponsable = responsable.nombre?.trim() || '';
  /** "Espacio / colaborador / cargo". */
  const ubicacionYResponsable = (a: ActivoFijo): string => {
    const esp = espacioPorId.get(a.espacio_id ?? '');
    // En un espacio compartido el activo puede estar a nombre de otra persona:
    // se muestra su responsable real, y el cargo solo si es el titular del acta.
    const nombre = a.responsable?.trim() || nombreResponsable;
    return [
      esp && [esp.codigo, esp.nombre].filter(Boolean).join(' - '),
      nombre,
      nombre === nombreResponsable ? responsable.cargo?.trim() : '',
    ].filter(Boolean).join('\n');
  };

  // Cada activo tiene su propio código, así que la cantidad siempre es 1. Los
  // bienes sin serial registrado dejan la casilla en blanco para llenarla a mano.
  const body: RowInput[] = ordenados.map(a => [
    '1',
    a.nombre || '',
    a.categoria || '',
    ubicacionYResponsable(a),
    a.codigo || '',
    a.serial || '',
    a.estado || '',
    a.observaciones || '',
  ]);

  const estiloTabla: UserOptions = {
    theme: 'grid',
    headStyles: {
      fillColor: [255, 255, 255], textColor: NEGRO, fontStyle: 'bold',
      halign: 'center', valign: 'middle', lineColor: NEGRO, lineWidth: 0.3,
    },
    styles: {
      font: 'helvetica', fontSize: 8, cellPadding: 1.2, overflow: 'linebreak',
      valign: 'middle', textColor: NEGRO, lineColor: NEGRO, lineWidth: 0.3,
    },
    margin: { left: margin, right: margin, top: headerBottom, bottom },
  };

  autoTable(doc, {
    ...estiloTabla,
    startY: yCampos + (renglonesCampos - 1) * altoRenglon + 5,
    head: [[
      'CANT.', 'ACTIVO O BIEN MUEBLE', 'DESCRIPCIÓN', 'UBICACIÓN Y RESPONSABLE', 'CÓDIGO', 'SERIAL',
      'ESTADO\n(En funcionamiento, daño parcial, pérdida total)',
      'OBSERVACIÓN\n(Detalle el estado del bien)',
    ]],
    body,
    rowPageBreak: 'avoid',
    // Proporciones de la plantilla, con CÓDIGO y SERIAL algo más anchos (a
    // costa de DESCRIPCIÓN y OBSERVACIÓN) para que no se partan.
    columnStyles: Object.fromEntries(
      anchosColumnas([265, 744, 700, 800, 420, 560, 600, 911], anchoUtil).map((w, i) => [
        i, { cellWidth: w, halign: [0, 4, 6].includes(i) ? 'center' : 'left' },
      ]),
    ),
  });

  const finTabla = () =>
    (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  let y = finTabla();

  /** Salta de página si no cabe el bloque que sigue. */
  const ensure = (needed: number) => {
    if (y + needed > pageH - bottom) {
      doc.addPage();
      y = headerBottom;
    }
  };

  // ── Nota y firmas ──────────────────────────────────────────────────────
  // Van siempre en la misma hoja: quien firma debe tener a la vista la nota
  // que está aceptando.
  //
  // "NOTA:" va en negrita en el mismo renglón que el texto. jsPDF no mezcla
  // estilos dentro de un párrafo justificado, así que se compone por palabras.
  doc.setFontSize(8);
  const palabras = ['NOTA:', ...NOTA_LEGAL.split(' ')].map((texto, i) => {
    const estilo = i === 0 ? 'bold' : 'normal';
    doc.setFont('helvetica', estilo);
    // Se mide letra por letra: getTextWidth descuenta el kerning ("To"), pero el
    // PDF no lo aplica al dibujar y la palabra siguiente quedaría pegada.
    const ancho = [...texto].reduce((total, c) => total + doc.getTextWidth(c), 0);
    return { texto, estilo, ancho };
  });
  const espacio = doc.getTextWidth(' ');
  const renglones: { palabras: typeof palabras; ancho: number }[] = [];
  for (const p of palabras) {
    const actual = renglones[renglones.length - 1];
    if (actual && actual.ancho + espacio + p.ancho <= anchoUtil) {
      actual.palabras.push(p);
      actual.ancho += espacio + p.ancho;
    } else {
      renglones.push({ palabras: [p], ancho: p.ancho });
    }
  }
  const altoNota = renglones.length * 3.3;
  ensure(6 + altoNota + 26);
  y += 6;
  renglones.forEach((r, i) => {
    // El último renglón no se estira.
    const esUltimo = i === renglones.length - 1;
    const extra = esUltimo ? 0 : (anchoUtil - r.ancho) / Math.max(1, r.palabras.length - 1);
    let x = margin;
    for (const p of r.palabras) {
      doc.setFont('helvetica', p.estilo);
      doc.text(p.texto, x, y + i * 3.3);
      x += p.ancho + espacio + extra;
    }
  });
  y += altoNota + 18; // espacio en blanco para firmar

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  FIRMAS.forEach((cargo, i) => {
    doc.text(['FIRMA', cargo], margin + (anchoUtil / 3) * (i + 0.5), y, { align: 'center' });
  });
  y += 4;

  // ── Control del documento ──────────────────────────────────────────────
  ensure(56);
  y += 8;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.text(FORMATO.revision, margin, y);

  const tablaControl = (titulo: string, head: string[], filas: string[][]) => {
    y += 7;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(titulo, pageW / 2, y, { align: 'center' });
    autoTable(doc, {
      ...estiloTabla,
      startY: y + 2,
      head: [head],
      body: filas,
      bodyStyles: { halign: 'center' },
      columnStyles: Object.fromEntries(head.map((_, i) => [i, { cellWidth: anchoUtil / head.length }])),
    });
    y = finTabla();
  };
  tablaControl(
    'ELABORACIÓN Y APROBACIÓN',
    ['ELABORADO POR', 'REVISADO POR', 'APROBADO POR'],
    [['Personal Cotecnova', 'Rectoría', 'Rectoría']],
  );
  tablaControl(
    'CONTROL DE CAMBIOS',
    ['VERSIÓN ACTUAL', 'DETALLE DEL CAMBIO', 'NUEVA VERSIÓN', 'FECHA DE APROBACIÓN'],
    CONTROL_CAMBIOS,
  );

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawHeader(p, totalPages);
  }

  const nombreArchivo = porEspacio
    ? `acta_entrega_inventario_${slug(espacios[0].codigo, 'espacio')}_${slug(responsable.nombre, 'responsable')}.pdf`
    : `acta_entrega_inventario_${slug(responsable.nombre, 'responsable')}.pdf`;
  doc.save(nombreArchivo);
}
