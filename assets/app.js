(() => {
  'use strict';
  const config = window.DASHBOARD_CONFIG || {};
  const fmt = new Intl.NumberFormat(config.locale || 'ru-RU');
  const compact = new Intl.NumberFormat(config.locale || 'ru-RU', { notation: 'compact', maximumFractionDigits: 1 });
  const $ = (id) => document.getElementById(id);
  let dashboardData = null;
  let selectedRange = Number(config.historyDefaultRange) || 30;

  const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
  const numberOrNull = (value) => Number.isFinite(Number(value)) ? Number(value) : null;
  const formatNumber = (value) => numberOrNull(value) === null ? '—' : fmt.format(Number(value));
  const formatCompact = (value) => numberOrNull(value) === null ? '—' : compact.format(Number(value));
  const dateShort = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat(config.locale || 'ru-RU', { day: 'numeric', month: 'short' }).format(date).replace('.', '');
  };
  const showToast = (message) => {
    const toast = $('toast');
    toast.textContent = message;
    toast.classList.add('show');
    window.setTimeout(() => toast.classList.remove('show'), 2600);
  };

  function setStatus(connected, message) {
    const pill = $('statusPill');
    pill.classList.toggle('connected', Boolean(connected));
    $('statusText').textContent = connected ? 'ДАННЫЕ ОБНОВЛЕНЫ' : 'ОЖИДАЕТ ДАННЫЕ';
    if (message) pill.title = message;
  }

  function renderHeader(channel, updatedAt) {
    const title = channel?.title || 'JexiCZ';
    $('sidebarChannelName').textContent = title;
    $('sidebarAvatar').innerHTML = channel?.thumbnail ? `<img src="${escapeHTML(channel.thumbnail)}" alt="">` : 'J';
    if (updatedAt) {
      const date = new Date(updatedAt);
      $('updatedAt').textContent = Number.isNaN(date.getTime()) ? 'Время неизвестно' : new Intl.DateTimeFormat(config.locale || 'ru-RU', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' }).format(date);
    } else {
      $('updatedAt').textContent = 'Данные ещё не загружены';
    }
  }

  function renderMainStats(channel) {
    const subs = numberOrNull(channel?.subscribers);
    $('subscriberCount').textContent = formatNumber(subs);
    $('totalViews').textContent = formatCompact(channel?.views);
    $('videoCount').textContent = formatNumber(channel?.videoCount);
    $('subscriberNote').textContent = subs === null
      ? 'Ожидаем первое обновление статистики'
      : 'Публичный счётчик YouTube · округлённое значение';
    $('goalNumber').textContent = formatNumber(config.goalSubscribers || 1000);

    const goal = Math.max(1, Number(config.goalSubscribers) || 1000);
    const percent = subs === null ? null : Math.min(100, Math.max(0, (subs / goal) * 100));
    $('goalPercent').textContent = percent === null ? '—' : `${percent.toFixed(1).replace('.', ',')}%`;
    $('goalProgressBar').style.width = `${percent ?? 0}%`;
    $('goalRemaining').textContent = subs === null
      ? 'Прогресс появится после подключения'
      : subs >= goal ? 'Цель достигнута — время выбрать новую!' : `Осталось ${formatNumber(goal - subs)} до цели`;
  }

  function renderAverage(videos) {
    const views = (Array.isArray(videos) ? videos : []).map(video => numberOrNull(video.viewCount)).filter(value => value !== null);
    const avg = views.length ? Math.round(views.reduce((sum, value) => sum + value, 0) / views.length) : null;
    $('averageViews').textContent = avg === null ? '—' : formatCompact(avg);
  }

  function renderVideos(videos) {
    const grid = $('videoGrid');
    if (!Array.isArray(videos) || videos.length === 0) {
      grid.innerHTML = '<div class="video-empty card"><div class="empty-video-icon">▷</div><strong>Здесь появятся твои видео</strong><span>Добавим свежие публикации после подключения API.</span></div>';
      return;
    }
    grid.innerHTML = videos.slice(0, 6).map(video => {
      const thumb = video.thumbnail || '';
      const title = escapeHTML(video.title || 'Видео без названия');
      const url = `https://www.youtube.com/watch?v=${encodeURIComponent(video.id || '')}`;
      return `<a class="video-card card" href="${url}" target="_blank" rel="noreferrer">
        <div class="video-thumb">${thumb ? `<img src="${escapeHTML(thumb)}" alt="" loading="lazy">` : ''}<span class="video-play">▶</span></div>
        <div class="video-info"><div class="video-title">${title}</div><div class="video-meta"><span>◉ ${formatCompact(video.viewCount)}</span><span>${dateShort(video.publishedAt)}</span></div></div>
      </a>`;
    }).join('');
  }

  function groupHistoryByDay(items) {
    const byDay = new Map();
    for (const item of items) {
      const date = new Date(item.timestamp || item.date);
      if (Number.isNaN(date.getTime())) continue;
      const key = date.toISOString().slice(0, 10);
      byDay.set(key, item); // Последняя точка за каждый день.
    }
    return [...byDay.values()].sort((a, b) => new Date(a.timestamp || a.date) - new Date(b.timestamp || b.date));
  }

  function renderChart(history) {
    const svg = $('growthChart');
    const empty = $('chartEmpty');
    const all = Array.isArray(history) ? groupHistoryByDay(history) : [];
    const cutoff = Date.now() - selectedRange * 24 * 60 * 60 * 1000;
    const data = all.filter(item => new Date(item.timestamp || item.date).getTime() >= cutoff);
    const points = data.map(item => ({
      date: item.timestamp || item.date,
      value: numberOrNull(item.subscribers)
    })).filter(item => item.value !== null);

    if (points.length < 2) {
      svg.innerHTML = '';
      empty.classList.remove('hidden');
      $('chartStartDate').textContent = points.length ? dateShort(points[0].date) : '—';
      $('chartEndDate').textContent = points.length ? dateShort(points[0].date) : '—';
      return;
    }
    empty.classList.add('hidden');
    const width = 900, height = 260, padX = 8, padTop = 18, padBottom = 18;
    const values = points.map(point => point.value);
    let min = Math.min(...values), max = Math.max(...values);
    if (min === max) { min -= Math.max(1, min * .01); max += Math.max(1, max * .01); }
    const spread = max - min;
    min -= spread * .16; max += spread * .16;
    const coords = points.map((point, index) => ({
      x: padX + (index / (points.length - 1)) * (width - padX * 2),
      y: padTop + (1 - (point.value - min) / (max - min)) * (height - padTop - padBottom)
    }));
    const line = coords.map((point, index) => `${index ? 'L' : 'M'}${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ');
    const area = `${line} L${coords[coords.length - 1].x},${height} L${coords[0].x},${height} Z`;
    const gridLines = [0,1,2,3].map(step => {
      const y = padTop + step * ((height - padTop - padBottom) / 3);
      return `<line class="chart-grid-line" x1="0" y1="${y}" x2="${width}" y2="${y}"/>`;
    }).join('');
    const finalPoint = coords[coords.length - 1];
    svg.innerHTML = `<defs><linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#82aaff" stop-opacity=".27"/><stop offset="100%" stop-color="#82aaff" stop-opacity="0"/></linearGradient></defs>${gridLines}<path class="chart-area-fill" d="${area}"/><path class="chart-line" d="${line}"/><circle class="chart-point" cx="${finalPoint.x}" cy="${finalPoint.y}" r="5"/>`;
    $('chartStartDate').textContent = dateShort(points[0].date);
    $('chartEndDate').textContent = dateShort(points[points.length - 1].date);
  }

  async function loadData() {
    try {
      const response = await fetch(`data/stats.json?v=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`Не удалось загрузить stats.json (${response.status})`);
      const data = await response.json();
      dashboardData = data;
      const channel = data.channel || {};
      const connected = data.status === 'ok' && numberOrNull(channel.subscribers) !== null;
      renderHeader(channel, data.updatedAt);
      renderMainStats(channel);
      renderAverage(data.latestVideos);
      renderVideos(data.latestVideos);
      renderChart(data.history);
      setStatus(connected, data.message);
      if (!connected && data.message) $('statusPill').title = data.message;
    } catch (error) {
      setStatus(false, error.message);
      showToast('Не удалось загрузить данные. Проверь data/stats.json.');
      console.error(error);
    }
  }

  document.querySelectorAll('.range-button').forEach(button => {
    button.addEventListener('click', () => {
      selectedRange = Number(button.dataset.range);
      document.querySelectorAll('.range-button').forEach(item => item.classList.toggle('selected', item === button));
      renderChart(dashboardData?.history || []);
    });
  });

  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => {
      document.querySelectorAll('.nav-link').forEach(item => item.classList.toggle('active', item === link));
    });
  });

  loadData();
})();
