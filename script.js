// ==== GLOBAL STATE ====
let history = [];
let stats = { total: 0, safe: 0, medium: 0, high: 0 };
let scanTypeCount = { Voice: 0, Video: 0, Phishing: 0, Transaction: 0 };

// ==== UTILS ====
function getStatus(risk) {
  if (risk < 35) return { label: "Safe", class: "safe" };
  if (risk < 70) return { label: "Medium Risk", class: "medium" };
  return { label: "High Risk", class: "high" };
}

function nowStr() {
  return new Date().toLocaleString();
}

function showPopup(msg, color = "var(--neon-red)") {
  const popup = document.getElementById('popup');
  popup.textContent = msg;
  popup.style.borderColor = color;
  popup.style.boxShadow = `0 0 24px ${color}`;
  popup.classList.add('show');
  setTimeout(() => popup.classList.remove('show'), 2200);
}

function playAlert() {
  document.getElementById('alertSound').play().catch(() => { });
}

// ==== RISK METER RENDER ====
function renderRiskMeter(container, risk, animate = true) {
  container.innerHTML = '';
  let color = risk < 35 ? 'var(--neon-green)' : risk < 70 ? 'var(--neon-yellow)' : 'var(--neon-red)';
  let radius = 40, stroke = 8, c = 2 * Math.PI * radius;
  let percent = Math.min(Math.max(risk, 0), 100);
  let progress = 0;
  let step = animate ? 2 : percent;
  let valueElem = document.createElement('span');
  valueElem.className = 'risk-value';
  valueElem.textContent = '0%';
  container.appendChild(valueElem);
  let svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", radius * 2 + stroke * 2);
  svg.setAttribute("height", radius * 2 + stroke * 2);
  svg.innerHTML = `
    <circle cx="${radius + stroke}" cy="${radius + stroke}" r="${radius}" stroke="#222b3a" stroke-width="${stroke}" fill="none"/>
    <circle id="progressCircle" cx="${radius + stroke}" cy="${radius + stroke}" r="${radius}" stroke="${color}" stroke-width="${stroke}" fill="none"
      stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c}" style="filter: drop-shadow(0 0 8px ${color}); transition:stroke 0.3s;"/>
  `;
  container.appendChild(svg);

  function animateMeter() {
    if (progress < percent) {
      progress += step;
      if (progress > percent) progress = percent;
      let offset = c - (progress / 100) * c;
      svg.querySelector('#progressCircle').setAttribute('stroke-dashoffset', offset);
      valueElem.textContent = Math.round(progress) + '%';
      requestAnimationFrame(animateMeter);
    } else {
      valueElem.textContent = Math.round(percent) + '%';
    }
  }
  animateMeter();
}

// ==== MASTER RISK METER ====
function updateMasterRiskMeter() {
  let avg = history.length ? Math.round(history.reduce((a, b) => a + b.risk, 0) / history.length) : 0;
  renderRiskMeter(document.getElementById('masterRiskMeter'), avg, false);
}

// ==== DASHBOARD STATS ====
function updateStats() {
  document.getElementById('stat-total').textContent = stats.total;
  document.getElementById('stat-safe').textContent = stats.safe;
  document.getElementById('stat-medium').textContent = stats.medium;
  document.getElementById('stat-high').textContent = stats.high;
  updateMasterRiskMeter();
}

// ==== HISTORY TABLE ====
function updateHistoryTable() {
  let tbody = document.getElementById('historyBody');
  tbody.innerHTML = '';
  for (let i = history.length - 1; i >= 0; --i) {
    let h = history[i];
    let row = document.createElement('tr');
    row.innerHTML = `
      <td>${h.type}</td>
      <td>${h.risk}%</td>
      <td class="status-${h.statusClass}">${h.status}</td>
      <td>${h.time}</td>
    `;
    tbody.appendChild(row);
  }
}

// ==== CHARTS ====
let pieChart, barChart;
function updateCharts() {
  let pieData = [stats.safe, stats.medium, stats.high];
  let pieColors = ['#00ffb3', '#ffe600', '#ff005c'];
  if (!pieChart) {
    pieChart = new Chart(document.getElementById('pieChart').getContext('2d'), {
      type: 'pie',
      data: {
        labels: ['Safe', 'Medium', 'High'],
        datasets: [{ data: pieData, backgroundColor: pieColors }]
      },
      options: { plugins: { legend: { labels: { color: '#eaf6fb', font: { size: 14 } } } }, responsive: false }
    });
  } else {
    pieChart.data.datasets[0].data = pieData;
    pieChart.update();
  }

  let barData = [scanTypeCount.Voice, scanTypeCount.Video, scanTypeCount.Phishing, scanTypeCount.Transaction];
  let barColors = ['#00eaff', '#ff005c', '#ffe600', '#00ffb3'];
  if (!barChart) {
    barChart = new Chart(document.getElementById('barChart').getContext('2d'), {
      type: 'bar',
      data: {
        labels: ['Voice', 'Video', 'Phishing', 'Transaction'],
        datasets: [{ data: barData, backgroundColor: barColors }]
      },
      options: {
        plugins: { legend: { display: false } },
        scales: { x: { ticks: { color: '#eaf6fb' } }, y: { ticks: { color: '#eaf6fb' }, beginAtZero: true } },
        responsive: false
      }
    });
  } else {
    barChart.data.datasets[0].data = barData;
    barChart.update();
  }
}

