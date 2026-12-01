(() => {
  'use strict';

  const config = window.DASHBOARD_CONFIG || {};
  const achievementConfig = window.DASHBOARD_ACHIEVEMENTS || {};
  const locale = config.locale || 'ru-RU';
  const numberFormat = new Intl.NumberFormat(locale);
  const compactFormat = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  const $ = (id) => document.getElementById(id);
  let dashboardData = null;
  let selectedRange = Number(config.historyDefaultRange) || 30;
  let selectedMetric = 'subscribers';
  let selectedAchievement = 'subscribers';

  const iconShapes = {
    'lock': '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
    'user-round': '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    'users-round': '<path d="M16 20v-1.2a4.8 4.8 0 0 0-4.8-4.8H8.8A4.8 4.8 0 0 0 4 18.8V20"/><circle cx="10" cy="7" r="3.5"/><path d="M17 4.2a3.5 3.5 0 0 1 0 6.8M18 14a4.5 4.5 0 0 1 3 4.2V20"/>',
    'sparkles': '<path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15ZM5 3l.7 2.3L8 6l-2.3.7L5 9l-.7-2.3L2 6l2.3-.7L5 3Z"/>',
    'messages': '<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-9.5A7.5 7.5 0 0 1 10.5 4H12a8 8 0 0 1 8 7.5Z"/><path d="M8 10h8M8 14h5"/>',
    'medal': '<circle cx="12" cy="15" r="6"/><path d="m8 3 4 6 4-6M8 3H5l3 8M16 3h3l-3 8"/><path d="m12 12 1 2 2 .3-1.5 1.4.4 2-1.9-.9-1.9.9.4-2L8 14.3l2-.3 2-2Z"/>',
    'check': '<path d="m5 12 4 4L19 6"/>',
    'badge-check': '<path d="M12 3 15 4.5l3.4-.1.4 3.4L21 10.5 19.5 14l.1 3.4-3.4.4L12 20l-4.2-2.2-3.4-.4.1-3.4L3 10.5l2.1-2.7.4-3.4 3.4.1L12 3Z"/><path d="m8.5 11.8 2.2 2.2 4.8-5"/>',
    'gem': '<path d="M6 3h12l4 6-10 12L2 9l4-6Z"/><path d="M2 9h20M6 3l3 6 3 12 3-12 3-6M9 9l3-6 3 6"/>',
    'rocket': '<path d="M5 15c-1.5 1-2.5 3-2.5 5.5C5 20.5 7 19.5 8 18"/><path d="M9 16c-1.5-2-2-4.2-1.6-6.5C8 6 12 3 20.5 2.5 20 11 17 15 13.5 15.6 11.2 16 9 15.5 7 14"/><path d="m11 13 3-3M15.5 6.5h.01"/>',
    'trophy': '<path d="M8 4h8v5a4 4 0 0 1-8 0V4ZM12 13v5M8 21h8M12 18H9"/><path d="M8 6H4v2a4 4 0 0 0 4 4M16 6h4v2a4 4 0 0 1-4 4"/>',
    'trending-up': '<path d="M3 17 9 11l4 4 8-9"/><path d="M15 6h6v6"/>',
    'crown': '<path d="m2 8 5 4 5-7 5 7 5-4-2 11H4L2 8Z"/><path d="M4 22h16"/>',
    'award': '<circle cx="12" cy="9" r="6"/><path d="m8.2 14-1.2 8 5-2.5 5 2.5-1.2-8"/><path d="m10 9 1.4 1.4L14.5 7"/>',
    'landmark': '<path d="M3 21h18M5 18V10M10 18V10M14 18V10M19 18V10M2 7l10-5 10 5v2H2V7Z"/>',
    'medal-star': '<circle cx="12" cy="14" r="6"/><path d="m8 3 4 6 4-6M8 3H5l3 8M16 3h3l-3 8"/><path d="m12 11 1 2 2 .2-1.5 1.4.4 2L12 16l-1.9.9.4-2L9 13.2 11 13l1-2Z"/>',
    'mountain': '<path d="m2 20 7-13 4 7 2-3 7 9H2Z"/><path d="m7 11 2 2 2-1M13 14l2 2 2-1"/>',
    'globe': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
    'rocket-launch': '<path d="M5 15c-1.5 1-2.5 3-2.5 5.5C5 20.5 7 19.5 8 18"/><path d="M9 16c-1.5-2-2-4.2-1.6-6.5C8 6 12 3 20.5 2.5 20 11 17 15 13.5 15.6 11.2 16 9 15.5 7 14"/><path d="m11 13 3-3M15.5 6.5h.01M4 4l2 2M2 9h3M8 2v3"/>',
    'star': '<path d="m12 2 2.9 6 6.6 1-4.8 4.7 1.1 6.6-5.8-3.1-5.8 3.1 1.1-6.6L2.5 9l6.6-1L12 2Z"/>',
    'crown-star': '<path d="m2 9 5 3 5-8 5 8 5-3-2 10H4L2 9Z"/><path d="m19 2 .7 1.8L22 4.5l-2.3.7L19 7l-.7-1.8-2.3-.7 2.3-.7L19 2Z"/>',
    'diamond': '<path d="M6 3h12l4 6-10 12L2 9l4-6Z"/><path d="m6 3 6 18 6-18M2 9h20"/>',
    'laurel': '<path d="M7 21C3 17 2 11 4 5c3 2 5 5 5 9M17 21c4-4 5-10 3-16-3 2-5 5-5 9M7 21c2-2 4-3 5-3s3 1 5 3"/><path d="M5 9 8 11M5 14l4 1M19 9l-3 2M19 14l-4 1"/>',
    'globe-star': '<circle cx="12" cy="12" r="9"/><path d="M3 12h10M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/><path d="m17 5 .8 1.7L20 7l-2.2.3L17 9l-.8-1.7L14 7l2.2-.3L17 5Z"/>',
    'orbit': '<circle cx="12" cy="12" r="2"/><ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-35 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(35 12 12)"/>',
    'infinity': '<path d="M7 8c-2.2 0-4 1.8-4 4s1.8 4 4 4c2.4 0 4.6-4 5-4s2.6 4 5 4c2.2 0 4-1.8 4-4s-1.8-4-4-4c-2.4 0-4.6 4-5 4S9.4 8 7 8Z"/>',
    'message-circle': '<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-9.5A7.5 7.5 0 0 1 10.5 4H12a8 8 0 0 1 8 7.5Z"/><path d="M8 10h8M8 14h5"/>',
    'message-square': '<path d="M4 4h16v13H9l-5 4V4Z"/><path d="M8 9h8M8 13h5"/>',
    'message-heart': '<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-9.5A7.5 7.5 0 0 1 10.5 4H12a8 8 0 0 1 8 7.5Z"/><path d="M12 14s-2.5-1.4-2.5-3a1.5 1.5 0 0 1 2.5-1.1 1.5 1.5 0 0 1 2.5 1.1c0 1.6-2.5 3-2.5 3Z"/>',
    'messages-square': '<path d="M8 16H5l-3 2V5h15v3"/><path d="M10 11h12v10l-3-2h-9V11Z"/><path d="M5 9h7"/>',
    'speech': '<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H6l-3 2V12a8 8 0 0 1 8-8h1.5a8.5 8.5 0 0 1 8.5 7.5Z"/><path d="M8 10h8M8 14h5"/>',
    'message-circle-more': '<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-9.5A7.5 7.5 0 0 1 10.5 4H12a8 8 0 0 1 8 7.5Z"/><circle cx="8" cy="12" r=".7"/><circle cx="12" cy="12" r=".7"/><circle cx="16" cy="12" r=".7"/>',
    'message-check': '<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-9.5A7.5 7.5 0 0 1 10.5 4H12a8 8 0 0 1 8 7.5Z"/><path d="m8 12 2 2 4-4"/>',
    'message-square-text': '<path d="M4 4h16v13H9l-5 4V4Z"/><path d="M8 8h8M8 11h8M8 14h5"/>',
    'book-open': '<path d="M3 5.5A3.5 3.5 0 0 1 6.5 2H12v18H6.5A3.5 3.5 0 0 0 3 23V5.5ZM21 5.5A3.5 3.5 0 0 0 17.5 2H12v18h5.5A3.5 3.5 0 0 1 21 23V5.5Z"/>',
    'message-star': '<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-9.5A7.5 7.5 0 0 1 10.5 4H12a8 8 0 0 1 8 7.5Z"/><path d="m13 8 .8 1.8 2 .3-1.4 1.4.3 2-1.7-.9-1.7.9.3-2-1.4-1.4 2-.3L13 8Z"/>',
    'message-crown': '<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-9.5A7.5 7.5 0 0 1 10.5 4H12a8 8 0 0 1 8 7.5Z"/><path d="m9 10 2 1.5 2-3 2 3 2-1-.8 4H9.8L9 10Z"/>',
    'thumb-up': '<path d="M7 10v11H3V10h4ZM7 10l5-7c1.8.2 2.5 1.5 2 3l-1 4h6a2 2 0 0 1 2 2l-1.5 7a2.5 2.5 0 0 1-2.5 2H7"/>',
    'heart': '<path d="M20.8 8.6c0 5.2-8.8 10.1-8.8 10.1S3.2 13.8 3.2 8.6A4.6 4.6 0 0 1 12 6.1a4.6 4.6 0 0 1 8.8 2.5Z"/>',
    'heart-plus': '<path d="M20.5 8.7c0 5-8.5 9.8-8.5 9.8S3.5 13.7 3.5 8.7A4.4 4.4 0 0 1 12 6.2a4.4 4.4 0 0 1 8.5 2.5Z"/><path d="M18 2v5M15.5 4.5h5"/>',
    'hand-heart': '<path d="M3 12h4l3 3h4l3-3h3a2 2 0 0 1 0 4l-5 4H9l-6-4v-4Z"/><path d="M12 12S7 9.5 7 6.5a2.5 2.5 0 0 1 5-1 2.5 2.5 0 0 1 5 1c0 3-5 5.5-5 5.5Z"/>',
    'thumbs-up': '<path d="M7 10v11H3V10h4ZM7 10l5-7c1.8.2 2.5 1.5 2 3l-1 4h6a2 2 0 0 1 2 2l-1.5 7a2.5 2.5 0 0 1-2.5 2H7"/><path d="M4.5 13h1"/>',
    'heart-pulse': '<path d="M20.8 8.6c0 5.2-8.8 10.1-8.8 10.1S3.2 13.8 3.2 8.6A4.6 4.6 0 0 1 12 6.1a4.6 4.6 0 0 1 8.8 2.5Z"/><path d="M5 12h3l1.5-2.5L12 15l1.5-3H18"/>',
    'badge-heart': '<path d="M12 3 15 4.5l3.4-.1.4 3.4L21 10.5 19.5 14l.1 3.4-3.4.4L12 20l-4.2-2.2-3.4-.4.1-3.4L3 10.5l2.1-2.7.4-3.4 3.4.1L12 3Z"/><path d="M12 15s-2.5-1.4-2.5-3a1.5 1.5 0 0 1 2.5-1.1 1.5 1.5 0 0 1 2.5 1.1c0 1.6-2.5 3-2.5 3Z"/>',
    'heart-handshake': '<path d="m3 12 4-4 4 2 2-1 4 2 4-2v7l-5 4h-5l-4-3-4-5Z"/><path d="m8 11 3 3 3-2 3 2M12 5a2 2 0 0 1 3-2 2 2 0 0 1 3 2c0 2-3 4-3 4s-3-2-3-4Z"/>',
    'heart-star': '<path d="M20.5 8.7c0 5-8.5 9.8-8.5 9.8S3.5 13.7 3.5 8.7A4.4 4.4 0 0 1 12 6.2a4.4 4.4 0 0 1 8.5 2.5Z"/><path d="m16.5 2 .6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4Z"/>',
    'medal-heart': '<circle cx="12" cy="15" r="6"/><path d="m8 3 4 6 4-6M8 3H5l3 8M16 3h3l-3 8"/><path d="M12 17s-2-1.1-2-2.4a1.2 1.2 0 0 1 2-0.8 1.2 1.2 0 0 1 2 .8c0 1.3-2 2.4-2 2.4Z"/>',
    'heart-crown': '<path d="M20.5 8.7c0 5-8.5 9.8-8.5 9.8S3.5 13.7 3.5 8.7A4.4 4.4 0 0 1 12 6.2a4.4 4.4 0 0 1 8.5 2.5Z"/><path d="m9 8 1.5 1 1.5-2 1.5 2L15 8l-.6 3h-4.8L9 8Z"/>',
    'gem-heart': '<path d="M6 3h12l4 6-10 12L2 9l4-6Z"/><path d="M2 9h20M6 3l3 6 3 12 3-12 3-6"/><path d="M12 15s-1.7-1-1.7-2a1 1 0 0 1 1.7-.7 1 1 0 0 1 1.7.7c0 1-1.7 2-1.7 2Z"/>',
    'trophy-heart': '<path d="M8 4h8v5a4 4 0 0 1-8 0V4ZM12 13v5M8 21h8M12 18H9"/><path d="M8 6H4v2a4 4 0 0 0 4 4M16 6h4v2a4 4 0 0 1-4 4"/><path d="M12 10s-1.5-.8-1.5-1.8a.9.9 0 0 1 1.5-.6.9.9 0 0 1 1.5.6c0 1-1.5 1.8-1.5 1.8Z"/>',
    'crown-heart': '<path d="m2 8 5 4 5-7 5 7 5-4-2 11H4L2 8Z"/><path d="M4 22h16M12 14s-1.5-.8-1.5-1.8a.9.9 0 0 1 1.5-.6.9.9 0 0 1 1.5.6c0 1-1.5 1.8-1.5 1.8Z"/>'
  };

  const palette = {
    subscribers: { color: '#a7c3ff', glow: 'rgba(125,164,241,.13)', title: 'Путь к большой аудитории', eyebrow: 'SUBSCRIBER MILESTONES', metric: 'подписчиков' },
    comments: { color: '#8fdae8', glow: 'rgba(105,198,219,.13)', title: 'Голос комьюнити', eyebrow: 'COMMUNITY MILESTONES', metric: 'комментариев' },
    likes: { color: '#f0a0c0', glow: 'rgba(231,126,171,.13)', title: 'Отклик зрителей', eyebrow: 'APPRECIATION MILESTONES', metric: 'лайков' }
  };

  const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const validNumber = (value) => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
  const asNumber = (value) => validNumber(value) ? Number(value) : null;
  const formatNumber = (value) => asNumber(value) === null ? '—' : numberFormat.format(Number(value));
  const formatCompact = (value) => asNumber(value) === null ? '—' : compactFormat.format(Number(value));
  const dateShort = (value) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(date).replace('.', '');
  };
  const pluralize = (value, one, few, many) => {
    const n = Math.abs(Number(value)) % 100;
    const n1 = n % 10;
    if (n > 10 && n < 20) return many;
    if (n1 > 1 && n1 < 5) return few;
    if (n1 === 1) return one;
    return many;
  };
  const iconSvg = (name, className = '') => `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true">${iconShapes[name] || iconShapes.sparkles}</svg>`;
  const showToast = (message) => {
    const toast = $('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    window.setTimeout(() => toast.classList.remove('show'), 3000);
  };

  function setStatus(connected, message) {
    const syncDot = $('syncDot');
    if (syncDot) syncDot.classList.toggle('online', Boolean(connected));
    if ($('sidebarStatus')) $('sidebarStatus').classList.toggle('online', Boolean(connected));
    if ($('statusText')) $('statusText').textContent = connected ? 'Данные обновлены' : 'Ожидаем данные';
    if ($('statusText') && message) $('statusText').title = message;
  }

  function setImage(imageElement, url) {
    if (!imageElement || !url || typeof url !== 'string' || !/^https:\/\//i.test(url)) return false;
    imageElement.onerror = () => { imageElement.hidden = true; };
    imageElement.src = url;
    imageElement.hidden = false;
    return true;
  }

  function renderHeader(channel, updatedAt) {
    const title = channel?.title || 'JexiCZ';
    const handle = channel?.customUrl || `@${config.channelHandle || 'JexiCZ'}`;
    $('sidebarChannelName').textContent = title;
    $('channelTitle').textContent = title;
    $('channelHandle').textContent = handle.startsWith('@') ? handle : `@${handle}`;
    $('channelDescription').textContent = (channel?.description || '').trim().slice(0, 250) || 'История роста, публикации и достижения JexiCZ — в одном месте.';

    const avatarUrl = channel?.thumbnail;
    const avatarLoaded = setImage($('channelAvatar'), avatarUrl);
    $('avatarFallback').hidden = avatarLoaded;
    const smallAvatar = $('sidebarAvatar');
    const topAvatar = $('topAvatar');
    if (avatarUrl && /^https:\/\//i.test(avatarUrl)) {
      smallAvatar.innerHTML = `<img src="${escapeHTML(avatarUrl)}" alt="">`;
      topAvatar.innerHTML = `<img src="${escapeHTML(avatarUrl)}" alt="">`;
    } else {
      smallAvatar.textContent = 'J';
      topAvatar.textContent = 'J';
    }

    const bannerUrl = config.bannerImageUrl || channel?.banner;
    setImage($('channelBanner'), bannerUrl);

    if (updatedAt) {
      const date = new Date(updatedAt);
      $('updatedAt').textContent = Number.isNaN(date.getTime()) ? 'Время неизвестно' : new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date);
    } else {
      $('updatedAt').textContent = '—';
    }
  }

  function getChannelTotals(channel) {
    const totals = channel?.totals || {};
    return {
      likes: asNumber(totals.likes ?? channel?.likes),
      comments: asNumber(totals.comments ?? channel?.comments),
      videosScanned: asNumber(totals.videosScanned),
      complete: totals.complete !== false,
      scannedAt: totals.scannedAt || null,
      missingLikeStats: asNumber(totals.missingLikeStats) || 0,
      missingCommentStats: asNumber(totals.missingCommentStats) || 0
    };
  }

  function renderMainStats(channel, data) {
    const subs = asNumber(channel?.subscribers);
    const totals = getChannelTotals(channel);
    $('subscriberCount').textContent = formatNumber(subs);
    $('totalViews').textContent = formatCompact(channel?.views);
    $('videoCount').textContent = formatNumber(channel?.videoCount);
    $('totalLikes').textContent = formatCompact(totals.likes);
    $('totalComments').textContent = formatCompact(totals.comments);
    $('subscriberNote').textContent = subs === null
      ? 'Ожидаем статистику канала'
      : 'YouTube округляет публичный счётчик до 3 значащих цифр';

    const goal = Math.max(1, Number(config.goalSubscribers) || 1000);
    const percent = subs === null ? null : Math.min(100, Math.max(0, (subs / goal) * 100));
    $('goalNumber').textContent = formatNumber(goal);
    $('goalPercent').textContent = percent === null ? '—' : `${percent.toFixed(1).replace('.', ',')}%`;
    $('goalProgressBar').style.width = `${percent ?? 0}%`;
    $('goalRemaining').textContent = subs === null
      ? 'Прогресс появится после подключения статистики'
      : subs >= goal ? 'Цель достигнута — пора выбрать следующую.' : `Осталось ${formatNumber(goal - subs)} ${pluralize(goal - subs, 'подписчик', 'подписчика', 'подписчиков')}`;

    const note = $('totalsFootnote');
    if (totals.likes === null || totals.comments === null) {
      note.textContent = 'Общие лайки и комментарии появятся после полного сканирования списка публичных видео. Сканирование будет выполняться примерно раз в сутки.';
    } else {
      const scanned = totals.videosScanned === null ? '' : ` Учтено видео: ${formatNumber(totals.videosScanned)}.`;
      const partial = totals.complete ? '' : ' Сканирование ограничено лимитом; суммы могут быть неполными.';
      const missing = (totals.missingLikeStats || totals.missingCommentStats) ? ' Для части видео YouTube не вернул один из счётчиков.' : '';
      note.textContent = `Сумма публичных счётчиков доступных видео.${scanned}${partial}${missing} Это не внутренняя аналитика YouTube Studio.`;
    }
  }

  function renderVideos(videos) {
    const grid = $('videoGrid');
    if (!Array.isArray(videos) || videos.length === 0) {
      grid.innerHTML = '<div class="video-empty glass-card"><div class="video-empty-icon"><svg><use href="#i-play"/></svg></div><strong>Здесь появятся твои видео</strong><span>Публикации загрузятся вместе с публичной статистикой.</span></div>';
      return;
    }
    grid.innerHTML = videos.slice(0, 6).map((video) => {
      const thumbnail = video.thumbnail && /^https:\/\//i.test(video.thumbnail) ? `<img src="${escapeHTML(video.thumbnail)}" alt="" loading="lazy">` : '';
      const title = escapeHTML(video.title || 'Видео без названия');
      const url = `https://www.youtube.com/watch?v=${encodeURIComponent(video.id || '')}`;
      return `<a class="video-card glass-card" href="${url}" target="_blank" rel="noreferrer">
        <div class="video-thumb">${thumbnail}<span class="video-play"><svg><use href="#i-play"/></svg></span></div>
        <div class="video-info"><div class="video-title">${title}</div><div class="video-meta"><span>${iconSvg('eye')} ${formatCompact(video.viewCount)}</span><span>${iconSvg('heart')} ${formatCompact(video.likeCount)}</span><span>${dateShort(video.publishedAt)}</span></div></div>
      </a>`;
    }).join('');
  }

  function groupHistoryByDay(items) {
    const byDay = new Map();
    for (const item of items) {
      const date = new Date(item.timestamp || item.date);
      if (Number.isNaN(date.getTime())) continue;
      const key = date.toISOString().slice(0, 10);
      byDay.set(key, item);
    }
    return [...byDay.values()].sort((a, b) => new Date(a.timestamp || a.date) - new Date(b.timestamp || b.date));
  }

  function metricValue(item, metric) {
    if (!item) return null;
    if (metric === 'likes') return asNumber(item.likes ?? item.totalLikes);
    if (metric === 'comments') return asNumber(item.comments ?? item.totalComments);
    return asNumber(item[metric]);
  }

  function renderChart(history, channel) {
    const svg = $('growthChart');
    const empty = $('chartEmpty');
    const all = Array.isArray(history) ? groupHistoryByDay(history) : [];
    const cutoff = Date.now() - selectedRange * 24 * 60 * 60 * 1000;
    const data = all.filter((item) => new Date(item.timestamp || item.date).getTime() >= cutoff);
    const points = data.map((item) => ({ date: item.timestamp || item.date, value: metricValue(item, selectedMetric) })).filter((item) => item.value !== null);
    const totals = getChannelTotals(channel || dashboardData?.channel || {});
    const currentValues = {
      subscribers: asNumber(channel?.subscribers),
      views: asNumber(channel?.views),
      likes: totals.likes,
      comments: totals.comments
    };
    const current = currentValues[selectedMetric];
    $('chartTitle').textContent = ({ subscribers: 'История подписчиков', views: 'История просмотров', likes: 'История лайков', comments: 'История комментариев' })[selectedMetric];
    $('chartCurrent').textContent = formatCompact(current);
    $('chartDelta').textContent = points.length > 1 ? `Изменение за ${selectedRange} дней` : 'История собирается';
    if (points.length < 2) {
      svg.innerHTML = '';
      empty.classList.remove('hidden');
      empty.querySelector('strong').textContent = (selectedMetric === 'likes' || selectedMetric === 'comments') && points.length === 0
        ? 'Сначала накопим историю показателя'
        : 'История появится здесь';
      $('chartStartDate').textContent = points.length ? dateShort(points[0].date) : '—';
      $('chartEndDate').textContent = points.length ? dateShort(points[0].date) : '—';
      return;
    }
    empty.classList.add('hidden');
    const width = 1000, height = 300, padX = 12, padTop = 18, padBottom = 18;
    const values = points.map((point) => point.value);
    let min = Math.min(...values), max = Math.max(...values);
    if (min === max) { const extra = Math.max(1, Math.abs(min) * .01); min -= extra; max += extra; }
    const spread = max - min;
    min -= spread * .14; max += spread * .14;
    const coords = points.map((point, index) => ({
      x: padX + (index / (points.length - 1)) * (width - padX * 2),
      y: padTop + (1 - (point.value - min) / (max - min)) * (height - padTop - padBottom)
    }));
    const line = coords.map((point, index) => `${index ? 'L' : 'M'}${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ');
    const area = `${line} L${coords[coords.length - 1].x},${height} L${coords[0].x},${height} Z`;
    const grid = [0, 1, 2, 3].map((step) => {
      const y = padTop + step * ((height - padTop - padBottom) / 3);
      return `<line class="chart-grid-line" x1="0" y1="${y}" x2="${width}" y2="${y}"/>`;
    }).join('');
    const final = coords[coords.length - 1];
    const gradientColor = selectedMetric === 'comments' ? '#83d9ec' : selectedMetric === 'likes' ? '#ef9fbe' : selectedMetric === 'views' ? '#b49bff' : '#9bbaff';
    svg.innerHTML = `<defs><linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${gradientColor}" stop-opacity=".27"/><stop offset="100%" stop-color="${gradientColor}" stop-opacity="0"/></linearGradient></defs>${grid}<path class="chart-area-fill" d="${area}"/><path class="chart-line" style="stroke:${gradientColor}" d="${line}"/><circle class="chart-point-halo" cx="${final.x}" cy="${final.y}" r="12"/><circle class="chart-point" cx="${final.x}" cy="${final.y}" r="5"/>`;
    $('chartStartDate').textContent = dateShort(points[0].date);
    $('chartEndDate').textContent = dateShort(points[points.length - 1].date);
  }

  function getMetricForAchievement(category, channel) {
    if (category === 'subscribers') return asNumber(channel?.subscribers);
    const totals = getChannelTotals(channel);
    return category === 'likes' ? totals.likes : totals.comments;
  }

  function renderAchievementCategory(category) {
    selectedAchievement = category;
    const list = Array.isArray(achievementConfig[category]) ? achievementConfig[category] : [];
    const meta = palette[category] || palette.subscribers;
    const value = getMetricForAchievement(category, dashboardData?.channel || {});
    const unlocked = list.filter((item) => value !== null && value >= item.value).length;
    const next = list.find((item) => value === null || value < item.value) || null;
    const progress = list.length ? (unlocked / list.length) * 100 : 0;

    document.querySelectorAll('.achievement-tab').forEach((tab) => {
      const active = tab.dataset.achievementTab === category;
      tab.classList.toggle('selected', active);
      tab.setAttribute('aria-selected', String(active));
    });
    $('achievementCategory').textContent = meta.eyebrow;
    $('achievementPanelTitle').textContent = meta.title;
    $('achievementMetricValue').textContent = formatCompact(value);
    $('achievementMetricLabel').textContent = `${meta.metric} сейчас`;
    const categoryCountId = category === 'subscribers' ? 'subsAchievementCount' : `${category}AchievementCount`;
    $(categoryCountId).textContent = `${unlocked}/${list.length}`;

    if (next) {
      const previous = list[Math.max(0, list.indexOf(next) - 1)]?.value || 0;
      const ratio = value === null ? 0 : Math.max(0, Math.min(100, ((value - previous) / Math.max(1, next.value - previous)) * 100));
      $('nextAchievementTitle').textContent = `${formatNumber(next.value)} ${meta.metric}`;
      $('nextAchievementCaption').textContent = next.caption;
      $('nextAchievementPercent').textContent = `${ratio.toFixed(0)}%`;
      $('nextAchievementBar').style.width = `${ratio}%`;
      $('nextAchievement').hidden = false;
    } else {
      $('nextAchievementTitle').textContent = 'Все рубежи открыты';
      $('nextAchievementCaption').textContent = 'Пора расширить список целей.';
      $('nextAchievementPercent').textContent = '100%';
      $('nextAchievementBar').style.width = '100%';
      $('nextAchievement').hidden = false;
    }

    const grid = $('achievementGrid');
    grid.innerHTML = list.map((item, index) => {
      const isUnlocked = value !== null && value >= item.value;
      const isNext = !isUnlocked && next === item;
      const status = isUnlocked ? 'ПОЛУЧЕНО' : value === null ? 'НЕТ ДАННЫХ' : 'ЗАКРЫТО';
      const statusIcon = isUnlocked ? iconSvg('check') : iconSvg('lock');
      const statusMark = isUnlocked
        ? `<span class="achievement-unlocked-mark">${iconSvg('badge-check')}</span>`
        : `<span class="achievement-lock">${iconSvg('lock')}</span>`;
      return `<article class="achievement-card ${isUnlocked ? 'unlocked' : 'locked'} ${isNext ? 'next' : ''}" style="--achievement-color:${meta.color};--achievement-glow:${meta.glow}" aria-label="${escapeHTML(item.title)}: ${status.toLowerCase()}">
        <div class="achievement-icon">${iconSvg(item.icon)}</div>
        <div class="achievement-card-copy">
          <div class="achievement-status">${statusIcon}<span>${status}</span></div>
          <strong>${formatNumber(item.value)}</strong>
          <span class="achievement-name">${escapeHTML(item.title)}</span>
          <p>${escapeHTML(item.caption)}</p>
        </div>${statusMark}
      </article>`;
    }).join('');

    const note = $('achievementDataNote');
    if (category === 'subscribers') {
      note.textContent = 'Важно: YouTube округляет публичный subscriberCount до трёх значащих цифр. Поэтому около некоторых порогов статус достижения ориентировочный.';
    } else {
      const totals = getChannelTotals(dashboardData?.channel || {});
      if (totals.likes === null || totals.comments === null) {
        note.textContent = 'Эта категория станет активной после полного первого сканирования публичных видео. Сбор выполняется автоматически примерно раз в сутки.';
        return;
      }
      const when = totals.scannedAt ? ` Последнее сканирование: ${new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(totals.scannedAt))}.` : '';
      const incomplete = totals.complete ? '' : ' Сканирование неполное, часть видео могла не попасть в расчёт.';
      note.textContent = `Показатель считается как сумма публичных счётчиков на доступных видео канала, а не как внутренняя метрика YouTube Studio.${when}${incomplete}`;
    }
  }

  function renderAllAchievements() {
    const categories = ['subscribers', 'comments', 'likes'];
    let totalCount = 0;
    let totalUnlocked = 0;
    categories.forEach((category) => {
      const list = Array.isArray(achievementConfig[category]) ? achievementConfig[category] : [];
      const value = getMetricForAchievement(category, dashboardData?.channel || {});
      const unlocked = list.filter((item) => value !== null && value >= item.value).length;
      totalCount += list.length;
      totalUnlocked += unlocked;
      const countId = category === 'subscribers' ? 'subsAchievementCount' : `${category}AchievementCount`;
      $(countId).textContent = `${unlocked}/${list.length}`;
    });
    $('achievementUnlocked').textContent = `${totalUnlocked}/${totalCount}`;
    $('achievementPercent').textContent = `${totalCount ? Math.round((totalUnlocked / totalCount) * 100) : 0}%`;
    $('achievementProgressBar').style.width = `${totalCount ? (totalUnlocked / totalCount) * 100 : 0}%`;
    $('achievementSummary').textContent = totalUnlocked
      ? `Уже открыто ${totalUnlocked} из ${totalCount} достижений. Следующий рубеж совсем рядом.`
      : `В коллекции ${totalCount} рубежей. Первые достижения ждут своего часа.`;
    $('navAchievementCount').textContent = totalUnlocked;
    renderAchievementCategory(selectedAchievement);
  }

  function updateActiveNavigation() {
    const hash = window.location.hash.replace('#', '') || 'overview';
    const map = { overview: 'OVERVIEW', analytics: 'ANALYTICS', videos: 'VIDEOS', achievements: 'ACHIEVEMENTS' };
    $('breadcrumbCurrent').textContent = map[hash] || 'OVERVIEW';
    document.querySelectorAll('.nav-link').forEach((link) => link.classList.toggle('active', link.dataset.nav === hash));
  }

  async function loadData() {
    try {
      const response = await fetch(`data/stats.json?v=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`Не удалось загрузить stats.json (${response.status})`);
      const data = await response.json();
      dashboardData = data;
      const channel = data.channel || {};
      const connected = data.status === 'ok' && asNumber(channel.subscribers) !== null;
      renderHeader(channel, data.updatedAt);
      renderMainStats(channel, data);
      renderVideos(data.latestVideos);
      renderChart(data.history, channel);
      renderAllAchievements();
      setStatus(connected, data.message);
    } catch (error) {
      setStatus(false, error.message);
      showToast('Не удалось загрузить публичную статистику. Проверь data/stats.json.');
      console.error(error);
    }
  }

  document.querySelectorAll('.range-button').forEach((button) => {
    button.addEventListener('click', () => {
      selectedRange = Number(button.dataset.range);
      document.querySelectorAll('.range-button').forEach((item) => item.classList.toggle('selected', item === button));
      renderChart(dashboardData?.history || [], dashboardData?.channel || {});
    });
  });

  document.querySelectorAll('.chart-tab').forEach((button) => {
    button.addEventListener('click', () => {
      selectedMetric = button.dataset.metric;
      document.querySelectorAll('.chart-tab').forEach((item) => item.classList.toggle('selected', item === button));
      renderChart(dashboardData?.history || [], dashboardData?.channel || {});
    });
  });

  document.querySelectorAll('.achievement-tab').forEach((button) => {
    button.addEventListener('click', () => renderAchievementCategory(button.dataset.achievementTab));
  });

  document.querySelectorAll('.nav-link').forEach((link) => {
    link.addEventListener('click', updateActiveNavigation);
  });
  window.addEventListener('hashchange', updateActiveNavigation);
  updateActiveNavigation();
  loadData();
})();
