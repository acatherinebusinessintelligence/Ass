const CONFIG_KEY = 'geoAttendanceConfig_v1';
const RECORDS_KEY = 'geoAttendanceRecords_v1';

const defaultConfig = {
  courseName: 'Clase sin configurar',
  lat: '',
  lng: '',
  radius: 50,
  startTime: '07:00',
  endTime: '07:15',
  code: '',
  webhook: ''
};

let validatedLocation = null;

const $ = (id) => document.getElementById(id);

function loadConfig() {
  return { ...defaultConfig, ...JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}') };
}

function saveConfig(config) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

function loadRecords() {
  return JSON.parse(localStorage.getItem(RECORDS_KEY) || '[]');
}

function saveRecords(records) {
  localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
}

function toRadians(value) {
  return value * Math.PI / 180;
}

function distanceInMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
    Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function isWithinTimeWindow(startTime, endTime) {
  const now = new Date();
  const [startH, startM] = startTime.split(':').map(Number);
  const [endH, endM] = endTime.split(':').map(Number);

  const start = new Date(now);
  start.setHours(startH, startM, 0, 0);

  const end = new Date(now);
  end.setHours(endH, endM, 59, 999);

  return now >= start && now <= end;
}

function formatDate(dateIso) {
  return new Date(dateIso).toLocaleString('es-CO', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  });
}

function renderConfig() {
  const cfg = loadConfig();
  $('cfgCourseName').value = cfg.courseName;
  $('cfgLat').value = cfg.lat;
  $('cfgLng').value = cfg.lng;
  $('cfgRadius').value = cfg.radius;
  $('cfgStartTime').value = cfg.startTime;
  $('cfgEndTime').value = cfg.endTime;
  $('cfgCode').value = cfg.code;
  $('cfgWebhook').value = cfg.webhook;
  $('courseName').value = cfg.courseName;
  $('sessionInfo').innerHTML = `
    <strong>Sesión activa:</strong> ${cfg.courseName}<br>
    <strong>Radio permitido:</strong> ${cfg.radius || 0} m<br>
    <strong>Horario:</strong> ${cfg.startTime} - ${cfg.endTime}
  `;
}

function renderRecords() {
  const records = loadRecords();
  $('recordsTable').innerHTML = records.length ? records.map((r) => `
    <tr>
      <td>${formatDate(r.timestamp)}</td>
      <td>${escapeHtml(r.name)}</td>
      <td>${escapeHtml(r.email)}</td>
      <td>${escapeHtml(r.studentId)}</td>
      <td>${escapeHtml(r.courseName)}</td>
      <td>${Math.round(r.distanceMeters)} m</td>
      <td>${escapeHtml(r.status)}</td>
    </tr>
  `).join('') : '<tr><td colspan="7" class="muted">No hay registros todavía.</td></tr>';
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

async function validateLocation() {
  const cfg = loadConfig();
  const resultBox = $('locationResult');
  validatedLocation = null;
  $('submitBtn').disabled = true;

  if (!cfg.lat || !cfg.lng) {
    resultBox.className = 'status error';
    resultBox.textContent = 'El docente aún no ha configurado las coordenadas del aula.';
    return;
  }

  if (!navigator.geolocation) {
    resultBox.className = 'status error';
    resultBox.textContent = 'Tu navegador no soporta geolocalización.';
    return;
  }

  resultBox.className = 'status muted';
  resultBox.textContent = 'Obteniendo ubicación actual...';

  navigator.geolocation.getCurrentPosition(
    (position) => {
      const currentLat = position.coords.latitude;
      const currentLng = position.coords.longitude;
      const accuracy = position.coords.accuracy;
      const distance = distanceInMeters(Number(cfg.lat), Number(cfg.lng), currentLat, currentLng);
      const inTime = isWithinTimeWindow(cfg.startTime, cfg.endTime);
      const inRadius = distance <= Number(cfg.radius);

      validatedLocation = {
        currentLat,
        currentLng,
        accuracy,
        distance
      };

      if (!inRadius) {
        resultBox.className = 'status error';
        resultBox.innerHTML = `Fuera del área permitida. Distancia estimada: <strong>${Math.round(distance)} m</strong>.`;
        return;
      }

      if (!inTime) {
        resultBox.className = 'status warning';
        resultBox.innerHTML = `Ubicación válida, pero fuera del horario permitido (${cfg.startTime} - ${cfg.endTime}).`;
        return;
      }

      resultBox.className = 'status ok';
      resultBox.innerHTML = `Ubicación validada. Distancia: <strong>${Math.round(distance)} m</strong>. Precisión GPS aprox.: <strong>${Math.round(accuracy)} m</strong>.`;
      $('submitBtn').disabled = false;
    },
    (error) => {
      resultBox.className = 'status error';
      const messages = {
        1: 'Permiso de ubicación denegado.',
        2: 'No fue posible determinar tu ubicación.',
        3: 'La solicitud de ubicación tardó demasiado.'
      };
      resultBox.textContent = messages[error.code] || 'Error desconocido al obtener ubicación.';
    },
    {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0
    }
  );
}

async function submitAttendance(event) {
  event.preventDefault();
  const cfg = loadConfig();
  const name = $('studentName').value.trim();
  const email = $('studentEmail').value.trim();
  const studentId = $('studentId').value.trim();
  const accessCode = $('accessCode').value.trim();

  if (!validatedLocation) {
    alert('Primero valida la ubicación.');
    return;
  }

  if (cfg.code && accessCode !== cfg.code) {
    alert('El código de asistencia no coincide.');
    return;
  }

  if (!isWithinTimeWindow(cfg.startTime, cfg.endTime)) {
    alert('La ventana de asistencia ya no está activa.');
    return;
  }

  const record = {
    timestamp: new Date().toISOString(),
    name,
    email,
    studentId,
    courseName: cfg.courseName,
    distanceMeters: validatedLocation.distance,
    latitude: validatedLocation.currentLat,
    longitude: validatedLocation.currentLng,
    gpsAccuracy: validatedLocation.accuracy,
    status: 'Registrado'
  };

  const records = loadRecords();
  const duplicate = records.find((r) =>
    r.email.toLowerCase() === email.toLowerCase() &&
    r.courseName === cfg.courseName &&
    new Date(r.timestamp).toDateString() === new Date().toDateString()
  );

  if (duplicate) {
    alert('Ya existe un registro previo para este estudiante hoy en este curso.');
    return;
  }

  records.unshift(record);
  saveRecords(records);
  renderRecords();

  if (cfg.webhook) {
    try {
      await fetch(cfg.webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record)
      });
    } catch (err) {
      console.warn('No se pudo enviar al webhook.', err);
    }
  }

  $('attendanceForm').reset();
  $('courseName').value = cfg.courseName;
  $('locationResult').className = 'status ok';
  $('locationResult').textContent = 'Asistencia registrada correctamente.';
  $('submitBtn').disabled = true;
  validatedLocation = null;
}