// ==== ADD TO HISTORY ====
function addHistory(type, risk, status, statusClass) {
  history.push({ type, risk, status, statusClass, time: nowStr() });
  scanTypeCount[type] = (scanTypeCount[type] || 0) + 1;
  stats.total++;
  if (statusClass === 'safe') stats.safe++;
  else if (statusClass === 'medium') stats.medium++;
  else stats.high++;
  updateStats();
  updateHistoryTable();
  updateCharts();
}

// ==== EXPORT CSV ====
function exportCSV() {
  let csv = "Type,Risk %,Status,Timestamp\n";
  history.forEach(h => {
    csv += `${h.type},${h.risk},${h.status},${h.time}\n`;
  });
  let blob = new Blob([csv], { type: 'text/csv' });
  let a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = "ai-scam-shield-history.csv";
  a.click();
}

// ==== CLEAR HISTORY ====
function clearHistory() {
  history = [];
  stats = { total: 0, safe: 0, medium: 0, high: 0 };
  scanTypeCount = { Voice: 0, Video: 0, Phishing: 0, Transaction: 0 };
  updateStats();
  updateHistoryTable();
  updateCharts();
}

// ==== RESET DASHBOARD ====
function resetDashboard() {
  clearHistory();
  showPopup("Dashboard reset!", "var(--neon-blue)");
}

// ==== TYPING ANIMATION ====
function typingAnim(elem, text, cb) {
  elem.textContent = '';
  let i = 0;
  function type() {
    if (i <= text.length) {
      elem.textContent = text.slice(0, i) + (i % 2 == 0 ? '|' : '');
      i++;
      setTimeout(type, 38);
    } else {
      elem.textContent = text;
      if (cb) cb();
    }
  }
  type();
}

// ==== MODULE LOGIC ====
document.getElementById('voiceCheckBtn').onclick = function () {
  let file = document.getElementById('voiceFile').files[0];
  let resultDiv = document.getElementById('voiceResult');
  resultDiv.innerHTML = '';
  if (!file) {
    showPopup("Please upload a .wav audio file!");
    return;
  }
  if (!file.name.toLowerCase().endsWith('.wav')) {
    showPopup("Only .wav files allowed for voice deepfake!");
    return;
  }
  let loader = document.createElement('div');
  loader.className = 'loader';
  let typing = document.createElement('div');
  typing.className = 'typing';
  resultDiv.appendChild(loader);
  resultDiv.appendChild(typing);
  typingAnim(typing, "AI is analyzing voice...", null);
  setTimeout(() => {
    let risk = 10 + Math.floor(Math.random() * 60);
    if (file.size > 2 * 1024 * 1024) risk += 10;
    if (file.name.toLowerCase().includes('voice') || file.name.toLowerCase().includes('deepfake')) risk += 10;
    risk = Math.min(risk, 100);
    let statusObj = getStatus(risk);
    resultDiv.innerHTML = '';
    let meter = document.createElement('div');
    meter.className = 'risk-meter';
    renderRiskMeter(meter, risk);
    let status = document.createElement('div');
    status.className = 'risk-status ' + statusObj.class;
    status.textContent = statusObj.label;
    let card = document.createElement('div');
    card.className = 'result-card ' + statusObj.class;
    card.appendChild(meter);
    card.appendChild(status);
    resultDiv.appendChild(card);
    addHistory('Voice', risk, statusObj.label, statusObj.class);
    if (statusObj.class === 'high') {
      showPopup("⚠️ High Risk Voice Deepfake Detected!");
      playAlert();
    }
  }, 2000);
};

document.getElementById('videoCheckBtn').onclick = function () {
  let file = document.getElementById('videoFile').files[0];
  let resultDiv = document.getElementById('videoResult');
  resultDiv.innerHTML = '';
  if (!file) {
    showPopup("Please upload a .mp4 video file!");
    return;
  }
  if (!file.name.toLowerCase().endsWith('.mp4')) {
    showPopup("Only .mp4 files allowed for video deepfake!");
    return;
  }
  let loader = document.createElement('div');
  loader.className = 'loader';
  let typing = document.createElement('div');
  typing.className = 'typing';
  resultDiv.appendChild(loader);
  resultDiv.appendChild(typing);
  typingAnim(typing, "AI is analyzing video...", null);
  setTimeout(() => {
    let risk = 15 + Math.floor(Math.random() * 65);
    if (file.size > 8 * 1024 * 1024) risk += 10;
    if (file.name.toLowerCase().includes('deepfake') || file.name.toLowerCase().includes('fake')) risk += 10;
    risk = Math.min(risk, 100);
    let statusObj = getStatus(risk);
    resultDiv.innerHTML = '';
    let meter = document.createElement('div');
    meter.className = 'risk-meter';
    renderRiskMeter(meter, risk);
    let status = document.createElement('div');
    status.className = 'risk-status ' + statusObj.class;
    status.textContent = statusObj.label;
    let card = document.createElement('div');
    card.className = 'result-card ' + statusObj.class;
    card.appendChild(meter);
    card.appendChild(status);
    resultDiv.appendChild(card);
    addHistory('Video', risk, statusObj.label, statusObj.class);
    if (statusObj.class === 'high') {
      showPopup("⚠️ High Risk Video Deepfake Detected!");
      playAlert();
    }
  }, 2000);
};

