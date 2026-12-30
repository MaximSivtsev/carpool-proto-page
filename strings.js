// Passenger-facing Spanish, copied verbatim from work/listing/design.md section 4, keyed by its string ids.
// Nothing is written here that design.md does not have: an id without a string is shown as [id].
// Exceptions, provisional until the designer confirms them in design.md: filter.summary.1, the wa.prefill lines,
// load.error, load.retry, details.back (22 Dec 2026: the designer is adding them to design.md),
// the nfm.* reasons sheet (Maxim's decisions of 22, 24 and 29 Dec 2026; six reasons, four with a second question; no native check),
// booked.* and why2.*, the question after WhatsApp and its reasons (approved by Maxim on 29 Dec 2026; not in design.md),
// and other.*, the optional text behind "Otro motivo" on both.
// {name} marks a value the page fills in (design.md shows a sample value in braces at the same place).

export const STRINGS = {
  // Feed, frame 3650:279615
  'page.title': 'Buscar viaje',
  'filter.all': 'Todos los destinos',
  'filter.anydeparture': 'Cualquier fecha de salida',
  'filter.summary.1': '{cuando}, 1 puesto',
  'filter.summary': '{cuando}, {n} puestos',
  'day.today': 'Hoy · {fecha}',
  'day.tomorrow': 'Mañana · {fecha}',
  'card.sent': 'Enviaste una solicitud',
  'card.seats.n': 'Quedan {n} puestos',
  'card.seats.1': 'Queda 1 puesto',
  'card.price': '${precio} por puesto',

  // Empty feed, 4982:193204
  'empty.title': 'No hay viajes que coincidan',
  'empty.body': 'Cambia tu búsqueda para ver otros viajes',

  // Load failure: Figma's "connection lost" frame was not read. Provisional.
  'load.error': 'No pudimos cargar los viajes',
  'load.retry': 'Reintentar',

  // Filters, 3627:249624
  'filters.title': 'Filtros',
  'filters.from': 'Desde',
  'filters.to': 'Hasta',
  'filters.when': 'Cuándo',
  'filters.seats': 'Puestos',
  'filters.anydate': 'Cualquier fecha',
  'filters.date.title': 'Fecha de salida',
  'filters.date.close': 'Cerrar',
  'filters.date.today': 'Hoy',
  'filters.date.tomorrow': 'Mañana',
  'filters.date.done': 'Listo',
  'filters.date.clear': 'Quitar fecha',
  'filters.seats.1': '1 puesto',
  'filters.seats.n': '{n} puestos',
  'filters.done': 'Listo',

  // Ride details, 4258:420571
  'details.route': 'Ver ruta',
  'details.pin': 'Punto de recogida',
  'details.back': 'Volver', // screen-reader name of the back button. Provisional.
  'details.rides': '★ {nota} · {viajes} viajes',
  'B.button': 'Unirme',
  'full.badge': 'Sin puestos',
  'full.cta': 'Buscar otro viaje',

  // Confirm details, 4822:78237
  'B.sheet.title': 'Confirma los datos',
  'B.sheet.close': 'Cerrar',
  'B.seats.label': 'Número de puestos',
  'B.comment.label': 'Comentario',
  'B.comment.placeholder': 'Por ejemplo: llevo una maleta pequeña',
  'Ba.send': 'Enviar solicitud',
  'B.total.1': '${total} por 1 puesto',
  'B.total': '${total} por {n} puestos',
  'Ba.error': 'No se pudo enviar la solicitud',
  'retry': 'Reintentar',
  'B.taken.1': 'Ahora solo queda 1 puesto. Revisa el número de puestos',
  'B.taken': 'Ahora solo quedan {n} puestos. Revisa el número de puestos',
  'B.comment.phone': 'No escribas tu número de teléfono en los comentarios',

  // Reasons sheet on leaving ride details (decisions.md, 22 Dec and 29 Dec 2026). Not in Figma. Provisional: no native check.
  'nfm.title': '¿Por qué no te sirve este viaje?',
  'nfm.close': 'Cerrar',
  'nfm.1': 'El punto de recogida o llegada no me sirve',
  'nfm.2': 'La hora de salida no me sirve',
  'nfm.3': 'El precio no me sirve',
  'nfm.4': 'No confío en este viaje',
  'nfm.5': 'Solo estoy mirando',
  'nfm.6': 'Otro motivo',
  // The second question behind four of the reasons. Wording by the session lead, checked by `designer`: no native check.
  'nfm.more.title.points': '¿Cuál punto no te sirve?',
  'nfm.more.points.1': 'Donde me recogen',
  'nfm.more.points.2': 'Donde me dejan',
  'nfm.more.points.3': 'Los dos',
  'nfm.more.title.time': '¿Cuándo querías salir?',
  'nfm.more.time.1': 'Más temprano',
  'nfm.more.time.2': 'Más tarde',
  'nfm.more.time.3': 'Otro día',
  'nfm.more.title.price': '¿Qué no te sirve del precio?',
  'nfm.more.price.1': 'Está muy caro',
  'nfm.more.price.2': 'Encontré algo más barato',
  'nfm.more.price.3': 'Quería proponer mi precio',
  'nfm.more.title.trust': '¿Qué te preocupa?',
  'nfm.more.trust.1': 'No sé si el viaje se va a hacer',
  'nfm.more.trust.2': 'Mi seguridad',

  // "Did you manage to book?" on ride details after WhatsApp, and the reasons behind "No" (call of 22 Dec 2026).
  // Approved by Maxim, 29 Dec 2026; not in Figma. No native check.
  'booked.q': '¿Pudiste reservar tu puesto?',
  'booked.1': 'Sí',
  'booked.2': 'No',
  'booked.3': 'Sigo esperando',
  'booked.done': 'Listo, gracias por avisarnos',
  'why2.title': '¿Por qué no se hizo la reserva?',
  'why2.1': 'El conductor no respondió',
  'why2.2': 'Ya no había puestos',
  'why2.3': 'El conductor cambió el precio o la hora',
  'why2.4': 'No nos pusimos de acuerdo en el punto de recogida o de llegada',
  'why2.5': 'Ya no necesito este viaje',
  'why2.6': 'No confié en el conductor',
  'why2.7': 'Otro motivo',
  'why2.more.title.driver_changed_terms': '¿Qué cambió?',
  'why2.more.driver_changed_terms.1': 'El precio',
  'why2.more.driver_changed_terms.2': 'La hora',
  'why2.more.driver_changed_terms.3': 'Los dos',
  'why2.more.title.no_need': '¿Qué pasó?',
  'why2.more.no_need.1': 'Ya no voy a viajar',
  'why2.more.no_need.2': 'Encontré otro transporte',
  'why2.more.title.driver_distrust': '¿Qué pasó?',
  'why2.more.driver_distrust.1': 'Me pidió pagar por adelantado',
  'why2.more.driver_distrust.2': 'Algo no me dio confianza',
  'why2.done': 'Gracias por contarnos',
  // The optional text behind "Otro motivo" on both reasons sheets (Maxim, 29 Dec 2026). Not in Figma.
  'other.title': 'Cuéntanos el motivo',
  'other.placeholder': 'Escribe aquí (opcional)',
  'other.phone': 'No escribas tu número de teléfono',
  'other.send': 'Enviar',

  // The message typed into WhatsApp for the driver (decisions.md, 22 Dec 2026). Not shown on the page.
  'wa.prefill.1': 'Hola, quiero reservar 1 puesto en tu viaje {origen} → {destino} del {fecha} a las {hora}.',
  'wa.prefill': 'Hola, quiero reservar {n} puestos en tu viaje {origen} → {destino} del {fecha} a las {hora}.',
  'wa.prefill.price': 'Precio: ${precio} por puesto.',
  'wa.prefill.comment': 'Comentario: {texto}',
};

export function t(id, values = {}) {
  const text = STRINGS[id];
  if (text === undefined) return `[${id}]`;
  return text.replace(/\{(\w+)\}/g, (whole, name) => (name in values ? values[name] : whole));
}
