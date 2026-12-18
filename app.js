const STORAGE_KEY = 'library-seat-reservations-v1';
const areas = [
  { id: 'A区靠窗', label: 'A区靠窗', rows: 3, cols: 4 },
  { id: 'B区中央', label: 'B区中央', rows: 3, cols: 4 },
  { id: 'C区静音', label: 'C区静音', rows: 3, cols: 4 },
];
const periods = ['上午', '下午', '晚间'];

const $ = (id) => document.getElementById(id);
const seatMap = $('seatMap');
const datePicker = $('datePicker');
const areaFilter = $('areaFilter');
const periodFilter = $('periodFilter');
const dialog = $('reservationDialog');
const myDialog = $('myDialog');
const toast = $('toast');

let reservations = loadReservations();
let currentSeat = null;

function todayString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function loadReservations() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : seedReservations();
  } catch {
    return [];
  }
}

function seedReservations() {
  return [
    { id: 'r-seed-1', seatNo: 'A01', area: 'A区靠窗', date: todayString(), period: '上午', name: '示例同学', studentNo: '20260001', remark: '演示预约', status: 'reserved', createdAt: Date.now() },
  ];
}

function saveReservations() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(reservations));
}

function seatNumber(area, row, col) {
  const prefix = area[0];
  return `${prefix}${String(row * 4 + col + 1).padStart(2, '0')}`;
}

function reservedFor(date, area, seatNo, period) {
  return reservations.find(r => r.status === 'reserved' && r.date === date && r.area === area && r.seatNo === seatNo && r.period === period);
}

function statusFor(date, area, seatNo, period) {
  const record = reservations.find(r => r.date === date && r.area === area && r.seatNo === seatNo && r.period === period);
  return record ? record.status : 'free';
}

function render() {
  const date = datePicker.value || todayString();
  const area = areaFilter.value;
  const period = periodFilter.value;
  seatMap.innerHTML = '';
  let free = 0;
  let reserved = 0;

  areas.filter(a => area === '全部' || a.id === area).forEach(areaConfig => {
    const card = document.createElement('section');
    card.className = 'area-card';
    const title = document.createElement('div');
    title.className = 'area-title';
    title.innerHTML = `<h3>${areaConfig.label}</h3><span>共 ${areaConfig.rows * areaConfig.cols} 座</span>`;
    const seats = document.createElement('div');
    seats.className = 'seats';

    for (let row = 0; row < areaConfig.rows; row++) {
      for (let col = 0; col < areaConfig.cols; col++) {
        const no = seatNumber(areaConfig.id, row, col);
        periods.filter(p => period === '全部' || p === period).forEach(p => {
          const status = statusFor(date, areaConfig.id, no, p);
          const btn = document.createElement('button');
          btn.className = `seat ${status === 'reserved' ? 'seat-reserved' : status === 'canceled' ? 'seat-canceled' : 'seat-free'}`;
          btn.innerHTML = `<b>${no}</b><small>${p}</small>`;
          btn.dataset.seatNo = no;
          btn.dataset.area = areaConfig.id;
          btn.dataset.period = p;
          if (status === 'reserved') reserved += 1;
          else free += 1;
          btn.addEventListener('click', () => openReservation(no, areaConfig.id, p, status));
          seats.appendChild(btn);
        });
      }
    }
    card.append(title, seats);
    seatMap.appendChild(card);
  });

  $('todayText').textContent = date;
  $('freeCount').textContent = free;
  $('reservedCount').textContent = reserved;
  $('reservationCount').textContent = reservations.filter(r => r.status === 'reserved').length;
}

function openReservation(seatNo, area, period, status) {
  if (status === 'reserved') {
    showToast('该座位在所选时段已被预约');
    return;
  }
  currentSeat = { seatNo, area, period };
  $('seatSummary').textContent = `${area} · ${seatNo} · ${period}时段`;
  $('dialogDate').value = datePicker.value || todayString();
  $('dialogPeriod').value = period;
  dialog.showModal();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove('show'), 2200);
}

function validate(form) {
  const name = $('visitorName').value.trim();
  const studentNo = $('studentNo').value.trim();
  const date = $('dialogDate').value;
  const p = $('dialogPeriod').value;
  if (!name) return '请填写姓名';
  if (!studentNo) return '请填写学号';
  if (!date) return '请选择日期';
  if (!p) return '请选择时段';
  if (!currentSeat) return '未选择座位';
  const duplicate = reservations.find(r => r.status === 'reserved' && r.date === date && r.period === p && r.seatNo === currentSeat.seatNo && r.area === currentSeat.area);
  if (duplicate) return '该时段座位已被预约';
  return '';
}

$('reservationForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const error = validate();
  if (error) {
    showToast(error);
    return;
  }
  const record = {
    id: `r-${Date.now()}`,
    seatNo: currentSeat.seatNo,
    area: currentSeat.area,
    date: $('dialogDate').value,
    period: $('dialogPeriod').value,
    name: $('visitorName').value.trim(),
    studentNo: $('studentNo').value.trim(),
    remark: $('remark').value.trim(),
    status: 'reserved',
    createdAt: Date.now(),
  };
  reservations.push(record);
  saveReservations();
  dialog.close();
  $('reservationForm').reset();
  render();
  showToast('预约成功，可在“我的预约”中查看');
});

function renderMyList() {
  const list = $('myList');
  const mine = reservations.filter(r => r.status === 'reserved').sort((a, b) => b.createdAt - a.createdAt);
  if (!mine.length) {
    list.innerHTML = '<div class="reservation-card">暂无预约记录</div>';
    return;
  }
  list.innerHTML = '';
  mine.forEach(item => {
    const card = document.createElement('div');
    card.className = 'reservation-card';
    card.innerHTML = `
      <div>
        <h3>${item.area} · ${item.seatNo} · ${item.period}</h3>
        <p>${item.date}｜${item.name}｜${item.studentNo}${item.remark ? `｜备注：${item.remark}` : ''}</p>
      </div>`;
    const cancel = document.createElement('button');
    cancel.className = 'danger';
    cancel.textContent = '取消预约';
    cancel.addEventListener('click', () => cancelReservation(item.id));
    card.appendChild(cancel);
    list.appendChild(card);
  });
}

function cancelReservation(id) {
  const item = reservations.find(r => r.id === id);
  if (!item) return;
  item.status = 'canceled';
  saveReservations();
  renderMyList();
  render();
  showToast('预约已取消');
}

$('myReservationBtn').addEventListener('click', () => {
  renderMyList();
  myDialog.showModal();
});
$('refreshBtn').addEventListener('click', render);
$('closeDialog').addEventListener('click', () => dialog.close());
$('closeMyDialog').addEventListener('click', () => myDialog.close());
$('cancelBtn').addEventListener('click', () => dialog.close());
datePicker.addEventListener('change', render);
areaFilter.addEventListener('change', render);
periodFilter.addEventListener('change', render);

datePicker.value = todayString();
render();