function exportFile(type) {
  const records = loadRecords();
  if (!records.length) {
    alert('No hay registros para exportar.');
    return;
  }

  let content = '';
  let filename = '';
  let mime = '';

  if (type === 'json') {
    content = JSON.stringify(records, null, 2);
    filename = 'asistencia.json';
    mime = 'application/json';
  } else {
    const headers = ['timestamp','name','email','studentId','courseName','distanceMeters','latitude','longitude','gpsAccuracy','status'];
    const rows = records.map((r) => headers.map((h) => `"${String(r[h] ?? '').replaceAll('"', '""')}"`).join(','));
    content = [headers.join(','), ...rows].join('\n');
    filename = 'asistencia.csv';
    mime = 'text/csv;charset=utf-8;';
  }

  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function clearRecords() {
  if (!confirm('¿Seguro que quieres borrar todos los registros locales?')) return;
  localStorage.removeItem(RECORDS_KEY);
  renderRecords();
}

function bindEvents() {
  $('toggleAdminBtn').addEventListener('click', () => $('adminPanel').classList.toggle('hidden'));
  $('locateBtn').addEventListener('click', validateLocation);
  $('attendanceForm').addEventListener('submit', submitAttendance);
  $('exportCsvBtn').addEventListener('click', () => exportFile('csv'));
  $('exportJsonBtn').addEventListener('click', () => exportFile('json'));
  $('clearBtn').addEventListener('click', clearRecords);

  $('configForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const config = {
      courseName: $('cfgCourseName').value.trim() || defaultConfig.courseName,
      lat: $('cfgLat').value.trim(),
      lng: $('cfgLng').value.trim(),
      radius: Number($('cfgRadius').value || defaultConfig.radius),
      startTime: $('cfgStartTime').value || defaultConfig.startTime,
      endTime: $('cfgEndTime').value || defaultConfig.endTime,
      code: $('cfgCode').value.trim(),
      webhook: $('cfgWebhook').value.trim()
    };
    saveConfig(config);
    renderConfig();
    alert('Configuración guardada.');
  });

  $('useCurrentLocationBtn').addEventListener('click', () => {
    if (!navigator.geolocation) {
      alert('Tu navegador no soporta geolocalización.');
      return;
    }
    navigator.geolocation.getCurrentPosition((position) => {
      $('cfgLat').value = position.coords.latitude;
      $('cfgLng').value = position.coords.longitude;
    }, () => {
      alert('No fue posible obtener tu ubicación actual.');
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  });
}

function init() {
  renderConfig();
  renderRecords();
  bindEvents();
}

init();
