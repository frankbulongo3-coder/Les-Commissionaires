/**
 * Formats a user's presence status ("En ligne" vs "Vu il y a ...") in FR / EN / SW
 */
export function formatPresence(
  lastSeenAt?: string,
  isOnlineFlag?: boolean,
  lang: 'fr' | 'en' | 'sw' = 'fr'
): { isOnline: boolean; label: string } {
  const onlineLabel = lang === 'en' ? 'Online' : lang === 'sw' ? 'Mtandaoni' : 'En ligne';
  const offlineLabel = lang === 'en' ? 'Offline' : lang === 'sw' ? 'Nje ya mtandao' : 'Hors ligne';

  if (isOnlineFlag) {
    return { isOnline: true, label: onlineLabel };
  }

  if (!lastSeenAt) {
    return { isOnline: false, label: offlineLabel };
  }

  const diffMs = Date.now() - new Date(lastSeenAt).getTime();
  if (diffMs <= 2 * 60 * 1000) {
    return { isOnline: true, label: onlineLabel };
  }

  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 60) {
    if (lang === 'en') return { isOnline: false, label: `Seen ${diffMin}m ago` };
    if (lang === 'sw') return { isOnline: false, label: `Alionekana dak ${diffMin}` };
    return { isOnline: false, label: `Vu il y a ${diffMin} min` };
  }

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    if (lang === 'en') return { isOnline: false, label: `Seen ${diffHours}h ago` };
    if (lang === 'sw') return { isOnline: false, label: `Alionekana saa ${diffHours}` };
    return { isOnline: false, label: `Vu il y a ${diffHours} h` };
  }

  const d = new Date(lastSeenAt);
  const dateStr = d.toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', { day: '2-digit', month: '2-digit' });
  const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (lang === 'en') return { isOnline: false, label: `Seen ${dateStr} at ${timeStr}` };
  if (lang === 'sw') return { isOnline: false, label: `Alionekana ${dateStr} saa ${timeStr}` };
  return { isOnline: false, label: `Vu le ${dateStr} à ${timeStr}` };
}