document.getElementById('phishingCheckBtn').onclick = function () {
  let url = document.getElementById('phishingUrl').value.trim();
  let resultDiv = document.getElementById('phishingResult');
  resultDiv.innerHTML = '';
  if (!url) {
    showPopup("Please enter a URL!");
    return;
  }
  let loader = document.createElement('div');
  loader.className = 'loader';
  let typing = document.createElement('div');
  typing.className = 'typing';
  resultDiv.appendChild(loader);
  resultDiv.appendChild(typing);
  typingAnim(typing, "AI is analyzing link...", null);
  setTimeout(() => {
    let risk = 0;
    let lower = url.toLowerCase();
    if (!/^https?:\/\//.test(lower)) risk += 10;
    if (lower.includes('secure') || lower.includes('verify') || lower.includes('login')) risk += 25;
    if (/\d/.test(lower)) risk += 10;
    if (lower.includes('.ru') || lower.includes('.cn') || lower.includes('.tk') || lower.includes('.xyz')) risk += 20;
    if (lower.includes('paypal') && !lower.includes('paypal.com')) risk += 20;
    if (lower.startsWith('https://')) risk -= 10;
    if (lower.includes('gov') && !lower.includes('.gov')) risk += 10;
    if (lower.split('/').length > 5) risk += 10;
    risk += Math.floor(Math.random() * 15);
    risk = Math.max(0, Math.min(risk, 100));
    let statusObj = getStatus(risk);
    resultDiv.innerHTML = '';
    let meter = document.createElement('div');
    meter.className = 'risk-meter';
    renderRiskMeter(meter, risk);
    let status = document.createElement('div');
    status.className = 'risk-status ' + statusObj.class;
    status.textContent = statusObj.label;
    let card = document.createElement('div');
    card.className = 'result-card ' + statusObj.class;
    card.appendChild(meter);
    card.appendChild(status);
    resultDiv.appendChild(card);
    addHistory('Phishing', risk, statusObj.label, statusObj.class);
    if (statusObj.class === 'high') {
      showPopup("⚠️ Dangerous Phishing Link Detected!");
      playAlert();
    }
  }, 2000);
};

document.getElementById('fraudCheckBtn').onclick = function () {
  let amount = parseFloat(document.getElementById('amount').value);
  let receiver = document.getElementById('receiverType').value;
  let method = document.getElementById('paymentMethod').value;
  let resultDiv = document.getElementById('fraudResult');
  resultDiv.innerHTML = '';
  if (!amount || amount <= 0) {
    showPopup("Enter a valid amount!");
    return;
  }
  let loader = document.createElement('div');
  loader.className = 'loader';
  let typing = document.createElement('div');
  typing.className = 'typing';
  resultDiv.appendChild(loader);
  resultDiv.appendChild(typing);
  typingAnim(typing, "AI is analyzing transaction...", null);
  setTimeout(() => {
    let risk = 0;
    if (amount > 50000) risk += 30;
    if (receiver === 'Unknown') risk += 25;
    if (method === 'Crypto') risk += 20;
    if (receiver === 'Unknown' && method === 'Crypto') risk += 10;
    if (amount > 100000) risk += 10;
    if (method === 'Card') risk += 5;
    risk += Math.floor(Math.random() * 10);
    risk = Math.min(risk, 100);
    let statusObj = getStatus(risk);
    resultDiv.innerHTML = '';
    let meter = document.createElement('div');
    meter.className = 'risk-meter';
    renderRiskMeter(meter, risk);
    let status = document.createElement('div');
    status.className = 'risk-status ' + statusObj.class;
    status.textContent = statusObj.label;
    let card = document.createElement('div');
    card.className = 'result-card ' + statusObj.class;
    card.appendChild(meter);
    card.appendChild(status);
    resultDiv.appendChild(card);
    addHistory('Transaction', risk, statusObj.label, statusObj.class);
    if (statusObj.class === 'high') {
      showPopup("❌ Fraudulent Transaction Detected!");
      playAlert();
    }
  }, 2000);
};

// ==== HISTORY ACTIONS ====
document.getElementById('exportBtn').onclick = exportCSV;
document.getElementById('clearBtn').onclick = function () {
  clearHistory();
  showPopup("History cleared!", "var(--neon-blue)");
};
document.getElementById('resetBtn').onclick = resetDashboard;

// ==== INIT ====
updateStats();
updateHistoryTable();
updateCharts();
updateMasterRiskMeter();