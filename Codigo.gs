var CLAVE = 'CAMBIA-ESTA-CLAVE';  // inventa una clave larga, sin espacios
var CALENDARIO = 'Familia';
var LISTA = 'Compra';

function doGet(e) {
  var p = e.parameter, out;
  try {
    if (p.k !== CLAVE) throw new Error('Clave incorrecta');
    var l = lista();
    if (p.a === 'add' && p.t) Tasks.Tasks.insert({ title: p.t }, l);
    if (p.a === 'done' && p.id) Tasks.Tasks.patch({ status: 'completed' }, l, p.id);
    out = datos(l);
  } catch (err) {
    out = { ok: false, error: err.message };
  }
  var cb = /^cb\d+$/.test(p.cb) ? p.cb : 'cb0';
  return ContentService.createTextOutput(cb + '(' + JSON.stringify(out) + ')')
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function datos(l) {
  var cals = CalendarApp.getCalendarsByName(CALENDARIO);
  if (!cals.length) throw new Error('No existe el calendario ' + CALENDARIO);
  var zona = Session.getScriptTimeZone();
  var ahora = new Date();
  var lunes = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - (ahora.getDay() + 6) % 7);
  var fin = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 7);
  var semana = cals[0].getEvents(lunes, fin).map(function (ev) {
    var ini = ev.getStartTime() < lunes ? lunes : ev.getStartTime();
    var hora = ev.isAllDayEvent() ? 'Todo el día' : Utilities.formatDate(ini, zona, 'HH:mm');
    return [(ini.getDay() + 6) % 7, hora, ev.getTitle()];
  });
  var tope = new Date(ahora.getTime() + 60 * 864e5);
  var citas = cals[0].getEvents(ahora, tope).filter(function (ev) {
    return /^cita/i.test(ev.getTitle());
  }).slice(0, 8).map(function (ev) {
    var formato = ev.isAllDayEvent() ? 'd/M' : 'd/M HH:mm';
    return [ev.getTitle().replace(/^cita:?\s*/i, ''), Utilities.formatDate(ev.getStartTime(), zona, formato)];
  });
  var compra = (Tasks.Tasks.list(l, { showCompleted: false, maxResults: 100 }).items || [])
    .map(function (x) { return [x.id, x.title]; });
  return { ok: true, cal: semana, citas: citas, compra: compra, clima: clima() };
}

function clima() {
  try {
    var cache = CacheService.getScriptCache();
    var guardado = cache.get('orihuela');
    if (guardado) return JSON.parse(guardado);
    var url = 'https://api.open-meteo.com/v1/forecast?latitude=38.085&longitude=-0.944'
      + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
      + '&timezone=Europe%2FMadrid&forecast_days=3';
    var d = JSON.parse(UrlFetchApp.fetch(url).getContentText()).daily;
    var dias = d.time.map(function (x, i) {
      var c = d.weather_code[i];
      var icono = c === 0 ? '☀️' : c < 4 ? '⛅' : c < 50 ? '🌫️' : c < 95 ? '🌧️' : '⛈️';
      return [icono, Math.round(d.temperature_2m_min[i]), Math.round(d.temperature_2m_max[i]),
        d.precipitation_probability_max[i]];
    });
    cache.put('orihuela', JSON.stringify(dias), 3600);
    return dias;
  } catch (err) {
    Logger.log('Tiempo: ' + err.message);
    return null;
  }
}

function lista() {
  var todas = Tasks.Tasklists.list().items || [];
  for (var i = 0; i < todas.length; i++) {
    if (todas[i].title === LISTA) return todas[i].id;
  }
  return Tasks.Tasklists.insert({ title: LISTA }).id;
}

// Ejecutar una vez para dar permisos
function probar() {
  Logger.log(JSON.stringify(datos(lista())));
}
